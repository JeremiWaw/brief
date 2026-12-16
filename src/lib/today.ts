import type { Article, Preferences, RankedStory, Recap, RecapPeriod, WatchItem } from "./types";
import { pickDiverse, rankStories } from "./rank";
import { RECAP_HALF_LIFE } from "./recap";

export const TOP_STORIES = 7;

export type WatchUpdate = { item: WatchItem; count: number; latest: RankedStory };

export type TodayData = {
  now: string;
  lastRefresh: string | null;
  since: string | null;
  sinceCount: number;
  recap: Recap;
  top: RankedStory[];
  /** Watches with stories new since the last visit (or the last 24 h on a first visit); empty ones are omitted. */
  watch: WatchUpdate[];
  totalStories: number;
};

export function rankForPeriod(
  articles: Article[], prefs: Preferences, watchlist: WatchItem[], now: Date, sourceAffinity: Record<string, number> = {}, period: RecapPeriod = "day",
): RankedStory[] {
  return rankStories(articles, {
    now, categoryInterest: prefs.categoryInterest, watchlist, sourceAffinity, halfLifeHours: RECAP_HALF_LIFE[period], preferLanguage: prefs.language,
  });
}

export function assembleToday(args: {
  ranked: RankedStory[];
  prefs: Preferences;
  watchlist: WatchItem[];
  recap: Recap;
  now: Date;
  lastRefresh: string | null;
  sinceCount: number;
}): TodayData {
  const { ranked, prefs, watchlist, now } = args;
  const since = prefs.visitBaselineAt;
  const top = pickDiverse(ranked, TOP_STORIES, 2);
  // Prefer a lead with an image among the top three for a stronger editorial hierarchy.
  const leadIdx = top.slice(0, 3).findIndex((s) => s.imageUrl);
  if (leadIdx > 0) top.unshift(...top.splice(leadIdx, 1));

  const cutoff = since ? Date.parse(since) : now.getTime() - 24 * 3_600_000;
  const watch = watchlist
    .map((item) => {
      const fresh = ranked.filter((s) => s.matchedWatch.includes(item.name) && Date.parse(s.fetchedAt) > cutoff);
      const latest = [...fresh].sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt))[0];
      return { item, count: fresh.length, latest };
    })
    .filter((w): w is WatchUpdate => w.count > 0);

  return {
    now: now.toISOString(),
    lastRefresh: args.lastRefresh,
    since,
    sinceCount: args.sinceCount,
    recap: args.recap,
    top,
    watch,
    totalStories: ranked.length,
  };
}
