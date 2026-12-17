import { describe, expect, it } from "vitest";
import type { Article, Edition, Story, WatchItem } from "@/lib/types";
import { followMatcher } from "@/lib/edition/follows";
import { rangeDays, weekDays, weekRange } from "@/lib/edition/range";
import { selectPool, storyCap, type PoolOptions } from "@/lib/edition/select";
import { clusterStory, extractiveDay, weekPool } from "@/lib/edition/extractive";
import { assembleEdition, standaloneSentence, storyId } from "@/lib/edition/story";

const now = new Date("2026-12-18T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
const categories = [
  { slug: "world", name: "World" },
  { slug: "sports", name: "Sports" },
  { slug: "music", name: "Music" },
];

let n = 0;
function article(p: Partial<Article> & Pick<Article, "title" | "category">): Article {
  n++;
  return {
    id: `a${n}`, snippet: "", url: `https://news.example/${n}`, sourceId: `s${n}`, sourceName: `Source ${n}`, sourcePriority: 3,
    sourceRole: "news", perspective: null, language: "en", sortAt: hoursAgo(2), storyKey: `k${n}`, ...p,
  };
}

const follow = (name: string, terms: string[], exclusions: string[] = []): WatchItem => ({ id: name, name, terms, exclusions, discoverySourceId: null });

const opts = (p: Partial<PoolOptions> = {}): PoolOptions => ({
  now, range: { start: new Date(now.getTime() - 86_400_000), end: now }, categories, interest: {}, commentary: {}, follows: [], lang: "pl", ...p,
});

describe("follows", () => {
  it("matches whole words, ignores diacritics and honours exclusions", () => {
    const match = followMatcher([follow("Legia", ["Legia"]), follow("Apple", ["apple"], ["pie"]), follow("AI", ["AI"])]);
    expect(match("Legia Warszawa wygrywa")).toEqual(["Legia"]);
    expect(match("Apple pie recipe")).toEqual([]);
    expect(match("Said the minister")).toEqual([]);
    expect(followMatcher([follow("Łódź", ["Łódź"])])("News from Lodz")).toEqual(["Łódź"]);
  });
});

describe("candidate selection", () => {
  const storm = [
    article({ title: "Storm hits the coast", category: "world", storyKey: "storm", sourceName: "Wire", language: "en" }),
    article({ title: "Sztorm uderza w wybrzeże", category: "world", storyKey: "storm", sourceName: "Kurier", language: "pl" }),
  ];
  const minor = article({ title: "Town council meets", category: "world", sortAt: hoursAgo(1) });
  const old = article({ title: "Old story", category: "world", sortAt: hoursAgo(30) });
  const take = article({
    title: "Why the storm response failed",
    category: "world",
    sourceRole: "commentary",
    perspective: "left",
    snippet: "The author argues that the coastal warnings came far too late for most towns.",
  });
  const match = article({ title: "Legia beat Lech 2-1", category: "sports" });

  it("clusters coverage, prefers the reader's language as lead, keeps the range and separates commentary", () => {
    const pools = selectPool([...storm, minor, old, take, match], opts());
    const world = pools.find((p) => p.category === "world")!;
    expect(world.clusters.map((c) => c.lead.title)).toEqual(["Sztorm uderza w wybrzeże", "Town council meets"]);
    expect(world.clusters[0].sources).toBe(2);
    expect(world.commentary).toEqual([]);
    expect(pools.map((p) => p.category)).toEqual(["world", "sports"]);
  });

  it("offers commentary only where it is enabled and hides categories with interest 0", () => {
    const pools = selectPool([...storm, take, match], opts({ commentary: { world: true }, interest: { sports: 0 } }));
    expect(pools.map((p) => p.category)).toEqual(["world"]);
    expect(pools[0].commentary.map((a) => a.id)).toEqual([take.id]);
    expect(pools[0].clusters.flatMap((c) => c.articles).some((a) => a.sourceRole === "commentary")).toBe(false);
  });

  it("marks and raises stories about follows", () => {
    const plain = selectPool([minor, storm[0]], opts());
    const followed = selectPool([minor, storm[0]], opts({ follows: [follow("Storms", ["storm"])] }));
    expect(plain[0].clusters[0].lead.id).toBe(minor.id);
    expect(followed[0].clusters[0].lead.id).toBe(storm[0].id);
    expect(followed[0].clusters[0].followed).toEqual(["Storms"]);
    expect(followed[0].clusters[1].followed).toEqual([]);
  });

  it("caps candidates by interest", () => {
    const many = Array.from({ length: 12 }, (_, i) => article({ title: `World story number ${i}`, category: "world" }));
    expect(selectPool(many, opts())[0].clusters).toHaveLength(storyCap("day", 1) + 2);
    expect(selectPool(many, opts({ interest: { world: 2 } }))[0].cap).toBe(storyCap("day", 2));
    expect(storyCap("day", 1)).toBeGreaterThanOrEqual(3);
    expect(storyCap("week", 2)).toBeLessThanOrEqual(6);
  });
});

describe("extractive edition", () => {
  it("uses the publisher's words, never pads, and gives stable ids", () => {
    const a = article({ title: "Hawks win", category: "sports", snippet: "The Hawks beat Northgate 104-98 on Thursday and now lead the conference by two games." });
    const b = article({ title: "Hawks win", category: "sports", storyKey: a.storyKey, sourceName: "Other" });
    const pools = selectPool([a, b], opts());
    const [section] = extractiveDay(pools);
    expect(section.stories).toHaveLength(1);
    const story = section.stories[0];
    expect(story.headline).toBe("Hawks win");
    expect(story.summary).toMatch(/^The Hawks beat Northgate/);
    expect(story.links.map((l) => l.url).sort()).toEqual([a.url, b.url].sort());
    expect(story.importance).toBe(2);
    expect(story.id).toBe(storyId([...story.links].reverse()));
    expect(clusterStory(pools[0].clusters[0]).id).toBe(story.id);
  });

  it("leaves out noise stored before the ingest filter caught it", () => {
    const live = article({ title: "Budget vote – as it happened", category: "world" });
    const real = article({ title: "Parliament passes the budget", category: "world" });
    expect(selectPool([live, real], opts())[0].clusters.map((c) => c.lead.title)).toEqual(["Parliament passes the budget"]);
  });

  it("links only to http(s) addresses", () => {
    const a = article({ title: "Hawks win", category: "sports", url: "javascript:alert(1)" });
    const b = article({ title: "Hawks win", category: "sports", storyKey: a.storyKey, url: "data:text/html,x" });
    const c = article({ title: "Hawks win", category: "sports", storyKey: a.storyKey, url: "http://news.example/ok" });
    const [section] = extractiveDay(selectPool([a, b, c], opts()));
    expect(section.stories[0].links.map((l) => l.url)).toEqual(["http://news.example/ok"]);
  });

  it("drops opening sentences that do not stand alone", () => {
    expect(standaloneSentence({ title: "Hawks win", snippet: "Read more here." })).toBe("");
    expect(standaloneSentence({ title: "Grimes plans an album", snippet: "She says it will be her most personal record yet, out in spring." })).toBe("");
    expect(standaloneSentence({ title: "Shooting in Texas", snippet: "A man was charged with assault after a traffic stop in Texas and a long..." })).toBe("");
    expect(standaloneSentence({ title: "Hawks win again tonight", snippet: "Hawks win again tonight at home, the club said in a statement." })).toBe("");
  });

  it("notes a short edition and computes reading time", () => {
    const pools = selectPool([article({ title: "Only story today", category: "world" })], opts());
    const e = assembleEdition({ period: "day", lang: "pl", mode: "extractive", model: null, now, range: opts().range, overview: null, sections: extractiveDay(pools), gaps: [], notes: [] });
    expect(e.notes).toEqual(["short"]);
    expect(e.readingMinutes).toBe(1);
    const empty = assembleEdition({ period: "day", lang: "pl", mode: "extractive", model: null, now, range: opts().range, overview: null, sections: [], gaps: [], notes: [] });
    expect(empty).toMatchObject({ sections: [], notes: [], readingMinutes: 0, pending: false });
  });
});

describe("week ranges", () => {
  it("start on Monday 00:00 Warsaw time, also across the DST change", () => {
    expect(weekRange(new Date("2026-12-16T10:00:00Z"), "current").start.toISOString()).toBe("2026-12-13T23:00:00.000Z");
    expect(weekRange(new Date("2026-12-16T10:00:00Z"), "previous")).toEqual({ start: new Date("2026-12-06T23:00:00.000Z"), end: new Date("2026-12-13T23:00:00.000Z") });
    expect(weekRange(new Date("2026-07-01T10:00:00Z"), "current").start.toISOString()).toBe("2026-06-28T22:00:00.000Z");
    expect(weekRange(new Date("2026-03-30T10:00:00Z"), "previous").end.toISOString()).toBe("2026-03-29T22:00:00.000Z");
  });

  it("handles the weeks around the October and March clock changes", () => {
    expect(weekRange(new Date("2026-10-25T23:30:00Z"), "current").start.toISOString()).toBe("2026-10-25T23:00:00.000Z");
    expect(weekRange(new Date("2026-10-25T23:30:00Z"), "previous")).toEqual({ start: new Date("2026-10-18T22:00:00.000Z"), end: new Date("2026-10-25T23:00:00.000Z") });
    expect(weekRange(new Date("2026-10-25T21:30:00Z"), "current").start.toISOString()).toBe("2026-10-18T22:00:00.000Z");
    expect(weekRange(new Date("2027-03-28T22:30:00Z"), "current").start.toISOString()).toBe("2027-03-28T22:00:00.000Z");
    expect(weekRange(new Date("2027-03-28T21:30:00Z"), "current").start.toISOString()).toBe("2027-03-21T23:00:00.000Z");
    const october = weekRange(new Date("2026-10-27T12:00:00Z"), "previous");
    expect(weekDays(october)).toEqual(["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25"]);
    const march = weekRange(new Date("2027-03-30T12:00:00Z"), "previous");
    expect(rangeDays(march)).toEqual(["2027-03-22", "2027-03-23", "2027-03-24", "2027-03-25", "2027-03-26", "2027-03-27", "2027-03-28"]);
  });

  it("lists complete days for gaps and every day with possible dailies", () => {
    const current = weekRange(new Date("2026-12-16T10:00:00Z"), "current");
    expect(rangeDays(current)).toEqual(["2026-12-14", "2026-12-15"]);
    expect(weekDays(current)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16"]);
    const previous = weekRange(new Date("2026-12-16T10:00:00Z"), "previous");
    expect(weekDays(previous)).toHaveLength(7);
    expect(rangeDays(previous)).toEqual(weekDays(previous));
  });
});

describe("weekly pool", () => {
  const story = (headline: string, urls: string[], importance: Story["importance"], followed: string[] = []): Story => ({
    id: headline, headline, summary: "", importance, followed, links: urls.map((url) => ({ title: headline, url, source: "S" })), takes: [],
  });
  const daily = (date: string, sections: Edition["sections"]) => ({
    date,
    edition: { ...assembleEdition({ period: "day", lang: "pl", mode: "extractive", model: null, now, range: opts().range, overview: null, sections, gaps: [], notes: [] }) },
  });

  it("dedupes stories that share links, orders by importance and follows, hides categories", () => {
    const pools = weekPool(
      [
        daily("2026-12-14", [{ category: "world", stories: [story("Talks open", ["u1"], 2), story("Minor", ["u9"], 1)] }, { category: "music", stories: [story("Album", ["m1"], 3)] }]),
        daily("2026-12-15", [{ category: "world", stories: [story("Talks end in deal", ["u1", "u2"], 3), story("Follow news", ["u5"], 1, ["Legia"])] }]),
      ],
      categories,
      { music: 0 },
    );
    expect(pools.map((p) => p.category)).toEqual(["world"]);
    expect(pools[0].stories.map((s) => s.headline)).toEqual(["Talks end in deal", "Follow news", "Minor"]);
    expect(pools[0].cap).toBe(storyCap("week", 1));
  });
});
