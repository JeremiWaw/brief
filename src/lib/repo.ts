import "server-only";
import { query, one, json } from "./db";
import type { Category, Preferences, SourceHealth, SourceRole, WatchItem } from "./types";
import { CATEGORIES } from "./catalog";
import type { Lang } from "./i18n";

const CATEGORY_NAMES = new Map(CATEGORIES.map((c) => [c.slug, c]));

export async function getCategories(lang: Lang): Promise<Category[]> {
  const rows = await query<Category>(`select slug, name from categories order by sort_order`);
  return rows.map((c) => {
    const def = CATEGORY_NAMES.get(c.slug);
    return { slug: c.slug, name: def ? (lang === "pl" ? def.namePl : def.name) : c.name };
  });
}

type PrefRow = {
  theme: Preferences["theme"]; category_interest: unknown; category_cooldowns: unknown; commentary: unknown;
  language: Lang; last_seen_at: Date | null; visit_baseline_at: Date | null;
};

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);

function toPrefs(r: PrefRow | null): Preferences {
  return {
    theme: r?.theme ?? "system",
    language: r?.language ?? "pl",
    categoryInterest: json<Record<string, number>>(r?.category_interest, {}),
    categoryCooldowns: json<Record<string, number>>(r?.category_cooldowns, {}),
    commentary: json<Record<string, boolean>>(r?.commentary, {}),
    lastSeenAt: iso(r?.last_seen_at ?? null),
    visitBaselineAt: iso(r?.visit_baseline_at ?? null),
  };
}

export async function getPreferences(ownerId: string): Promise<Preferences> {
  return toPrefs(await one<PrefRow>(`select * from user_preferences where owner_id = $1`, [ownerId]));
}

export async function touchVisit(ownerId: string): Promise<Preferences> {
  const r = await one<PrefRow>(
    `update user_preferences set
       visit_baseline_at = case when last_seen_at is null or last_seen_at < now() - interval '30 minutes'
                                then last_seen_at else visit_baseline_at end,
       last_seen_at = now()
     where owner_id = $1 returning *`,
    [ownerId],
  );
  return toPrefs(r);
}

export async function lastSuccessfulRefresh(ownerId: string): Promise<string | null> {
  const r = await one<{ t: Date | null }>(`select max(last_success_at) t from sources where owner_id = $1`, [ownerId]);
  return iso(r?.t ?? null);
}

type SourceRow = {
  id: string; name: string; category_slug: string; adapter: string; feed_url: string | null; site_url: string | null;
  status: SourceHealth["status"]; status_note: string | null; is_discovery: boolean; enabled: boolean; priority: number;
  role: SourceRole; perspective: string | null;
  cooldown_minutes: number | null; last_attempt_at: Date | null; last_success_at: Date | null; last_error: string | null;
  consecutive_failures: number; n: number; language: string | null;
};

export async function listSources(ownerId: string): Promise<SourceHealth[]> {
  const rows = await query<SourceRow>(
    `select s.*, (select count(*)::int from articles a where a.source_id = s.id) n
     from sources s where s.owner_id = $1 order by s.category_slug, s.name`,
    [ownerId],
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, category: r.category_slug, adapter: r.adapter, feedUrl: r.feed_url, siteUrl: r.site_url,
    status: r.status, statusNote: r.status_note, isDiscovery: r.is_discovery, enabled: r.enabled, priority: r.priority,
    role: r.role, perspective: r.perspective,
    cooldownMinutes: r.cooldown_minutes, lastAttemptAt: iso(r.last_attempt_at), lastSuccessAt: iso(r.last_success_at),
    lastError: r.last_error, consecutiveFailures: r.consecutive_failures, articleCount: r.n, language: r.language,
  }));
}

export async function listWatchlist(ownerId: string): Promise<WatchItem[]> {
  const rows = await query<{ id: string; name: string; terms: string[]; exclusions: string[]; discovery_source_id: string | null }>(
    `select id, name, terms, exclusions, discovery_source_id from watchlist_items where owner_id = $1 order by created_at`,
    [ownerId],
  );
  return rows.map((r) => ({ id: r.id, name: r.name, terms: r.terms, exclusions: r.exclusions, discoverySourceId: r.discovery_source_id }));
}
