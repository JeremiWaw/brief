import crypto from "node:crypto";
import type { Article, Category, Recap, RecapLine, RecapPeriod, RankedStory } from "./types";
import { classifyLine, detectSubtopic } from "./topics";
import { warsawDay } from "./format";
import { wordCount } from "./text";

/** Lines per category: the daily recap is a 1–2 minute scan, the weekly one goes a little deeper. */
export const RECAP_LINES: Record<RecapPeriod, number> = { day: 3, week: 5 };
/** Candidates per category offered to the AI (it may merge several into one line). */
export const RECAP_CANDIDATES: Record<RecapPeriod, number> = { day: 4, week: 6 };
export const RECAP_WINDOW_HOURS: Record<RecapPeriod, number> = { day: 24, week: 7 * 24 };
/** The weekly recap ranks with a long half-life so the week's biggest stories outrank whatever broke this morning. */
export const RECAP_HALF_LIFE: Record<RecapPeriod, number> = { day: 10, week: 72 };
const MIN_STORIES = 3;
const WORDS_PER_MINUTE = 230;

/** Ranked stories inside the period window, grouped by category in display order, `perCategory` each. */
export function selectRecapStories(
  ranked: RankedStory[], categories: Category[], now: Date, period: RecapPeriod, perCategory = RECAP_CANDIDATES[period],
): Map<string, RankedStory[]> {
  const inWindow = (h: number) => ranked.filter((s) => now.getTime() - Date.parse(s.sortAt) <= h * 3_600_000);
  let recent = inWindow(RECAP_WINDOW_HOURS[period]);
  if (period === "day" && recent.length < MIN_STORIES) recent = inWindow(48);
  const out = new Map<string, RankedStory[]>();
  for (const c of categories) {
    const list = recent.filter((s) => s.category === c.slug).slice(0, perCategory);
    if (list.length) out.set(c.slug, list);
  }
  return out;
}

export function evidenceMap(stories: RankedStory[]): Recap["evidence"] {
  const ev: Recap["evidence"] = {};
  for (const s of stories) {
    ev[s.id] = { id: s.id, title: s.title, url: s.url, sourceName: s.sourceName, language: s.language };
    for (const r of s.related) ev[r.id] = { id: r.id, title: r.title, url: r.url, sourceName: r.sourceName, language: s.language };
  }
  return ev;
}

export function recapInputHash(groups: Map<string, RankedStory[]>, period: RecapPeriod, lang: string): string {
  const h = crypto.createHash("sha256");
  h.update(`${period}:${lang}`);
  for (const [cat, list] of groups) for (const s of list) h.update(`|${cat}:${s.id}:${s.related.length}`);
  return h.digest("hex").slice(0, 32);
}

export function readingMinutes(r: Pick<Recap, "lead" | "sections">): number {
  const words = wordCount(r.lead?.text ?? "") + r.sections.reduce((n, s) => n + s.lines.reduce((m, l) => m + wordCount(l.text), 0), 0);
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Calendar days in the range (Europe/Warsaw) on which no story was fetched — Brief only fetches when opened. */
export function coverageGaps(fetchedDays: Set<string>, start: Date, end: Date): string[] {
  const gaps: string[] = [];
  const last = warsawDay(end);
  for (let t = start.getTime(); ; t += 86_400_000) {
    const day = warsawDay(new Date(t));
    if (day >= last) break; // today is still in progress
    if (!fetchedDays.has(day)) gaps.push(day);
  }
  return [...new Set(gaps)];
}

export function extractiveLine(s: RankedStory): RecapLine {
  return {
    type: classifyLine(s),
    subtopic: detectSubtopic(s),
    text: s.title,
    articleIds: [s.id, ...s.related.map((r) => r.id)],
    translated: !!s.translatedFrom,
  };
}

/**
 * Recap without AI: the top publisher headlines per category, typed by keyword rules (result, transfer, release…).
 * Never generates text; never pads a thin day.
 */
export function buildExtractiveRecap(args: {
  groups: Map<string, RankedStory[]>; period: RecapPeriod; lang: "pl" | "en"; now: Date; gaps?: string[];
}): Recap {
  const { groups, period, lang, now } = args;
  const all = [...groups.values()].flat();
  const top = period === "week" && all.length ? [...all].sort((a, b) => b.score - a.score)[0] : null;
  const lead = top ? { text: top.title, articleIds: [top.id, ...top.related.map((r) => r.id)] } : null;
  // The story of the week is shown once, above the categories, not again as its category's first line.
  const sections = [...groups.entries()]
    .map(([category, list]) => ({
      category,
      mode: "extractive" as const,
      lines: list.filter((s) => s !== top).slice(0, RECAP_LINES[period]).map(extractiveLine),
    }))
    .filter((s) => s.lines.length > 0);
  const recap: Recap = {
    period,
    language: lang,
    mode: "extractive",
    model: null,
    generatedAt: now.toISOString(),
    rangeStart: new Date(now.getTime() - RECAP_WINDOW_HOURS[period] * 3_600_000).toISOString(),
    rangeEnd: now.toISOString(),
    lead,
    sections,
    evidence: evidenceMap(all),
    gaps: args.gaps ?? [],
    readingMinutes: 0,
    notes: all.length > 0 && all.length < MIN_STORIES ? ["short"] : [],
  };
  recap.readingMinutes = readingMinutes(recap);
  return recap;
}

/** Articles to keep in view when the "only my language" preference is on. Unknown languages are kept. */
export function inLanguage<T extends Pick<Article, "language">>(list: T[], lang: string): T[] {
  return list.filter((a) => !a.language || a.language === lang);
}

export function categoryOrder(categories: Category[]) {
  return new Map(categories.map((c, i) => [c.slug, i]));
}

/** Stories quoted verbatim by extractive recap lines that are still in another language (AI recaps are already translated). */
export function recapTranslationIds(recap: Recap, ranked: Pick<Article, "id" | "language" | "translatedFrom">[], lang: string): string[] {
  const byId = new Map(ranked.map((s) => [s.id, s]));
  return recap.sections
    .filter((s) => s.mode === "extractive")
    .flatMap((s) => s.lines.map((l) => byId.get(l.articleIds[0])))
    .filter((a): a is Pick<Article, "id" | "language" | "translatedFrom"> => !!a && !!a.language && a.language !== lang && !a.translatedFrom)
    .map((a) => a.id);
}
