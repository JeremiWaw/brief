import type { Article, Category, DailyBrief, Preferences, RankedStory, WatchItem } from "./types";
import { pickDiverse, rankStories } from "./rank";

export type TodayData = {
  now: string;
  lastRefresh: string | null;
  since: string | null;
  sinceStories: RankedStory[];
  sinceCount: number;
  brief: DailyBrief;
  top: RankedStory[];
  watch: { item: WatchItem; stories: RankedStory[]; total: number }[];
  byCategory: { category: Category; stories: RankedStory[] }[];
  totalStories: number;
};

export function rankForToday(articles: Article[], prefs: Preferences, watchlist: WatchItem[], now: Date, sourceAffinity: Record<string, number> = {}): RankedStory[] {
  return rankStories(articles, { now, categoryInterest: prefs.categoryInterest, priorityTopics: prefs.priorityTopics, watchlist, sourceAffinity });
}

export function assembleToday(args: {
  ranked: RankedStory[];
  prefs: Preferences;
  watchlist: WatchItem[];
  categories: Category[];
  brief: DailyBrief;
  now: Date;
  lastRefresh: string | null;
  sinceCount: number;
}): TodayData {
  const { ranked, prefs, watchlist, categories, now } = args;
  const since = prefs.visitBaselineAt;
  const top = pickDiverse(ranked, 7, 2);
  // Prefer a lead with an image among the top three for a stronger editorial hierarchy.
  const leadIdx = top.slice(0, 3).findIndex((s) => s.imageUrl);
  if (leadIdx > 0) top.unshift(...top.splice(leadIdx, 1));
  const shown = new Set(top.map((s) => s.id));

  const inBrief = new Set(Object.keys(args.brief.evidence));
  const sinceStories = since
    ? ranked
        .filter((s) => !shown.has(s.id) && !inBrief.has(s.id))
        .filter((s) => Date.parse(s.fetchedAt) > Date.parse(since) && Date.parse(s.sortAt) > Date.parse(since) - 12 * 3_600_000)
        .slice(0, 6)
    : [];

  const watch = watchlist.map((item) => {
    const matching = ranked.filter((s) => s.matchedWatch.includes(item.name)).sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt));
    return { item, stories: matching.slice(0, 4), total: matching.length };
  });

  const byCategory = categories
    .filter((c) => (prefs.categoryInterest[c.slug] ?? 1) > 0)
    .map((category) => ({
      category,
      stories: ranked.filter((s) => s.category === category.slug && !shown.has(s.id)).slice(0, 4),
    }))
    .filter((g) => g.stories.length > 0);

  return {
    now: now.toISOString(),
    lastRefresh: args.lastRefresh,
    since,
    sinceStories,
    sinceCount: args.sinceCount,
    brief: args.brief,
    top,
    watch,
    byCategory,
    totalStories: ranked.length,
  };
}
