import type { Article, Category, Period, WatchItem } from "../types";
import { isNoise } from "../ingest/noise";
import { titlesSimilar, titleTokens } from "../text";
import { followMatcher } from "./follows";
import type { Range } from "./range";

export type Cluster = { key: string; category: string; lead: Article; articles: Article[]; sources: number; followed: string[]; score: number };

export type CategoryPool = { category: string; cap: number; clusters: Cluster[]; commentary: Article[] };

export type PoolOptions = {
  now: Date;
  range: Range;
  categories: Category[];
  interest: Record<string, number>;
  commentary: Record<string, boolean>;
  follows: WatchItem[];
  lang: string;
};

const HALF_LIFE_HOURS = 10;
const EXTRA_CANDIDATES = 2;
const COMMENTARY_PER_CATEGORY = 4;
const MIN_COMMENTARY_SNIPPET = 40;
const RELATED_TOKENS = 2;
const STORY_CAP: Record<Period, number> = { day: 4, week: 5 };

export function storyCap(period: Period, interest: number): number {
  return STORY_CAP[period] + (interest >= 2 ? 1 : 0);
}

function leadOrder(lang: string) {
  return (x: Article, y: Article) =>
    Number(y.language === lang) - Number(x.language === lang) ||
    y.sourcePriority - x.sourcePriority ||
    Date.parse(y.sortAt) - Date.parse(x.sortAt);
}

const newestFirst = (x: Article, y: Article) => Date.parse(y.sortAt) - Date.parse(x.sortAt);

function toCluster(key: string, category: string, group: Article[], opts: PoolOptions, match: (text: string) => string[]): Cluster {
  const articles = [...group].sort(leadOrder(opts.lang));
  const lead = articles[0];
  const sources = new Set(articles.map((a) => a.sourceName)).size;
  const followed = [...new Set(articles.flatMap((a) => match(`${a.title} ${a.snippet}`)))];
  const newest = Math.max(...articles.map((a) => Date.parse(a.sortAt)));
  const ageHours = Math.max(0, (opts.now.getTime() - newest) / 3_600_000);
  const weight =
    1 +
    (Math.max(...articles.map((a) => a.sourcePriority)) - 3) * 0.25 +
    Math.min(sources - 1, 3) * 0.35 +
    (followed.length ? 0.8 : 0) +
    ((opts.interest[category] ?? 1) >= 2 ? 0.4 : 0);
  return { key, category, lead, articles, sources, followed, score: Math.max(0.05, weight) * 0.5 ** (ageHours / HALF_LIFE_HOURS) };
}

function sameEvent(a: Article[], b: Article[], tokens: Map<string, Set<string>>): boolean {
  const keys = new Set(a.map((x) => x.storyKey));
  if (b.some((y) => keys.has(y.storyKey))) return true;
  return a.some((x) => b.some((y) => titlesSimilar(tokens.get(x.id)!, tokens.get(y.id)!)));
}

function bestCategory(articles: Article[]): string {
  const stats = new Map<string, { sources: Set<string>; priority: number }>();
  for (const a of articles) {
    const s = stats.get(a.category) ?? { sources: new Set<string>(), priority: 0 };
    s.sources.add(a.sourceName);
    s.priority = Math.max(s.priority, a.sourcePriority);
    stats.set(a.category, s);
  }
  return [...stats.entries()].sort(([, x], [, y]) => y.sources.size - x.sources.size || y.priority - x.priority)[0][0];
}

export function groupEvents(news: Article[]): { category: string; articles: Article[] }[] {
  const byKey = new Map<string, Article[]>();
  for (const a of news) {
    const key = `${a.category}:${a.storyKey}`;
    byKey.set(key, [...(byKey.get(key) ?? []), a]);
  }
  const groups = [...byKey.values()];
  const tokens = new Map(news.map((a) => [a.id, titleTokens(a.title)]));
  const parent = groups.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      if (groups[i][0].category !== groups[j][0].category && root(i) !== root(j) && sameEvent(groups[i], groups[j], tokens)) parent[root(j)] = root(i);
    }
  }
  const merged = new Map<number, Article[]>();
  groups.forEach((g, i) => merged.set(root(i), [...(merged.get(root(i)) ?? []), ...g]));
  return [...merged.values()].map((articles) => ({ category: bestCategory(articles), articles }));
}

function pickCandidates(clusters: Cluster[], slots: number): Cluster[] {
  const open = clusters.filter((c) => !c.followed.length).length;
  const followedLimit = slots - Math.min(Math.ceil(slots / 2), open);
  let followed = 0;
  return clusters
    .filter((c) => !c.followed.length || followed++ < followedLimit)
    .slice(0, slots);
}

function relatedTo(clusters: Cluster[]): (a: Article) => boolean {
  const topics = clusters.map((c) => titleTokens(`${c.articles.map((a) => a.title).join(" ")} ${c.lead.snippet}`));
  return (a) => {
    const own = titleTokens(`${a.title} ${a.snippet}`);
    return topics.some((t) => [...own].filter((x) => t.has(x)).length >= RELATED_TOKENS);
  };
}

function pickCommentary(articles: Article[], related: (a: Article) => boolean): Article[] {
  return articles
    .filter((a) => a.snippet.trim().length >= MIN_COMMENTARY_SNIPPET)
    .map((a) => ({ a, related: related(a) }))
    .sort((x, y) => Number(y.related) - Number(x.related) || newestFirst(x.a, y.a))
    .slice(0, COMMENTARY_PER_CATEGORY)
    .map((x) => x.a);
}

export function selectPool(articles: Article[], opts: PoolOptions): CategoryPool[] {
  const start = opts.range.start.getTime();
  const end = opts.range.end.getTime() + 60_000;
  const inRange = articles.filter((a) => {
    const t = Date.parse(a.sortAt);
    return t >= start && t < end && (opts.interest[a.category] ?? 1) > 0 && !isNoise(a);
  });
  const match = followMatcher(opts.follows);
  const clusters = groupEvents(inRange.filter((a) => a.sourceRole === "news"))
    .map((g) => toCluster(`${g.category}:${g.articles.find((a) => a.category === g.category)!.storyKey}`, g.category, g.articles, opts, match))
    .sort((a, b) => b.score - a.score);
  const pools = opts.categories.map((c) => {
    const cap = storyCap("day", opts.interest[c.slug] ?? 1);
    return { category: c.slug, cap, clusters: pickCandidates(clusters.filter((k) => k.category === c.slug), cap + EXTRA_CANDIDATES) };
  });
  const related = relatedTo(pools.flatMap((p) => p.clusters));
  return pools
    .map((p) => ({
      ...p,
      commentary: opts.commentary[p.category]
        ? pickCommentary(inRange.filter((a) => a.sourceRole === "commentary" && a.category === p.category), related)
        : [],
    }))
    .filter((p) => p.clusters.length > 0);
}
