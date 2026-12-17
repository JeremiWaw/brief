import "server-only";
import crypto from "node:crypto";
import type { Lang } from "../i18n";
import type { Edition, EditionNote, Period, WeekChoice } from "../types";
import { aiConfigured } from "../ai/provider";
import { getCategories, getPreferences, listWatchlist } from "../repo";
import { aiDay, type AiEditionResult } from "./daily-ai";
import { extractiveDay, extractiveWeek, weekPool } from "./extractive";
import { editionDate, editionRange, rangeDays, weekDays } from "./range";
import { selectPool } from "./select";
import { claimRun, loadArticles, loadDailies, loadStored, releaseRun, saveStored, type Key, type Stored } from "./store";
import { assembleEdition, MIN_STORIES } from "./story";
import { aiWeek } from "./weekly-ai";

export type EditionOptions = { period: Period; lang: Lang; week?: WeekChoice };

type Prepared = { key: Key; base: Edition; hash: string; candidates: number; aiAllowed: boolean; generate: () => Promise<AiEditionResult> };

const RETRY_MINUTES = 30;
const RATE_LIMIT_RETRY_MINUTES = 2;
const RUN_LEASE_SECONDS = 120;

function digest(parts: string[]): string {
  return crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 32);
}

async function prepare(ownerId: string, now: Date, opts: EditionOptions): Promise<Prepared> {
  const { period, lang } = opts;
  const range = editionRange(period, now, opts.week ?? "current");
  const key: Key = { ownerId, period, date: editionDate(period, range), lang };
  const [categories, prefs, follows] = await Promise.all([getCategories(lang), getPreferences(ownerId), listWatchlist(ownerId)]);
  const settings = digest([
    ...categories.map((c) => `${c.slug}:${prefs.categoryInterest[c.slug] ?? 1}:${period === "day" && prefs.commentary[c.slug] ? 1 : 0}`),
    ...(period === "day" ? follows.map((f) => `${f.name}:${f.terms.join(",")}:${f.exclusions.join(",")}`) : []),
  ]);
  const edition = (sections: Edition["sections"], gaps: string[]) =>
    assembleEdition({ period, lang, mode: "extractive", model: null, now, range, overview: null, sections, gaps, notes: [] });

  if (period === "day") {
    const pools = selectPool(await loadArticles(ownerId, range), {
      now, range, categories, interest: prefs.categoryInterest, commentary: prefs.commentary, follows, lang,
    });
    return {
      key,
      base: edition(extractiveDay(pools), []),
      hash: `${settings}.${digest([period, lang, ...pools.flatMap((p) => [p.category, ...p.clusters.map((c) => `${c.key}:${c.articles.length}:${c.followed.join(",")}`), ...p.commentary.map((a) => a.id)])])}`,
      candidates: pools.reduce((n, p) => n + p.clusters.length, 0),
      aiAllowed: true,
      generate: () => aiDay(ownerId, { pools, categories, lang, range, now }),
    };
  }

  const dailies = await loadDailies(ownerId, lang, weekDays(range));
  const covered = new Set(dailies.map((d) => d.date));
  const gaps = rangeDays(range).filter((d) => !covered.has(d));
  const pools = weekPool(dailies, categories, prefs.categoryInterest);
  return {
    key,
    base: edition(extractiveWeek(pools), gaps),
    hash: `${settings}.${digest([period, lang, ...pools.flatMap((p) => [p.category, ...p.stories.map((s) => s.id)])])}`,
    candidates: pools.reduce((n, p) => n + p.stories.length, 0),
    aiAllowed: opts.week === "previous",
    generate: () => aiWeek(ownerId, { pools, categories, lang, range, gaps, now }),
  };
}

async function load(ownerId: string, now: Date, opts: EditionOptions) {
  const prepared = await prepare(ownerId, now, opts);
  const stored = await loadStored(prepared.key);
  if (opts.period === "day" && stored.extractive?.inputHash !== prepared.hash) {
    await saveStored(prepared.key, "extractive", prepared.hash, null, prepared.base);
  }
  return { prepared, stored };
}

const minutesSince = (s: Stored, now: Date) => (now.getTime() - s.createdAt.getTime()) / 60_000;

function isFresh(ai: Stored | undefined, prepared: Prepared): boolean {
  return !!ai && !!storedEdition(ai) && settingsOf(ai.inputHash) === settingsOf(prepared.hash);
}

function settingsOf(hash: string): string {
  return hash.split(".")[0];
}

function isRateLimitError(error: string): boolean {
  return /\bHTTP 429\b/.test(error);
}

function isBackingOff(failed: Stored | undefined, now: Date): boolean {
  if (!failed) return false;
  const rateLimited = (failed.content as { rateLimited?: boolean } | null)?.rateLimited === true;
  return minutesSince(failed, now) < (rateLimited ? RATE_LIMIT_RETRY_MINUTES : RETRY_MINUTES);
}

function withNotes(edition: Edition, base: Edition, extra: EditionNote[]): Edition {
  const notes = [...edition.notes.filter((n) => n !== "gaps"), ...(base.gaps.length ? (["gaps"] as const) : []), ...extra];
  return { ...edition, gaps: base.gaps, notes: [...new Set(notes)] };
}

function storedEdition(ai: Stored | undefined): Edition | null {
  const e = ai?.content as Edition | null | undefined;
  return e && Array.isArray(e.sections) ? e : null;
}

export async function getEdition(ownerId: string, now: Date, opts: EditionOptions): Promise<Edition> {
  const { prepared, stored } = await load(ownerId, now, opts);
  const { base } = prepared;
  if (!aiConfigured()) return withNotes(base, base, base.sections.length ? ["noAi"] : []);
  if (!prepared.aiAllowed) return withNotes(base, base, base.sections.length ? ["inProgress"] : []);
  if (prepared.candidates < MIN_STORIES) return base;
  const ai = storedEdition(stored.ai);
  const shown = withNotes(ai ?? base, base, []);
  if (isFresh(stored.ai, prepared)) return shown;
  if (isBackingOff(stored.failed, now)) return withNotes(shown, base, ["aiFailed"]);
  return { ...shown, pending: true };
}

export async function generateEdition(ownerId: string, now: Date, opts: EditionOptions): Promise<{ changed: boolean }> {
  if (!aiConfigured()) return { changed: false };
  const { prepared, stored } = await load(ownerId, now, opts);
  if (!prepared.aiAllowed || prepared.candidates < MIN_STORIES) return { changed: false };
  if (isFresh(stored.ai, prepared) || isBackingOff(stored.failed, now)) return { changed: false };
  const claimedAt = await claimRun(prepared.key, RUN_LEASE_SECONDS);
  if (!claimedAt) return { changed: false };
  try {
    const started = Date.now();
    const result = await prepared.generate();
    const ms = Date.now() - started;
    if (result.ok) {
      await saveStored(prepared.key, "ai", prepared.hash, result.edition.model, result.edition);
      console.info(`[ai] ${opts.period} edition ok in ${ms} ms${result.edition.notes.includes("partial") ? " (partial)" : ""}`);
    } else {
      await saveStored(prepared.key, "failed", prepared.hash, null, { error: result.error, rateLimited: isRateLimitError(result.error) });
      console.warn(`[ai] ${opts.period} edition failed in ${ms} ms: ${result.error}`);
    }
  } finally {
    await releaseRun(prepared.key, claimedAt);
  }
  return { changed: true };
}
