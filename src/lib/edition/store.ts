import { json, one, query } from "../db";
import type { Lang } from "../i18n";
import type { Article, Edition, Period, SourceRole } from "../types";
import type { DailyEdition } from "./extractive";
import type { Range } from "./range";

type StoredMode = "ai" | "extractive" | "failed";

export type Stored = { mode: StoredMode; inputHash: string; model: string | null; content: unknown; createdAt: Date };

export type Key = { ownerId: string; period: Period; date: string; lang: Lang };

type ArticleRow = {
  id: string; title: string; snippet: string; url: string; source_id: string; source_name: string; source_priority: number;
  role: SourceRole; perspective: string | null; category_slug: string; language: string | null; sort_at: Date; story_key: string;
};

export async function loadArticles(ownerId: string, range: Range): Promise<Article[]> {
  const rows = await query<ArticleRow>(
    `select a.id, a.title, a.snippet, a.url, a.source_id, coalesce(a.publisher, s.name) source_name, s.priority source_priority,
            s.role, s.perspective, a.category_slug, a.language, a.sort_at, a.story_key
     from articles a join sources s on s.id = a.source_id
     where a.owner_id = $1 and s.enabled and a.sort_at >= $2 and a.sort_at <= $3
     order by a.sort_at desc limit 1500`,
    [ownerId, range.start.toISOString(), new Date(range.end.getTime() + 60_000).toISOString()],
  );
  return rows.map((r) => ({
    id: r.id, title: r.title, snippet: r.snippet, url: r.url, sourceId: r.source_id, sourceName: r.source_name,
    sourcePriority: r.source_priority, sourceRole: r.role, perspective: r.perspective, category: r.category_slug,
    language: r.language, sortAt: new Date(r.sort_at).toISOString(), storyKey: r.story_key,
  }));
}

type StoredRow = { mode: StoredMode; input_hash: string; model: string | null; content: unknown; created_at: Date };

export async function loadStored(key: Key): Promise<Partial<Record<StoredMode, Stored>>> {
  const rows = await query<StoredRow>(
    `select mode, input_hash, model, content, created_at from editions
     where owner_id = $1 and period = $2 and edition_date = $3::date and language = $4`,
    [key.ownerId, key.period, key.date, key.lang],
  );
  return Object.fromEntries(
    rows.map((r) => [r.mode, { mode: r.mode, inputHash: r.input_hash, model: r.model, content: json<unknown>(r.content, null), createdAt: new Date(r.created_at) }]),
  );
}

export async function saveStored(key: Key, mode: StoredMode, inputHash: string, model: string | null, content: unknown): Promise<void> {
  await query(
    `insert into editions(owner_id, period, edition_date, language, mode, model, input_hash, content)
     values ($1, $2, $3::date, $4, $5, $6, $7, $8::jsonb)
     on conflict (owner_id, period, edition_date, language, mode)
     do update set model = excluded.model, input_hash = excluded.input_hash, content = excluded.content, created_at = now()`,
    [key.ownerId, key.period, key.date, key.lang, mode, model, inputHash, JSON.stringify(content)],
  );
}

export async function loadDailies(ownerId: string, lang: Lang, days: string[]): Promise<DailyEdition[]> {
  if (!days.length) return [];
  const rows = await query<{ d: string; content: unknown }>(
    `select distinct on (edition_date) to_char(edition_date, 'YYYY-MM-DD') d, content from editions
     where owner_id = $1 and period = 'day' and language = $2 and mode in ('ai', 'extractive') and edition_date = any($3::date[])
     order by edition_date, (mode = 'ai') desc`,
    [ownerId, lang, days],
  );
  return rows
    .map((r) => ({ date: r.d, edition: json<Edition | null>(r.content, null) }))
    .filter((d): d is DailyEdition => !!d.edition && Array.isArray(d.edition.sections));
}

const runKey = (key: Key) => `edition-run:${key.ownerId}:${key.period}:${key.date}:${key.lang}`;

export async function claimRun(key: Key, seconds: number): Promise<Date | null> {
  const row = await one<{ window_start: Date }>(
    `insert into rate_limits(key, window_start, count) values ($1, date_trunc('milliseconds', now()), 1)
     on conflict (key) do update set window_start = date_trunc('milliseconds', now()), count = 1
     where rate_limits.window_start < now() - make_interval(secs => $2)
     returning window_start`,
    [runKey(key), seconds],
  );
  return row ? new Date(row.window_start) : null;
}

export async function releaseRun(key: Key, claimedAt: Date): Promise<void> {
  await query(`delete from rate_limits where key = $1 and window_start = $2`, [runKey(key), claimedAt.toISOString()]);
}
