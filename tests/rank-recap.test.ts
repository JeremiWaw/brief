import { describe, expect, it } from "vitest";
import { rankStories, pickDiverse, watchMatches } from "@/lib/rank";
import { buildExtractiveRecap, coverageGaps, eventText, recapTranslationIds, selectRecapStories, weekRange, RECAP_LINES } from "@/lib/recap";
import { classifyLine, detectSubtopic } from "@/lib/topics";
import { assembleToday, rankForPeriod } from "@/lib/today";
import { demoArticles, demoCategories, demoPrefs, DEMO_NOW } from "@/demo/fixtures";
import type { Article, WatchItem } from "@/lib/types";

const now = new Date(DEMO_NOW);
const opts = { now, categoryInterest: {}, watchlist: [] as WatchItem[] };
const watch = (name: string, terms: string[], boost = false): WatchItem => ({ id: name, name, kind: "topic", terms, exclusions: [], discoverySourceId: null, boost });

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
  it("boosted watches raise matching stories more than plain watches", () => {
    const base = rankStories(demoArticles, opts).findIndex((s) => s.id === "a14");
    const plain = rankStories(demoArticles, { ...opts, watchlist: [watch("Mostek", ["Mostek"])] }).findIndex((s) => s.id === "a14");
    const boosted = rankStories(demoArticles, { ...opts, watchlist: [watch("Mostek", ["Mostek"], true)] }).findIndex((s) => s.id === "a14");
    expect(plain).toBeLessThan(base);
    expect(boosted).toBeLessThan(plain);
  });
  it("prefers coverage in the reader's language as the cluster lead", () => {
    const pl: Article = { ...demoArticles[1], id: "pl1", sourceId: "s-wisla", sourceName: "Kurier Wiślany", language: "pl", title: "Sieć ostrzegania przed sztormami" };
    const list = [...demoArticles, pl];
    expect(rankStories(list, { ...opts, preferLanguage: "pl" }).find((s) => s.storyKey === "storm")!.id).toBe("pl1");
    expect(rankStories(list, { ...opts, preferLanguage: "en" }).find((s) => s.storyKey === "storm")!.language).toBe("en");
  });
  it("source affinity from feedback adjusts ranking within bounds", () => {
    const base = rankStories(demoArticles, opts).findIndex((s) => s.id === "a14");
    const liked = rankStories(demoArticles, { ...opts, sourceAffinity: { "s-seed": 1 } }).findIndex((s) => s.id === "a14");
    const disliked = rankStories(demoArticles, { ...opts, sourceAffinity: { "s-seed": -1 } }).findIndex((s) => s.id === "a14");
    expect(liked).toBeLessThan(base);
    expect(disliked).toBeGreaterThan(base);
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

describe("Today", () => {
  it("has no per-category sections and lists each watch once with its new-story count", () => {
    const ranked = rankForPeriod(demoArticles, demoPrefs, [watch("Aurelia", ["Aurelia"]), watch("Nothing", ["zzzz"])], now);
    const recap = buildExtractiveRecap({ groups: selectRecapStories(ranked, demoCategories, now, "day"), period: "day", lang: "en", now });
    const data = assembleToday({ ranked, prefs: demoPrefs, watchlist: [watch("Aurelia", ["Aurelia"]), watch("Nothing", ["zzzz"])], recap, now, lastRefresh: null, sinceCount: 0 });
    expect(Object.keys(data)).not.toContain("byCategory");
    expect(data.watch.map((w) => w.item.name)).toEqual(["Aurelia"]); // empty watches are hidden
    expect(data.watch[0].count).toBe(1); // the two Aurelia articles are one clustered story
    expect(data.top.length).toBeLessThanOrEqual(7);
  });
});

describe("topics", () => {
  it("detects sport and music sub-topics from text or the source", () => {
    expect(detectSubtopic({ category: "sports", title: "UFC 320: main card results", snippet: "" })).toBe("mma");
    expect(detectSubtopic({ category: "sports", title: "Lewandowski strzela w Lidze Mistrzów", snippet: "" })).toBe("football");
    expect(detectSubtopic({ category: "sports", title: "Game recap", snippet: "", subtopic: "nhl" })).toBe("nhl");
    expect(detectSubtopic({ category: "world", title: "UFC", snippet: "" })).toBeNull();
  });
  it("types recap lines by keyword rules in Polish and English", () => {
    expect(classifyLine({ category: "sports", title: "Hawks beat Northgate 104–98", snippet: "" })).toBe("result");
    expect(classifyLine({ category: "sports", title: "Legia pokonała Lecha 2:1", snippet: "" })).toBe("result");
    expect(classifyLine({ category: "sports", title: "Riverside sign Vale on loan", snippet: "" })).toBe("transfer");
    expect(classifyLine({ category: "music", title: "Mira Sol – 'Glasshouse' music video", snippet: "" })).toBe("video");
    expect(classifyLine({ category: "music", title: "Nowa płyta zespołu", snippet: "" })).toBe("release");
    expect(classifyLine({ category: "business", title: "Mostek raises seed round", snippet: "" })).toBe("deal");
    expect(classifyLine({ category: "world", title: "Anything", snippet: "" })).toBe("news");
  });
});

describe("extractive recap", () => {
  const ranked = rankStories(demoArticles, opts);
  it("states events in the publisher's own words, cites real articles, caps lines per category", () => {
    const recap = buildExtractiveRecap({ groups: selectRecapStories(ranked, demoCategories, now, "day"), period: "day", lang: "en", now });
    expect(recap.mode).toBe("extractive");
    const ids = new Set(demoArticles.map((a) => a.id));
    for (const sec of recap.sections) {
      expect(sec.lines.length).toBeLessThanOrEqual(RECAP_LINES.day);
      for (const l of sec.lines) {
        expect(l.articleIds.every((id) => ids.has(id))).toBe(true);
        const a = demoArticles.find((x) => x.id === l.articleIds[0])!;
        expect(l.text === a.title || a.snippet.startsWith(l.text)).toBe(true); // never invented
        expect(l.text).toBe(eventText(a));
      }
    }
    const sports = recap.sections.find((s) => s.category === "sports")!;
    expect(sports.lines.find((l) => l.articleIds[0] === "a24")).toMatchObject({ type: "result", subtopic: "nba" });
  });
  it("follows category display order and skips empty categories", () => {
    const recap = buildExtractiveRecap({ groups: selectRecapStories(ranked, demoCategories, now, "day"), period: "day", lang: "en", now });
    const order = demoCategories.map((c) => c.slug);
    const idx = recap.sections.map((s) => order.indexOf(s.category));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    expect(recap.sections.every((s) => s.lines.length > 0)).toBe(true);
  });
  it("weekly recap is a Monday–Sunday edition with a lead story shown once", () => {
    const week = rankStories(demoArticles, { ...opts, halfLifeHours: 72 });
    const prev = weekRange(now, "previous"); // DEMO_NOW is a Monday morning: last week ends at Sunday midnight
    const recap = buildExtractiveRecap({ groups: selectRecapStories(week, demoCategories, now, "week", undefined, prev), period: "week", lang: "en", now, range: prev });
    expect(recap.lead?.text).toBeTruthy();
    const ids = recap.sections.flatMap((s) => s.lines).flatMap((l) => l.articleIds);
    expect(ids).toContain("a21"); // Sunday, 30 h before DEMO_NOW
    expect(ids).not.toContain("a5"); // Monday morning belongs to this week's edition
    expect(ids).not.toContain(recap.lead!.articleIds[0]);
  });
  it("week ranges start on Monday 00:00 Warsaw time, also across the DST change", () => {
    expect(weekRange(new Date("2026-12-16T10:00:00Z"), "current").start.toISOString()).toBe("2026-12-13T23:00:00.000Z");
    expect(weekRange(new Date("2026-12-16T10:00:00Z"), "previous")).toEqual({ start: new Date("2026-12-06T23:00:00.000Z"), end: new Date("2026-12-13T23:00:00.000Z") });
    expect(weekRange(new Date("2026-07-01T10:00:00Z"), "current").start.toISOString()).toBe("2026-06-28T22:00:00.000Z");
  });
  it("uses the opening sentence only when it says more than the headline", () => {
    expect(eventText({ title: "Hawks win", snippet: "A fictional late run sealed it; the Hawks now lead their conference by two games." })).toMatch(/^A fictional late run/);
    expect(eventText({ title: "Hawks win", snippet: "Read more here." })).toBe("Hawks win");
    expect(eventText({ title: "Grimes plans an album", snippet: "She says it’s “100% lo fi euphoria” as an apology for the tech horror." })).toBe("Grimes plans an album");
    expect(eventText({ title: "Shooting in Texas", snippet: "A man was charged with assault after a traffic stop in Texas and a long..." })).toBe("Shooting in Texas");
    expect(eventText({ title: "Hawks win again tonight at home", snippet: "Hawks win again tonight at home, the club said in a statement." })).toBe("Hawks win again tonight at home");
  });
  it("does not pad when there is little news", () => {
    const one: Article[] = [demoArticles[0]];
    const recap = buildExtractiveRecap({ groups: selectRecapStories(rankStories(one, opts), demoCategories, now, "day"), period: "day", lang: "en", now });
    expect(recap.sections.flatMap((s) => s.lines)).toHaveLength(1);
    expect(recap.notes).toContain("short");
  });
  it("handles an empty store", () => {
    const recap = buildExtractiveRecap({ groups: new Map(), period: "day", lang: "pl", now });
    expect(recap.sections).toHaveLength(0);
    expect(recap.lead).toBeNull();
  });
  it("asks to translate only foreign headlines quoted by extractive lines", () => {
    const recap = buildExtractiveRecap({ groups: selectRecapStories(ranked, demoCategories, now, "day"), period: "day", lang: "pl", now });
    const ids = recapTranslationIds(recap, ranked, "pl");
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => demoArticles.find((a) => a.id === id)!.language === "en")).toBe(true);
  });
});

describe("coverage gaps", () => {
  it("lists past days in the range with no fetched stories, not today", () => {
    const end = new Date("2026-12-16T10:00:00Z");
    const start = new Date(end.getTime() - 7 * 86_400_000);
    const gaps = coverageGaps(new Set(["2026-12-09", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"]), start, end);
    expect(gaps).toEqual(["2026-12-11"]);
  });
});
