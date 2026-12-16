import crypto from "node:crypto";
import type { Category, DailyBrief, RankedStory } from "./types";
import { pickDiverse } from "./rank";
import { firstSentence, wordCount } from "./text";

export const BRIEF_MAX_ITEMS = 14;
export const BRIEF_MIN_ITEMS = 3;
const WORDS_PER_MINUTE = 230;

/** Chooses the evidence set: recent ranked stories, diverse across categories. */
export function selectBriefStories(ranked: RankedStory[], now: Date, windowHours = 24): RankedStory[] {
  let recent = ranked.filter((s) => now.getTime() - Date.parse(s.sortAt) <= windowHours * 3_600_000);
  if (recent.length < BRIEF_MIN_ITEMS) recent = ranked.filter((s) => now.getTime() - Date.parse(s.sortAt) <= 48 * 3_600_000);
  return pickDiverse(recent, BRIEF_MAX_ITEMS, 3);
}

export function briefInputHash(stories: RankedStory[], mode: string): string {
  const h = crypto.createHash("sha256");
  h.update(mode);
  for (const s of stories) h.update(`|${s.id}:${s.related.length}`);
  return h.digest("hex").slice(0, 32);
}

export function evidenceMap(stories: RankedStory[]): DailyBrief["evidence"] {
  const ev: DailyBrief["evidence"] = {};
  for (const s of stories) {
    ev[s.id] = { id: s.id, title: s.title, url: s.url, sourceName: s.sourceName, language: s.language };
    for (const r of s.related) ev[r.id] = { id: r.id, title: r.title, url: r.url, sourceName: r.sourceName, language: s.language };
  }
  return ev;
}

export function estimateReadingMinutes(brief: Pick<DailyBrief, "intro" | "sections">): number {
  const words = wordCount(brief.intro) + brief.sections.reduce((n, s) => n + s.items.reduce((m, i) => m + wordCount(i.heading) + wordCount(i.text), 0), 0);
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/**
 * Extractive digest: publisher headlines + first sentence of the publisher's own snippet.
 * Never generates new claims; no padding when evidence is thin.
 */
export function buildExtractiveBrief(stories: RankedStory[], categories: Category[], now: Date): DailyBrief {
  const order = new Map(categories.map((c, i) => [c.slug, i]));
  const names = new Map(categories.map((c) => [c.slug, c.name]));
  const byCat = new Map<string, RankedStory[]>();
  for (const s of stories) {
    const arr = byCat.get(s.category) ?? [];
    arr.push(s);
    byCat.set(s.category, arr);
  }
  const sections = [...byCat.entries()]
    .sort(([a], [b]) => (order.get(a) ?? 99) - (order.get(b) ?? 99))
    .map(([slug, items]) => ({
      category: slug,
      categoryName: names.get(slug) ?? slug,
      items: items.map((s) => ({
        heading: s.title,
        text: s.snippet ? firstSentence(s.snippet) : "",
        articleIds: [s.id, ...s.related.map((r) => r.id)],
      })),
    }));
  const sourceCount = new Set(stories.flatMap((s) => [s.sourceName, ...s.related.map((r) => r.sourceName)])).size;
  const intro =
    stories.length === 0
      ? "No recent stories yet. Refresh to fetch the latest from your sources."
      : `${stories.length} ${stories.length === 1 ? "story" : "stories"} from ${sourceCount} ${sourceCount === 1 ? "source" : "sources"}, ranked by recency, source priority and your interests.`;
  const brief: DailyBrief = {
    mode: "extractive",
    model: null,
    generatedAt: now.toISOString(),
    readingMinutes: 0,
    intro,
    sections,
    evidence: evidenceMap(stories),
    note:
      stories.length > 0 && stories.length < BRIEF_MIN_ITEMS
        ? "Only a few recent stories are available, so this digest is short."
        : undefined,
  };
  brief.readingMinutes = estimateReadingMinutes(brief);
  return brief;
}
