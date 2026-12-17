import { beforeEach, describe, expect, it, vi } from "vitest";

const completion = vi.hoisted(() => vi.fn());

vi.mock("@/lib/ai/provider", () => ({ structuredCompletion: completion }));

import { assembleOverview, runBatches, type BatchSection } from "@/lib/edition/ai";

const section = (slug: string, refs: string[]): BatchSection => ({ category: { slug, name: slug }, block: `## ${slug}\n${"x".repeat(100)}`, refs });

const story = (importance: number, refs: string[]) => ({ headline: "Sejm przyjął budżet", summary: "Posłowie przyjęli ustawę.", importance, refs, takes: [] });

const reply = (overview: string, sections: { category: string; stories: ReturnType<typeof story>[] }[]) => ({ ok: true, model: "m", data: { overview, sections } });

describe("assembleOverview", () => {
  it("keeps the three most important lines in edition order", () => {
    const tops = [
      { text: "A.", weight: 1 },
      { text: "B.", weight: 3 },
      { text: "C.", weight: 2 },
      { text: "D.", weight: 3 },
    ];
    expect(assembleOverview(tops)).toBe("B. C. D.");
    expect(assembleOverview([])).toBeNull();
  });
});

describe("runBatches overview", () => {
  beforeEach(() => completion.mockReset());

  it("builds the overview from every batch, not just the first, and skips lines without cited stories or in the wrong language", async () => {
    completion
      .mockResolvedValueOnce(reply("Sejm przyjął budżet na rok 2027.", [{ category: "poland", stories: [story(2, ["N1"])] }, { category: "world", stories: [story(1, ["N2"])] }]))
      .mockResolvedValueOnce(reply("Legia wygrała z Lechem w derbach.", [{ category: "sports", stories: [story(3, ["N3"])] }, { category: "tech", stories: [story(1, ["N4"])] }]))
      .mockResolvedValueOnce(reply("Nowy smartfon trafił do sprzedaży.", [{ category: "science", stories: [story(3, ["N99"])] }, { category: "culture", stories: [] }]))
      .mockResolvedValueOnce(reply("The central bank kept rates on hold.", [{ category: "economy", stories: [story(3, ["N7"])] }]));
    const outcome = await runBatches("owner", {
      system: "s",
      intro: "i",
      lang: "pl",
      sections: [
        section("poland", ["N1"]),
        section("world", ["N2"]),
        section("sports", ["N3"]),
        section("tech", ["N4"]),
        section("science", ["N5"]),
        section("culture", ["N6"]),
        section("economy", ["N7"]),
      ],
    });
    expect(completion).toHaveBeenCalledTimes(4);
    expect(outcome.overview).toBe("Sejm przyjął budżet na rok 2027. Legia wygrała z Lechem w derbach.");
  });
});
