import { describe, expect, it } from "vitest";
import { rankStories, pickDiverse, watchMatches } from "@/lib/rank";
import { buildExtractiveBrief, selectBriefStories } from "@/lib/brief";
import { demoArticles, demoCategories, DEMO_NOW } from "@/demo/fixtures";
import type { Article } from "@/lib/types";

const now = new Date(DEMO_NOW);
const opts = { now, categoryInterest: {}, priorityTopics: [], watchlist: [] };

describe("ranking", () => {
  it("collapses near-duplicate coverage into one story with related links", () => {
    const ranked = rankStories(demoArticles, opts);
    const storm = ranked.filter((s) => s.storyKey === "storm");
    expect(storm).toHaveLength(1);
    expect(storm[0].related).toHaveLength(1);
  });
  it("hidden categories are excluded", () => {
    const ranked = rankStories(demoArticles, { ...opts, categoryInterest: { poland: 0 } });
    expect(ranked.some((s) => s.category === "poland")).toBe(false);
  });
  it("priority topics boost matching stories", () => {
    const a = rankStories(demoArticles, opts).findIndex((s) => s.id === "a14");
    const b = rankStories(demoArticles, { ...opts, priorityTopics: ["Mostek"] }).findIndex((s) => s.id === "a14");
    expect(b).toBeLessThan(a);
  });
  it("source affinity from feedback adjusts ranking within bounds", () => {
    const base = rankStories(demoArticles, opts).findIndex((s) => s.id === "a14");
    const liked = rankStories(demoArticles, { ...opts, sourceAffinity: { "s-seed": 1 } }).findIndex((s) => s.id === "a14");
    const disliked = rankStories(demoArticles, { ...opts, sourceAffinity: { "s-seed": -1 } }).findIndex((s) => s.id === "a14");
    expect(liked).toBeLessThan(base);
    expect(disliked).toBeGreaterThan(base);
    expect(disliked).toBeGreaterThanOrEqual(0);
  });
  it("pickDiverse caps stories per category", () => {
    const picked = pickDiverse(rankStories(demoArticles, opts), 10, 2);
    const counts = picked.reduce<Record<string, number>>((m, s) => ((m[s.category] = (m[s.category] ?? 0) + 1), m), {});
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(2);
  });
});

describe("watchlist matching", () => {
  it("matches whole words only, diacritic-insensitive, with exclusions", () => {
    expect(watchMatches({ terms: ["AI"], exclusions: [] }, "said the minister")).toBe(false);
    expect(watchMatches({ terms: ["AI"], exclusions: [] }, "new ai model")).toBe(true);
    expect(watchMatches({ terms: ["Łódź"], exclusions: [] }, "news from lodz today")).toBe(true);
    expect(watchMatches({ terms: ["apple"], exclusions: ["pie"] }, "apple pie recipe")).toBe(false);
  });
});

describe("extractive daily brief", () => {
  it("only cites real input articles and never invents text", () => {
    const ranked = rankStories(demoArticles, opts);
    const stories = selectBriefStories(ranked, now);
    const brief = buildExtractiveBrief(stories, demoCategories, now);
    expect(brief.mode).toBe("extractive");
    const ids = new Set(demoArticles.map((a) => a.id));
    for (const sec of brief.sections) for (const it of sec.items) {
      expect(it.articleIds.every((id) => ids.has(id))).toBe(true);
      const lead = demoArticles.find((a) => a.id === it.articleIds[0])!;
      expect(it.heading).toBe(lead.title);
      if (it.text) expect(lead.snippet.startsWith(it.text.replace(/…$/, ""))).toBe(true);
    }
  });
  it("does not pad when there is little news", () => {
    const one: Article[] = [demoArticles[0]];
    const brief = buildExtractiveBrief(selectBriefStories(rankStories(one, opts), now), demoCategories, now);
    expect(brief.sections.flatMap((s) => s.items)).toHaveLength(1);
    expect(brief.note).toMatch(/short/);
  });
  it("handles an empty store", () => {
    const brief = buildExtractiveBrief([], demoCategories, now);
    expect(brief.sections).toHaveLength(0);
    expect(brief.intro).toMatch(/No recent stories/);
  });
});
