import { buildExtractiveBrief, selectBriefStories } from "@/lib/brief";
import { rankStories, watchMatches, articleText } from "@/lib/rank";
import { assembleToday, rankForToday } from "@/lib/today";
import { normalizeForSearch } from "@/lib/text";
import { DEMO_NOW, demoArticles, demoCategories, demoPrefs, demoWatchlist } from "./fixtures";

const now = new Date(DEMO_NOW);

export function demoToday() {
  const ranked = rankForToday(demoArticles, demoPrefs, demoWatchlist, now);
  const brief = buildExtractiveBrief(selectBriefStories(ranked, now), demoCategories, now);
  brief.note = "Demo digest built from fictional sample stories with the same extractive method the private app uses without AI.";
  const sinceCount = new Set(demoArticles.filter((a) => Date.parse(a.fetchedAt) > Date.parse(demoPrefs.visitBaselineAt!)).map((a) => a.storyKey)).size;
  return assembleToday({ ranked, prefs: demoPrefs, watchlist: demoWatchlist, categories: demoCategories, brief, now, lastRefresh: DEMO_NOW, sinceCount });
}

export function demoFeed(opts: { category?: string; sourceId?: string; sort: "date" | "relevance" }) {
  const list = demoArticles.filter((a) => (!opts.category || a.category === opts.category) && (!opts.sourceId || a.sourceId === opts.sourceId));
  const ranked = rankStories(list, { now, categoryInterest: {}, priorityTopics: demoPrefs.priorityTopics, watchlist: demoWatchlist });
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
    return {
      item,
      articles,
      total: new Set(articles.map((a) => a.storyKey)).size,
      discovery: item.discoverySourceId ? { lastSuccessAt: DEMO_NOW, lastError: null, category: "career" } : null,
    };
  });
}
