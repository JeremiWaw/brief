import crypto from "node:crypto";
import { query, one, tx, json } from "../db";
import { safeFetch } from "../net/safe-fetch";
import { parseFeed, type ParsedItem } from "../feeds/parse";
import { normalizeForSearch, titleTokens } from "../text";
import { assignStoryKey, type ClusterRef } from "./cluster";
import { effectiveCooldown, isEligible, nextEligibleAt, LEASE_SECONDS, MAX_ITEMS_PER_FETCH, RETENTION_DAYS, type Trigger } from "./policy";

type SourceRow = {
  id: string;
  name: string;
  adapter: string;
  feed_url: string | null;
  language: string | null;
  category_slug: string;
  cooldown_minutes: number | null;
  consecutive_failures: number;
  last_attempt_at: Date | null;
  lease_until: Date | null;
  etag: string | null;
  last_modified: string | null;
};

export type SourceResult = {
  sourceId: string;
  name: string;
  ok: boolean;
  newArticles: number;
  notModified?: boolean;
  error?: string;
};

export type RefreshResponse = {
  results: SourceResult[];
  remaining: number;
  eligibleTotal: number;
  skippedCooldown: number;
  nextEligibleAt: string | null;
};

const BATCH_SIZE = 8;
const CONCURRENCY = 4;

export async function loadCooldownConfig(ownerId: string) {
  const cats = await query<{ slug: string; default_cooldown_minutes: number }>(`select slug, default_cooldown_minutes from categories`);
  const defaults = Object.fromEntries(cats.map((c) => [c.slug, c.default_cooldown_minutes]));
  const pref = await one<{ category_cooldowns: unknown }>(`select category_cooldowns from user_preferences where owner_id = $1`, [ownerId]);
  const overrides = json<Record<string, number>>(pref?.category_cooldowns, {});
  return { defaults, overrides };
}

/**
 * One bounded refresh step. The client calls repeatedly while `remaining > 0`.
 * Each call leases at most BATCH_SIZE sources atomically, so concurrent devices never double-fetch.
 */
export async function refreshStep(ownerId: string, trigger: Trigger): Promise<RefreshResponse> {
  await maybeCleanup(ownerId);
  const { defaults, overrides } = await loadCooldownConfig(ownerId);
  const sources = await query<SourceRow>(
    `select id, name, adapter, feed_url, language, category_slug, cooldown_minutes, consecutive_failures,
            last_attempt_at, lease_until, etag, last_modified
     from sources where owner_id = $1 and enabled and status = 'active' and feed_url is not null
     order by priority desc, last_attempt_at asc nulls first`,
    [ownerId],
  );
  const now = new Date();
  const eligible = sources.filter((s) => isEligible(s, trigger, now, defaults, overrides));
  const skippedCooldown = sources.length - eligible.length;
  const upcoming = sources
    .map((s) => nextEligibleAt(s, trigger, defaults, overrides))
    .filter((d): d is Date => !!d && d > now)
    .sort((a, b) => a.getTime() - b.getTime())[0];

  const leased: SourceRow[] = [];
  const token = crypto.randomUUID();
  for (const s of eligible) {
    if (leased.length >= BATCH_SIZE) break;
    const got = await tryLease(ownerId, s.id, token, effectiveCooldown(s, trigger, defaults, overrides));
    if (got) leased.push(s);
  }

  const results: SourceResult[] = [];
  if (leased.length) {
    const pool = await loadClusterPool(ownerId);
    const queue = [...leased];
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
        while (queue.length) {
          const s = queue.shift()!;
          results.push(await ingestSource(ownerId, s, token, pool));
        }
      }),
    );
  }

  return {
    results,
    remaining: Math.max(0, eligible.length - leased.length),
    eligibleTotal: eligible.length,
    skippedCooldown,
    nextEligibleAt: upcoming ? upcoming.toISOString() : null,
  };
}

/**
 * Atomic lease: re-checks lease expiry and cooldown inside a single UPDATE, so concurrent requests from several
 * devices can never fetch the same source twice. Returns true if this caller now owns the lease.
 */
export async function tryLease(ownerId: string, sourceId: string, token: string, cooldownMinutes: number): Promise<boolean> {
  const got = await one<{ id: string }>(
    `update sources set lease_until = now() + make_interval(secs => $3), lease_token = $2, last_attempt_at = now()
     where id = $1 and owner_id = $4 and (lease_until is null or lease_until < now())
       and (last_attempt_at is null or last_attempt_at <= now() - make_interval(mins => $5))
     returning id`,
    [sourceId, token, LEASE_SECONDS, ownerId, cooldownMinutes],
  );
  return !!got;
}

async function loadClusterPool(ownerId: string): Promise<ClusterRef[]> {
  const rows = await query<{ story_key: string; title: string }>(
    `select story_key, title from articles where owner_id = $1 and sort_at > now() - interval '72 hours' order by sort_at desc limit 2000`,
    [ownerId],
  );
  return rows.map((r) => ({ storyKey: r.story_key, tokens: titleTokens(r.title) }));
}

function errorMessage(e: unknown): string {
  const err = e as Error & { cause?: Error & { code?: string } };
  const cause = err.cause ? ` (${err.cause.code ?? err.cause.message})` : "";
  if (err.name === "TimeoutError" || err.name === "AbortError") return "Timed out";
  return `${err.message}${cause}`.slice(0, 300);
}

export async function ingestSource(ownerId: string, s: SourceRow, leaseToken: string, pool: ClusterRef[]): Promise<SourceResult> {
  try {
    const headers: Record<string, string> = {};
    if (s.etag) headers["if-none-match"] = s.etag;
    if (s.last_modified) headers["if-modified-since"] = s.last_modified;
    let res = await safeFetch(s.feed_url!, { headers, timeoutMs: 12_000 }).catch(async (e) => {
      // One quick retry for transient network errors (not for blocked/oversized responses).
      if ((e as Error).name === "UnsafeUrlError" || (e as Error).name === "FetchLimitError") throw e;
      await new Promise((r) => setTimeout(r, 800));
      return safeFetch(s.feed_url!, { headers, timeoutMs: 8_000 });
    });
    if (res.status >= 500 || res.status === 429) {
      await new Promise((r) => setTimeout(r, 800));
      res = await safeFetch(s.feed_url!, { headers, timeoutMs: 8_000 });
    }
    if (res.notModified) {
      await markSuccess(s.id, leaseToken, null, null, 0, true);
      return { sourceId: s.id, name: s.name, ok: true, newArticles: 0, notModified: true };
    }
    if (res.status >= 400) throw new Error(`HTTP ${res.status}`);

    const feed = await parseFeed(res.body, res.url);
    const cutoff = Date.now() - RETENTION_DAYS * 86400_000;
    const items = feed.items
      .filter((i) => !i.publishedAt || i.publishedAt.getTime() > cutoff)
      .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
      .slice(0, MAX_ITEMS_PER_FETCH)
      .map((i) => (s.adapter === "google_news" ? splitGoogleNewsTitle(i) : i));

    const inserted = await upsertArticles(ownerId, s, items, feed.language, pool);
    await markSuccess(s.id, leaseToken, res.headers.get("etag"), res.headers.get("last-modified"), feed.items.length, false);
    return { sourceId: s.id, name: s.name, ok: true, newArticles: inserted };
  } catch (e) {
    const msg = errorMessage(e);
    await query(
      `update sources set last_error = $2, consecutive_failures = consecutive_failures + 1, lease_until = null, lease_token = null
       where id = $1 and lease_token = $3`,
      [s.id, msg, leaseToken],
    );
    return { sourceId: s.id, name: s.name, ok: false, newArticles: 0, error: msg };
  }
}

/** Google News titles end with " - Publisher"; keep the publisher as attribution. */
function splitGoogleNewsTitle(i: ParsedItem): ParsedItem {
  const idx = i.title.lastIndexOf(" - ");
  if (idx < 15) return i;
  const publisher = i.title.slice(idx + 3).trim();
  return { ...i, title: i.title.slice(0, idx).trim(), author: publisher || i.author, snippet: "" };
}

async function upsertArticles(ownerId: string, s: SourceRow, items: ParsedItem[], feedLang: string | null, pool: ClusterRef[]): Promise<number> {
  if (!items.length) return 0;
  return tx(async (db) => {
    let inserted = 0;
    for (const it of items) {
      const storyKey = assignStoryKey(it.title, pool);
      const ref = pool[pool.length - 1]; // pushed synchronously by assignStoryKey
      const fetchedAt = new Date();
      const sortAt = it.publishedAt ?? fetchedAt;
      const rows = await db.query<{ id: string }>(
        `insert into articles(owner_id, source_id, external_id, url, canonical_url, title, snippet, image_url, author, language,
                              category_slug, published_at, fetched_at, sort_at, story_key, search_text)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         on conflict do nothing returning id`,
        [
          ownerId, s.id, it.externalId, it.url, it.canonicalUrl, it.title, it.snippet, it.imageUrl, it.author,
          s.language ?? feedLang, s.category_slug, it.publishedAt, fetchedAt, sortAt, storyKey,
          normalizeForSearch(`${it.title} ${it.snippet} ${it.author ?? ""}`),
        ],
      );
      if (rows.length) inserted++;
      else pool.splice(pool.indexOf(ref), 1); // already stored: don't let a duplicate seed the cluster pool
    }
    return inserted;
  });
}

async function markSuccess(id: string, leaseToken: string, etag: string | null, lastModified: string | null, count: number, notModified: boolean) {
  await query(
    `update sources set last_success_at = now(), last_error = null, consecutive_failures = 0, lease_until = null, lease_token = null,
       etag = coalesce($3, etag), last_modified = coalesce($4, last_modified),
       last_item_count = case when $5 then last_item_count else $6 end
     where id = $1 and lease_token = $2`,
    [id, leaseToken, etag, lastModified, notModified, count],
  );
}

/** Retention: runs at most hourly, only as part of a refresh request (no background jobs). */
async function maybeCleanup(ownerId: string) {
  const claimed = await one<{ owner_id: string }>(
    `update user_preferences set last_cleanup_at = now()
     where owner_id = $1 and (last_cleanup_at is null or last_cleanup_at < now() - interval '1 hour') returning owner_id`,
    [ownerId],
  );
  if (!claimed) return;
  await query(`delete from articles where owner_id = $1 and sort_at < now() - make_interval(days => $2)`, [ownerId, RETENTION_DAYS]);
  await query(`delete from daily_briefs where owner_id = $1 and created_at < now() - make_interval(days => $2)`, [ownerId, RETENTION_DAYS]);
  await query(`delete from sessions where expires_at < now()`);
  await query(`delete from rate_limits where window_start < now() - interval '1 day'`);
  await query(`delete from ai_usage where day < current_date - 60`);
}
