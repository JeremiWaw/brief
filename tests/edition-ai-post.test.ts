import { describe, expect, it } from "vitest";
import type { Article, Story } from "@/lib/types";
import { inLanguage, planBatches, prioritise, readBatch, writtenIn, type BatchSection, type RawStory } from "@/lib/edition/ai";
import { pickTakes } from "@/lib/edition/daily-ai";

const section = (slug: string, refs: string[], size = 100): BatchSection => ({ category: { slug, name: slug }, block: "x".repeat(size), refs });

const raw = (p: Partial<RawStory> = {}): RawStory => ({
  headline: "Sejm przyjął ustawę o budżecie",
  summary: "Posłowie przyjęli ustawę, która trafi teraz do Senatu.",
  importance: 2,
  refs: ["N1"],
  takes: [],
  ...p,
});

const story = (id: string, importance: Story["importance"], followed: string[] = []): Story => ({
  id, headline: id, summary: "", importance, followed, links: [{ title: id, url: `https://x/${id}`, source: "S" }], takes: [],
});

let n = 0;
const commentary = (perspective: string): Article => {
  n++;
  return {
    id: `c${n}`, title: `Opinion ${n}`, snippet: "Argument.", url: `https://op.example/${n}`, sourceId: `s${n}`, sourceName: `Outlet ${n}`,
    sourcePriority: 3, sourceRole: "commentary", perspective, category: "poland", language: "pl", sortAt: "2026-12-18T10:00:00Z", storyKey: `k${n}`,
  };
};

describe("language check", () => {
  it("tells Polish from English output, even with Polish names", () => {
    expect(writtenIn("Lech Poznań zremisował z Wisłą Płock w ostatnim meczu roku", "pl")).toBe(true);
    expect(writtenIn("Lech Poznań draws with Wisła Płock in the last match of the year", "pl")).toBe(false);
    expect(writtenIn("Lech Poznań draws with Wisła Płock in the last match of the year", "en")).toBe(true);
  });

  it("rejects a batch when most stories are in the wrong language", () => {
    const english = raw({ headline: "Congress overrides the veto", summary: "The bill became law after a vote in the House and the Senate." });
    expect(inLanguage([raw(), raw(), english], "pl")).toBe(true);
    expect(inLanguage([english, english, raw()], "pl")).toBe(false);
  });
});

describe("readBatch", () => {
  const batch = [section("world", ["N1", "N2", "C1"]), section("sports", ["N3"])];

  it("keeps only refs shown in the batch and normalises them", () => {
    const read = readBatch(batch, [{ category: "world", stories: [raw({ refs: ["n1", "N9", "N2"], takes: [{ text: "t", refs: ["C1", "C7"] }] })] }, { category: "sports", stories: [raw({ refs: ["N3"] })] }], "pl");
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.stories.get("world")?.[0].refs).toEqual(["N1", "N2"]);
    expect(read.stories.get("world")?.[0].takes[0].refs).toEqual(["C1"]);
    expect(read.missing).toEqual([]);
  });

  it("reports categories the model left out or left empty, and ignores unknown ones", () => {
    const read = readBatch(batch, [{ category: "world", stories: [] }, { category: "music", stories: [raw()] }], "pl");
    expect(read.ok && read.missing).toEqual(["world", "sports"]);
    const truncated = readBatch(batch, [{ category: "world", stories: [raw()] }], "pl");
    expect(truncated.ok && truncated.missing).toEqual(["sports"]);
  });

  it("fails the batch when the answer is in the wrong language", () => {
    const english = raw({ headline: "The veto was overridden", summary: "The bill became law after a vote in the House and the Senate." });
    const read = readBatch(batch, [{ category: "world", stories: [english] }, { category: "sports", stories: [english] }], "pl");
    expect(read.ok).toBe(false);
  });
});

describe("planBatches", () => {
  it("puts at most two categories in a batch and respects the size limit", () => {
    const sizes = planBatches([section("a", [], 1000), section("b", [], 1000), section("c", [], 1000), section("d", [], 5000), section("e", [], 1000)]).map((b) =>
      b.map((s) => s.category.slug),
    );
    expect(sizes).toEqual([["a", "b"], ["c"], ["d"], ["e"]]);
  });
});

describe("prioritise", () => {
  it("orders by importance, then followed stories, then model order", () => {
    const out = prioritise([story("a", 2), story("b", 1, ["Lech"]), story("c", 2, ["Lech"]), story("d", 3)]);
    expect(out.map((s) => s.id)).toEqual(["d", "c", "a", "b"]);
  });
});

describe("pickTakes", () => {
  it("keeps one take per perspective, uses each commentary item once and drops unknown refs", () => {
    const left1 = commentary("left");
    const left2 = commentary("left");
    const right = commentary("right");
    const map = new Map([["C1", left1], ["C2", left2], ["C3", right]]);
    const used = new Set<string>();
    const first = pickTakes(
      [{ text: "A", refs: ["C1"] }, { text: "B", refs: ["C2"] }, { text: "C", refs: ["C9"] }, { text: "D", refs: ["C3"] }],
      map,
      used,
    );
    expect(first.map((t) => [t.perspective, t.text])).toEqual([["left", "A"], ["right", "D"]]);
    const second = pickTakes([{ text: "E", refs: ["C1"] }, { text: "F", refs: ["C2"] }], map, used);
    expect(second.map((t) => t.text)).toEqual(["F"]);
  });
});
