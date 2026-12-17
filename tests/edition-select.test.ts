import { describe, expect, it } from "vitest";
import type { Article, WatchItem } from "@/lib/types";
import { groupEvents, selectPool, storyCap, type PoolOptions } from "@/lib/edition/select";

const now = new Date("2026-12-18T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
const categories = [
  { slug: "poland", name: "Poland" },
  { slug: "sports", name: "Sports" },
];

let n = 0;
function article(p: Partial<Article> & Pick<Article, "title" | "category">): Article {
  n++;
  return {
    id: `a${n}`, snippet: "", url: `https://news.example/${n}`, sourceId: `s${n}`, sourceName: `Source ${n}`, sourcePriority: 3,
    sourceRole: "news", perspective: null, language: "en", sortAt: hoursAgo(2), storyKey: `k${n}`, ...p,
  };
}

const follow = (name: string, terms: string[]): WatchItem => ({ id: name, name, terms, exclusions: [], discoverySourceId: null });

const opts = (p: Partial<PoolOptions> = {}): PoolOptions => ({
  now, range: { start: new Date(now.getTime() - 86_400_000), end: now }, categories, interest: {}, commentary: {}, follows: [], lang: "en", ...p,
});

const opinion = (title: string, snippet: string, hours: number) =>
  article({ title, snippet, category: "poland", sourceRole: "commentary", perspective: "left", sortAt: hoursAgo(hours) });

describe("follows do not crowd out the field", () => {
  const slots = storyCap("day", 1) + 2;
  const teams = Array.from({ length: slots }, (_, i) => article({ title: `Legia news item ${i}`, category: "sports", sourcePriority: 5 }));
  const league = Array.from({ length: slots }, (_, i) => article({ title: `League round report ${i}`, category: "sports", sortAt: hoursAgo(6) }));

  it("reserves at least half of the candidate slots for clusters that match no follow", () => {
    const [sports] = selectPool([...teams, ...league], opts({ follows: [follow("Legia", ["Legia"])] }));
    expect(sports.clusters).toHaveLength(slots);
    expect(sports.clusters.filter((c) => c.followed.length)).toHaveLength(slots - Math.ceil(slots / 2));
    expect(sports.clusters.filter((c) => !c.followed.length)).toHaveLength(Math.ceil(slots / 2));
    expect(sports.clusters[0].followed).toEqual(["Legia"]);
  });

  it("fills the slots with follows when there is nothing else", () => {
    const [sports] = selectPool([...teams, league[0]], opts({ follows: [follow("Legia", ["Legia"])] }));
    expect(sports.clusters).toHaveLength(slots);
    expect(sports.clusters.filter((c) => !c.followed.length)).toHaveLength(1);
  });
});

describe("commentary choice", () => {
  const budget = article({ title: "Sejm passes the 2027 budget after a late vote", category: "poland", snippet: "Deputies approved the budget." });

  it("prefers takes on the selected stories, then the most recent, and drops takes without a usable snippet", () => {
    const onBudget = opinion("The 2027 budget fails young families", "The author argues that the spending plan ignores rent and childcare costs.", 10);
    const fresh = opinion("Why winter tyres should be mandatory", "The author argues that a legal duty would cut the number of crashes on icy roads.", 1);
    const older = opinion("A museum worth the detour", "The author praises a small regional museum and its new exhibition of folk art.", 5);
    const bare = opinion("The 2027 budget is a gamble", "", 1);
    const short = opinion("Sejm budget vote was a farce", "Too short to summarise.", 1);
    const [pool] = selectPool([budget, onBudget, fresh, older, bare, short], opts({ commentary: { poland: true } }));
    expect(pool.commentary.map((a) => a.id)).toEqual([onBudget.id, fresh.id, older.id]);
  });
});

describe("the same event in two categories", () => {
  it("keeps one cluster, in the category with more sources, with every source's coverage", () => {
    const key = "legia-lech";
    const news = article({ title: "Legia beat Lech in Warsaw", category: "poland", storyKey: key });
    const sport1 = article({ title: "Legia beat Lech 2-1", category: "sports", storyKey: key, sourceName: "Sport Desk" });
    const sport2 = article({ title: "Legia 2-1 Lech: late winner", category: "sports", storyKey: key, sourceName: "Goal Wire" });
    const other = article({ title: "Government announces rail tender", category: "poland" });
    const pools = selectPool([news, sport1, sport2, other], opts());
    const poland = pools.find((p) => p.category === "poland")!;
    const sports = pools.find((p) => p.category === "sports")!;
    expect(poland.clusters.map((c) => c.lead.id)).toEqual([other.id]);
    expect(sports.clusters).toHaveLength(1);
    expect(sports.clusters[0].articles.map((a) => a.id).sort()).toEqual([news.id, sport1.id, sport2.id].sort());
    expect(sports.clusters[0].sources).toBe(3);
  });

  it("matches clusters with different story keys by similar titles and breaks ties by source priority", () => {
    const a = article({ title: "Legia Warszawa beat Lech Poznań in the derby", category: "poland", sourcePriority: 4 });
    const b = article({ title: "Legia Warszawa beat Lech Poznań in derby", category: "sports", sourcePriority: 3 });
    const groups = groupEvents([a, b]);
    expect(groups).toHaveLength(1);
    expect(groups[0].category).toBe("poland");
  });

  it("leaves different events alone", () => {
    const a = article({ title: "Legia Warszawa beat Lech Poznań", category: "poland" });
    const b = article({ title: "Legia Warszawa sign a new goalkeeper", category: "sports" });
    expect(groupEvents([a, b]).map((g) => g.category).sort()).toEqual(["poland", "sports"]);
  });
});
