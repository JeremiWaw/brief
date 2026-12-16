import { buildExtractiveRecap, defaultRange, selectRecapStories, weekRange, type WeekChoice } from "@/lib/recap";
import { rankStories, watchMatches, articleText } from "@/lib/rank";
import { assembleToday, rankForPeriod } from "@/lib/today";
import { normalizeForSearch } from "@/lib/text";
import { detectSubtopic } from "@/lib/topics";
import type { RecapPeriod } from "@/lib/types";
import { DEMO_NOW, demoArticles, demoCategories, demoPrefs, demoWatchlist } from "./fixtures";

const now = new Date(DEMO_NOW);

/** Same extractive recap the private app shows without AI, over the fictional fixtures. */
export function demoRecap(period: RecapPeriod, week: WeekChoice = "current") {
  const range = period === "week" ? weekRange(now, week) : defaultRange("day", now);
  const ranked = rankForPeriod(demoArticles, demoPrefs, demoWatchlist, range.end, {}, period);
  const recap = buildExtractiveRecap({ groups: selectRecapStories(ranked, demoCategories, now, period, undefined, range), period, lang: "en", now, range });
  recap.notes = [...recap.notes, "demo"];
  return recap;
}

export function demoToday() {
  const ranked = rankForPeriod(demoArticles, demoPrefs, demoWatchlist, now);
  const sinceCount = new Set(demoArticles.filter((a) => Date.parse(a.fetchedAt) > Date.parse(demoPrefs.visitBaselineAt!)).map((a) => a.storyKey)).size;
  return assembleToday({ ranked, prefs: demoPrefs, watchlist: demoWatchlist, recap: demoRecap("day"), now, lastRefresh: DEMO_NOW, sinceCount });
}

export function demoFeed(opts: { category?: string; sourceId?: string; topic?: string; sort: "date" | "relevance" }) {
  const list = demoArticles.filter(
    (a) => (!opts.category || a.category === opts.category) && (!opts.sourceId || a.sourceId === opts.sourceId) && (!opts.topic || detectSubtopic(a) === opts.topic),
  );
  const ranked = rankStories(list, { now, categoryInterest: {}, watchlist: demoWatchlist, preferLanguage: "en" });
  return opts.sort === "date" ? ranked.sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt)) : ranked;
}

export function demoArticle(id: string) {
  const article = demoArticles.find((a) => a.id === id);
  if (!article) return null;
  return {
    article,
    sameStory: demoArticles.filter((a) => a.storyKey === article.storyKey && a.id !== id),
    moreFromSource: demoArticles.filter((a) => a.sourceId === article.sourceId && a.id !== id).slice(0, 5),
  };
}

export function demoSearch(q: string, category?: string, sourceId?: string) {
  const tokens = normalizeForSearch(q).split(" ").filter((t) => t.length >= 2);
  if (!tokens.length) return null;
  return demoArticles
    .filter((a) => (!category || a.category === category) && (!sourceId || a.sourceId === sourceId))
    .filter((a) => tokens.every((t) => normalizeForSearch(`${a.title} ${a.snippet}`).includes(t)))
    .sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt));
}

export function demoWatchEntries() {
  return demoWatchlist.map((item) => {
    const articles = demoArticles.filter((a) => watchMatches(item, articleText(a))).sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt));
    return { item, articles, total: new Set(articles.map((a) => a.storyKey)).size, discovery: null };
  });
}
