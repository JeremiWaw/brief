import "server-only";
import { query, one, json } from "./db";
import type { Article, Category, Preferences, RankedStory, Recap, RecapPeriod, SourceHealth, WatchItem } from "./types";
import { cleanSnippet, normalizeForSearch } from "./text";
import { buildExtractiveRecap, coverageGaps, defaultRange, recapInputHash, selectRecapStories, weekRange, type WeekChoice } from "./recap";
import { warsawDay } from "./format";
import { generateAiRecap } from "./ai/recap";
import { aiConfigured } from "./ai/provider";
import { applyTranslations, getTranslations } from "./ai/translate";
import { CATEGORIES } from "./catalog";
import { subtopicPattern } from "./topics";
import type { Lang } from "./i18n";

const ARTICLE_COLS = `
  a.id, a.title, a.snippet, a.url, a.image_url, a.author, a.source_id, s.name as source_name, s.priority as source_priority,
  s.is_discovery, s.subtopic, a.category_slug, a.language, a.published_at, a.fetched_at, a.sort_at, a.story_key, f.value as feedback`;
const ARTICLE_FROM = `
  from articles a join sources s on s.id = a.source_id
  left join article_feedback f on f.article_id = a.id and f.owner_id = a.owner_id`;

type ArticleRow = {
  id: string; title: string; snippet: string; url: string; image_url: string | null; author: string | null;
  source_id: string; source_name: string; source_priority: number; is_discovery: boolean; subtopic: string | null; category_slug: string;
  language: string | null; published_at: Date | null; fetched_at: Date; sort_at: Date; story_key: string; feedback: number | null;
};

function toArticle(r: ArticleRow): Article {
  return {
    id: r.id, title: r.title, snippet: cleanSnippet(r.snippet), url: r.url, imageUrl: r.image_url, author: r.author,
    sourceId: r.source_id, sourceName: r.source_name, sourcePriority: r.source_priority, isDiscovery: r.is_discovery,
    category: r.category_slug, language: r.language,
    publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
    fetchedAt: new Date(r.fetched_at).toISOString(), sortAt: new Date(r.sort_at).toISOString(),
    storyKey: r.story_key, feedback: (r.feedback as -1 | 1 | null) ?? null, subtopic: r.subtopic,
  };
}

const CATEGORY_NAMES = new Map(CATEGORIES.map((c) => [c.slug, c]));

/** Categories in display order with names in the reader's language. */
export async function getCategories(lang: Lang): Promise<Category[]> {
  const rows = await query<Category>(`select slug, name from categories order by sort_order`);
  return rows.map((c) => {
    const def = CATEGORY_NAMES.get(c.slug);
    return { slug: c.slug, name: def ? (lang === "pl" ? def.namePl : def.name) : c.name };
  });
}

type PrefRow = {
  theme: Preferences["theme"]; view_mode: Preferences["viewMode"]; category_interest: unknown; category_cooldowns: unknown;
  language: Lang; only_my_language: boolean; last_seen_at: Date | null; visit_baseline_at: Date | null;
};

function toPrefs(r: PrefRow | null): Preferences {
  return {
    theme: r?.theme ?? "system",
    viewMode: r?.view_mode ?? "grid",
    categoryInterest: json<Record<string, number>>(r?.category_interest, {}),
    categoryCooldowns: json<Record<string, number>>(r?.category_cooldowns, {}),
    language: r?.language ?? "pl",
    onlyMyLanguage: r?.only_my_language ?? false,
    lastSeenAt: r?.last_seen_at ? new Date(r.last_seen_at).toISOString() : null,
    visitBaselineAt: r?.visit_baseline_at ? new Date(r.visit_baseline_at).toISOString() : null,
  };
}

export async function getPreferences(ownerId: string): Promise<Preferences> {
  return toPrefs(await one<PrefRow>(`select * from user_preferences where owner_id = $1`, [ownerId]));
}

/**
 * "Since last visit" baseline. A visit is a session separated by ≥30 minutes of inactivity; the baseline is snapshotted
 * once when a new visit starts, so re-renders within a visit (or on another device) show a stable boundary.
 */
export async function touchVisit(ownerId: string): Promise<Preferences> {
  const r = await one<PrefRow>(
    `update user_preferences set
       visit_baseline_at = case when last_seen_at is null or last_seen_at < now() - interval '30 minutes'
                                then last_seen_at else visit_baseline_at end, -- null on a first visit: nothing to compare against
       last_seen_at = now()
     where owner_id = $1 returning *`,
    [ownerId],
  );
  return toPrefs(r);
}

/** SQL condition for the "only my language" preference (stories with an unknown language are kept). */
function langClause(params: unknown[], onlyLang: string | null | undefined): string | null {
  if (!onlyLang) return null;
  params.push(onlyLang);
  return `(a.language is null or a.language = $${params.length})`;
}

export async function recentArticles(ownerId: string, opts: { hours?: number; limit?: number; onlyLang?: string | null } = {}): Promise<Article[]> {
  const params: unknown[] = [ownerId, opts.hours ?? 72, opts.limit ?? 1500];
  const lang = langClause(params, opts.onlyLang);
  const rows = await query<ArticleRow>(
    `select ${ARTICLE_COLS} ${ARTICLE_FROM}
     where a.owner_id = $1 and s.enabled and a.sort_at > now() - make_interval(hours => $2) ${lang ? `and ${lang}` : ""}
     order by a.sort_at desc limit $3`,
    params,
  );
  return rows.map(toArticle);
}

export type FeedQuery = {
  category?: string; sourceId?: string; limit?: number; before?: string; topic?: string; fetchedAfter?: string; onlyLang?: string | null;
};

export async function feedArticles(ownerId: string, q: FeedQuery): Promise<Article[]> {
  const params: unknown[] = [ownerId];
  const where = ["a.owner_id = $1"];
  if (q.category) { params.push(q.category); where.push(`a.category_slug = $${params.length}`); }
  if (q.sourceId) { params.push(q.sourceId); where.push(`a.source_id = $${params.length}`); }
  if (q.before) { params.push(q.before); where.push(`a.sort_at < $${params.length}`); }
  if (q.fetchedAfter) {
    params.push(q.fetchedAfter);
    where.push(`s.enabled and a.fetched_at > $${params.length} and a.sort_at > $${params.length}::timestamptz - interval '12 hours'`);
  }
  const pattern = q.category && q.topic ? subtopicPattern(q.category, q.topic) : null;
  if (pattern) {
    params.push(q.topic, pattern);
    where.push(`(s.subtopic = $${params.length - 1} or (s.subtopic is null and a.search_text ~ $${params.length}))`);
  }
  const lang = langClause(params, q.onlyLang);
  if (lang) where.push(lang);
  params.push(q.limit ?? 60);
  const rows = await query<ArticleRow>(
    `select ${ARTICLE_COLS} ${ARTICLE_FROM} where ${where.join(" and ")} order by a.sort_at desc limit $${params.length}`,
    params,
  );
  return rows.map(toArticle);
}

function likeEscape(s: string) {
  return s.replace(/[\\%_]/g, (m) => "\\" + m);
}

export async function searchArticles(ownerId: string, text: string, filters: { category?: string; sourceId?: string; onlyLang?: string | null }, limit = 80) {
  const tokens = normalizeForSearch(text).split(" ").filter((t) => t.length >= 2).slice(0, 8);
  if (!tokens.length) return { articles: [] as Article[], searched: 0 };
  const params: unknown[] = [ownerId];
  const where = ["a.owner_id = $1"];
  for (const t of tokens) {
    params.push(`%${likeEscape(t)}%`);
    where.push(`a.search_text like $${params.length}`);
  }
  if (filters.category) { params.push(filters.category); where.push(`a.category_slug = $${params.length}`); }
  if (filters.sourceId) { params.push(filters.sourceId); where.push(`a.source_id = $${params.length}`); }
  const lang = langClause(params, filters.onlyLang);
  if (lang) where.push(lang);
  params.push(limit);
  const rows = await query<ArticleRow>(
    `select ${ARTICLE_COLS} ${ARTICLE_FROM} where ${where.join(" and ")} order by a.sort_at desc limit $${params.length}`,
    params,
  );
  const total = await one<{ n: number }>(`select count(*)::int n from articles where owner_id = $1`, [ownerId]);
  return { articles: rows.map(toArticle), searched: total?.n ?? 0 };
}

export async function getArticle(ownerId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const row = await one<ArticleRow>(`select ${ARTICLE_COLS} ${ARTICLE_FROM} where a.owner_id = $1 and a.id = $2`, [ownerId, id]);
  if (!row) return null;
  const article = toArticle(row);
  const sameStory = (await query<ArticleRow>(
    `select ${ARTICLE_COLS} ${ARTICLE_FROM} where a.owner_id = $1 and a.story_key = $2 and a.id <> $3 order by a.sort_at desc limit 10`,
    [ownerId, row.story_key, id],
  )).map(toArticle);
  const moreFromSource = (await query<ArticleRow>(
    `select ${ARTICLE_COLS} ${ARTICLE_FROM} where a.owner_id = $1 and a.source_id = $2 and a.id <> $3 order by a.sort_at desc limit 5`,
    [ownerId, row.source_id, id],
  )).map(toArticle);
  return { article, sameStory, moreFromSource };
}

export async function lastSuccessfulRefresh(ownerId: string): Promise<string | null> {
  const r = await one<{ t: Date | null }>(`select max(last_success_at) t from sources where owner_id = $1`, [ownerId]);
  return r?.t ? new Date(r.t).toISOString() : null;
}

export async function countSince(ownerId: string, since: string | null): Promise<number> {
  if (!since) return 0;
  const r = await one<{ n: number }>(
    `select count(distinct a.story_key)::int n from articles a join sources s on s.id = a.source_id
     where a.owner_id = $1 and s.enabled and a.fetched_at > $2 and a.sort_at > $2::timestamptz - interval '12 hours'`,
    [ownerId, since],
  );
  return r?.n ?? 0;
}

type SourceRow = {
  id: string; name: string; category_slug: string; adapter: string; feed_url: string | null; site_url: string | null;
  status: SourceHealth["status"]; status_note: string | null; is_discovery: boolean; enabled: boolean; priority: number;
  cooldown_minutes: number | null; last_attempt_at: Date | null; last_success_at: Date | null; last_error: string | null;
  consecutive_failures: number; n: number; language: string | null; subtopic: string | null;
};

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);

export async function listSources(ownerId: string): Promise<SourceHealth[]> {
  const rows = await query<SourceRow>(
    `select s.*, (select count(*)::int from articles a where a.source_id = s.id) n
     from sources s where s.owner_id = $1 order by s.category_slug, s.name`,
    [ownerId],
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, category: r.category_slug, adapter: r.adapter, feedUrl: r.feed_url, siteUrl: r.site_url,
    status: r.status, statusNote: r.status_note, isDiscovery: r.is_discovery, enabled: r.enabled, priority: r.priority,
    cooldownMinutes: r.cooldown_minutes, lastAttemptAt: iso(r.last_attempt_at), lastSuccessAt: iso(r.last_success_at),
    lastError: r.last_error, consecutiveFailures: r.consecutive_failures, articleCount: r.n, language: r.language, subtopic: r.subtopic,
  }));
}

export async function listWatchlist(ownerId: string): Promise<WatchItem[]> {
  const rows = await query<{ id: string; name: string; kind: WatchItem["kind"]; terms: string[]; exclusions: string[]; discovery_source_id: string | null; boost: boolean }>(
    `select id, name, kind, terms, exclusions, discovery_source_id, boost from watchlist_items where owner_id = $1 order by created_at`,
    [ownerId],
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, kind: r.kind, terms: r.terms, exclusions: r.exclusions, discoverySourceId: r.discovery_source_id, boost: r.boost,
  }));
}

/** How long a generated AI recap is reused before new stories justify spending another request. */
const AI_REUSE_MINUTES: Record<RecapPeriod, number> = { day: 120, week: 720 };
/** After an AI failure, don't retry for this long, even if new stories arrived (keeps the free budget from draining). */
const AI_RETRY_MINUTES = 30;

async function fetchedDays(ownerId: string, since: Date): Promise<Set<string>> {
  const rows = await query<{ d: string }>(
    `select distinct to_char(fetched_at at time zone 'Europe/Warsaw', 'YYYY-MM-DD') d from articles where owner_id = $1 and fetched_at > $2`,
    [ownerId, since.toISOString()],
  );
  return new Set(rows.map((r) => r.d));
}

/**
 * Daily or weekly recap in the reader's language. Without AI (or over budget) it is an extractive list of publisher
 * headlines per category. With AI, the cached recap is served if recent; otherwise the page renders the extractive
 * version immediately and the client asks /api/ai to generate (generateAi: true).
 */
export async function getRecap(
  ownerId: string, ranked: RankedStory[], categories: Category[], now: Date,
  opts: { period: RecapPeriod; lang: Lang; generateAi: boolean; week?: WeekChoice },
): Promise<Recap> {
  const { period, lang } = opts;
  const range = period === "week" ? weekRange(now, opts.week ?? "current") : defaultRange("day", now);
  const groups = selectRecapStories(ranked, categories, now, period, undefined, range);
  const gaps = period === "week" ? coverageGaps(await fetchedDays(ownerId, range.start), range.start, range.end) : [];
  const base = buildExtractiveRecap({ groups, period, lang, now, gaps, range });
  // Cache key date: the day for daily recaps, the edition's Monday for weekly ones (so editions never mix).
  const editionDate = warsawDay(period === "week" ? range.start : now);
  const storyCount = [...groups.values()].reduce((n, l) => n + l.length, 0);
  if (!aiConfigured()) return { ...base, notes: storyCount ? [...base.notes, "noAi"] : base.notes };
  if (storyCount < 3) return base;

  const hash = recapInputHash(groups, period, lang);
  const cached = await one<{ content: unknown; mode: string }>(
    `select content, mode from daily_briefs
     where owner_id = $1 and period = $2 and language = $3 and brief_date = $7::date
       and ((mode = 'ai' and (input_hash = $4 or created_at > now() - make_interval(mins => $5)))
         or (mode = 'extractive' and created_at > now() - make_interval(mins => case when model = 'rate-limited' then 2 else $6 end)))
     order by (mode = 'ai') desc, created_at desc limit 1`,
    [ownerId, period, lang, hash, AI_REUSE_MINUTES[period], AI_RETRY_MINUTES, editionDate],
  );
  if (cached?.mode === "ai") {
    const recap = json<Recap | null>(cached.content, null);
    if (recap) return { ...recap, gaps };
  }
  if (cached?.mode === "extractive") return { ...base, notes: [...base.notes, "aiFailed"] };
  if (!opts.generateAi) return { ...base, aiPending: true };

  const started = Date.now();
  const ai = await generateAiRecap(ownerId, { groups, categories, period, lang, base });
  // One line per attempt in the server logs (Vercel → Logs); never the key or article text.
  if (ai.ok) console.info(`[ai] ${period} recap ok (${ai.recap.mode}) in ${Date.now() - started} ms`);
  else console.warn(`[ai] ${period} recap failed in ${Date.now() - started} ms: ${ai.error}`);
  await query(
    `insert into daily_briefs(owner_id, brief_date, input_hash, mode, model, content, period, language)
     values ($1, $2::date, $3, $4, $5, $6::jsonb, $7, $8) on conflict (owner_id, input_hash, mode) do nothing`,
    // A failure is remembered (model column marks a per-minute rate limit, which clears quickly) so page views don't retry it.
    [ownerId, editionDate, hash, ai.ok ? "ai" : "extractive", ai.ok ? ai.recap.model : / 429 /.test(ai.error) ? "rate-limited" : null, JSON.stringify(ai.ok ? ai.recap : base), period, lang],
  );
  return ai.ok ? ai.recap : { ...base, notes: [...base.notes, "aiFailed"] };
}

/** Swaps in cached AI translations for stories in another language (originals stay on the article page). */
export async function localize<T extends Article>(ownerId: string, list: T[], lang: Lang): Promise<T[]> {
  const ids = list.filter((a) => a.language && a.language !== lang).map((a) => a.id);
  if (!ids.length) return list;
  return applyTranslations(list, await getTranslations(ownerId, ids, lang));
}

function pgRegexEscape(s: string) {
  return s.replace(/[\\.^$|?*+()[\]{}]/g, "\\$&");
}

function termsPattern(terms: string[]): string | null {
  const norm = terms.map((t) => normalizeForSearch(t)).filter((t) => t.length >= 2);
  if (!norm.length) return null;
  return `(^|[^[:alnum:]])(${norm.map(pgRegexEscape).join("|")})([^[:alnum:]]|$)`;
}

/** Watchlist matches across all stored articles (30-day retention), word-boundary and diacritic-insensitive. */
export async function watchlistMatches(ownerId: string, item: WatchItem, limit = 30): Promise<{ articles: Article[]; total: number }> {
  const inc = termsPattern(item.terms);
  if (!inc) return { articles: [], total: 0 };
  const exc = termsPattern(item.exclusions);
  const params: unknown[] = [ownerId, inc];
  let where = `a.owner_id = $1 and a.search_text ~ $2`;
  if (exc) {
    params.push(exc);
    where += ` and a.search_text !~ $3`;
  }
  const total = await one<{ n: number }>(`select count(distinct a.story_key)::int n from articles a where ${where}`, params);
  params.push(limit);
  const rows = await query<ArticleRow>(`select ${ARTICLE_COLS} ${ARTICLE_FROM} where ${where} order by a.sort_at desc limit $${params.length}`, params);
  return { articles: rows.map(toArticle), total: total?.n ?? 0 };
}

export async function storedArticleCount(ownerId: string): Promise<number> {
  return (await one<{ n: number }>(`select count(*)::int n from articles where owner_id = $1`, [ownerId]))?.n ?? 0;
}

/**
 * Adaptive weighting from "more/less like this" feedback over the last 30 days, aggregated per source and bounded to [-1, 1]
 * (tanh of the net vote count / 3), so a few votes shift ranking gently and never hide a source entirely.
 */
export async function getSourceAffinity(ownerId: string): Promise<Record<string, number>> {
  const rows = await query<{ source_id: string; net: number }>(
    `select a.source_id, sum(f.value)::int net from article_feedback f join articles a on a.id = f.article_id
     where f.owner_id = $1 and f.created_at > now() - interval '30 days' group by a.source_id`,
    [ownerId],
  );
  return Object.fromEntries(rows.map((r) => [r.source_id, Math.tanh(r.net / 3)]));
}
