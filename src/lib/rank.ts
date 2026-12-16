import type { Article, RankedStory, WatchItem } from "./types";
import { normalizeForSearch } from "./text";

export type RankOptions = {
  now: Date;
  categoryInterest: Record<string, number>; // 0 hidden, 1 normal, 2 more
  watchlist: WatchItem[];
  /** Learned from feedback: sourceId → bounded affinity in [-1, 1]. */
  sourceAffinity?: Record<string, number>;
  /** Recency half-life; the weekly recap uses a longer one so the week's biggest stories can outrank today's. */
  halfLifeHours?: number;
  /** Reader's language: within a cluster of the same story, prefer coverage in this language as the lead. */
  preferLanguage?: string;
};

const HALF_LIFE_HOURS = 10;

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Word-boundary, diacritic-insensitive term matcher shared by watchlist, priority topics and search highlighting. */
export function termMatcher(terms: string[]): ((text: string) => boolean) | null {
  const norm = terms.map((t) => normalizeForSearch(t)).filter((t) => t.length >= 2);
  if (!norm.length) return null;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${norm.map(escapeRegex).join("|")})(?=$|[^\\p{L}\\p{N}])`, "u");
  return (text: string) => re.test(text);
}

export function watchMatches(item: Pick<WatchItem, "terms" | "exclusions">, normalizedText: string): boolean {
  const inc = termMatcher(item.terms);
  if (!inc || !inc(normalizedText)) return false;
  const exc = termMatcher(item.exclusions);
  return !(exc && exc(normalizedText));
}

export function articleText(a: Pick<Article, "title" | "snippet">): string {
  return normalizeForSearch(`${a.title} ${a.snippet}`);
}

/**
 * Deterministic ranking: recency decay × (source priority + watchlist match (more for boosted watches) + coverage breadth + category interest).
 * Collapses near-duplicate stories (same storyKey) into one entry with related links.
 */
export function rankStories(articles: Article[], opts: RankOptions): RankedStory[] {
  const watch = opts.watchlist.map((w) => ({ w, inc: termMatcher(w.terms), exc: termMatcher(w.exclusions) }));
  const halfLife = opts.halfLifeHours ?? HALF_LIFE_HOURS;
  const lang = opts.preferLanguage;

  const groups = new Map<string, Article[]>();
  for (const a of articles) {
    if ((opts.categoryInterest[a.category] ?? 1) === 0) continue;
    const g = groups.get(a.storyKey);
    if (g) g.push(a);
    else groups.set(a.storyKey, [a]);
  }

  const out: RankedStory[] = [];
  for (const group of groups.values()) {
    // Lead article: prefer the reader's language, publisher feeds over discovery, then priority, then having an image, then newest.
    group.sort(
      (x, y) =>
        (lang ? Number(y.language === lang) - Number(x.language === lang) : 0) ||
        Number(x.isDiscovery) - Number(y.isDiscovery) ||
        y.sourcePriority - x.sourcePriority ||
        Number(!!y.imageUrl) - Number(!!x.imageUrl) ||
        Date.parse(y.sortAt) - Date.parse(x.sortAt),
    );
    const lead = group[0];
    const text = articleText(lead);
    const newest = Math.max(...group.map((a) => Date.parse(a.sortAt)));
    const ageHours = Math.max(0, (opts.now.getTime() - newest) / 3_600_000);
    const recency = Math.pow(0.5, ageHours / halfLife);
    const distinctSources = new Set(group.map((a) => a.sourceId)).size;
    const matched = watch.filter(({ inc, exc }) => inc && inc(text) && !(exc && exc(text))).map(({ w }) => w);
    const matchedWatch = matched.map((w) => w.name);
    const interest = opts.categoryInterest[lead.category] ?? 1;
    const feedback = group.reduce((s, a) => s + (a.feedback ?? 0), 0);

    const base =
      1 +
      (lead.sourcePriority - 3) * 0.25 +
      (matched.some((w) => w.boost) ? 0.8 : 0) +
      (matched.length ? 0.6 : 0) +
      Math.min(distinctSources - 1, 3) * 0.35 +
      (interest === 2 ? 0.4 : 0) +
      (lead.imageUrl ? 0.1 : 0) +
      (lead.isDiscovery ? -0.3 : 0) +
      Math.max(-0.5, Math.min(0.5, feedback * 0.25)) +
      (opts.sourceAffinity?.[lead.sourceId] ?? 0) * 0.3;
    out.push({
      ...lead,
      score: Math.max(0.05, base) * recency,
      related: group.slice(1).map((a) => ({ id: a.id, title: a.title, url: a.url, sourceName: a.sourceName })),
      matchedWatch,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Greedy pick with a per-category cap so Top Stories stay diverse. */
export function pickDiverse(stories: RankedStory[], count: number, perCategory = 2, exclude = new Set<string>()): RankedStory[] {
  const picked: RankedStory[] = [];
  const perCat = new Map<string, number>();
  for (const s of stories) {
    if (picked.length >= count) break;
    if (exclude.has(s.id)) continue;
    const n = perCat.get(s.category) ?? 0;
    if (n >= perCategory) continue;
    picked.push(s);
    perCat.set(s.category, n + 1);
  }
  return picked;
}
