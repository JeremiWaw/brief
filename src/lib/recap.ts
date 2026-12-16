import crypto from "node:crypto";
import type { Article, Category, Recap, RecapLine, RecapPeriod, RankedStory } from "./types";
import { classifyLine, detectSubtopic } from "./topics";
import { warsawDay } from "./format";
import { firstSentence, normalizeForSearch, wordCount } from "./text";

/** Lines per category: the daily recap is a 1–2 minute scan, the weekly one goes a little deeper. */
export const RECAP_LINES: Record<RecapPeriod, number> = { day: 3, week: 5 };
/** Candidates per category offered to the AI (it may merge several into one line). */
export const RECAP_CANDIDATES: Record<RecapPeriod, number> = { day: 4, week: 6 };
const DAY_WINDOW_HOURS = 24;
/** The weekly recap ranks with a long half-life so the week's biggest stories outrank whatever broke this morning. */
export const RECAP_HALF_LIFE: Record<RecapPeriod, number> = { day: 10, week: 72 };
const MIN_STORIES = 3;
const WORDS_PER_MINUTE = 230;

export type RecapRange = { start: Date; end: Date };
export type WeekChoice = "current" | "previous";

/** UTC instant of 00:00 Europe/Warsaw on a calendar day (YYYY-MM-DD). */
function warsawMidnight(day: string): Date {
  const guess = Date.parse(`${day}T00:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23", day: "2-digit" }).formatToParts(new Date(guess));
  const hour = Number(parts.find((p) => p.type === "hour")!.value); // 1 (CET) or 2 (CEST) at UTC midnight
  return new Date(guess - hour * 3_600_000);
}

/**
 * Weekly recaps are fixed Monday–Sunday editions (Europe/Warsaw): "current" runs from this Monday to now,
 * "previous" is last week's complete edition.
 */
export function weekRange(now: Date, which: WeekChoice = "current"): RecapRange {
  const today = warsawDay(now);
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(Date.parse(`${today}T12:00:00Z`) - (weekday + (which === "previous" ? 7 : 0)) * 86_400_000).toISOString().slice(0, 10);
  const start = warsawMidnight(monday);
  if (which === "current") return { start, end: now };
  const nextMonday = new Date(Date.parse(`${monday}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  return { start, end: warsawMidnight(nextMonday) };
}

export function defaultRange(period: RecapPeriod, now: Date): RecapRange {
  return period === "day" ? { start: new Date(now.getTime() - DAY_WINDOW_HOURS * 3_600_000), end: now } : weekRange(now, "current");
}

/** Ranked stories inside the period's range, grouped by category in display order, `perCategory` each. */
export function selectRecapStories(
  ranked: RankedStory[], categories: Category[], now: Date, period: RecapPeriod, perCategory = RECAP_CANDIDATES[period],
  range: RecapRange = defaultRange(period, now),
): Map<string, RankedStory[]> {
  const within = (start: number) => ranked.filter((s) => Date.parse(s.sortAt) >= start && Date.parse(s.sortAt) < range.end.getTime() + 60_000);
  let recent = within(range.start.getTime());
  if (period === "day" && recent.length < MIN_STORIES) recent = within(now.getTime() - 48 * 3_600_000);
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

/**
 * Without AI, a line should still say what happened rather than repeat the headline: use the publisher's own opening
 * sentence when it is a real sentence that adds to the headline, otherwise fall back to the headline.
 */
/** Openers that only make sense after the headline ("She says…", "They want…", "In which…", "To jest…"). */
const DEPENDENT_OPENER = /^(["“„'‘]?)(he|she|they|it|its|it's|this|these|those|that|there|here|here's|in which|we|you|i|his|her|their|but|and|so|also|now|ona|on|oni|one|ono|to|ten|ta|te|tam|tu|tutaj|jego|jej|ich|ale|więc|też|teraz)\b/i;

export function eventText(s: Pick<RankedStory, "title" | "snippet">): string {
  const sentence = s.snippet ? firstSentence(s.snippet, 240).trim() : "";
  if (wordCount(sentence) < 8 || DEPENDENT_OPENER.test(sentence) || /(\.\.\.|…)$/.test(sentence)) return s.title;
  const a = normalizeForSearch(sentence);
  const b = normalizeForSearch(s.title);
  if (a === b || a.startsWith(b)) return s.title;
  return sentence;
}

export function extractiveLine(s: RankedStory): RecapLine {
  return {
    type: classifyLine(s),
    subtopic: detectSubtopic(s),
    text: eventText(s),
    articleIds: [s.id, ...s.related.map((r) => r.id)],
    translated: !!s.translatedFrom,
  };
}

/**
 * Recap without AI: per category, what happened in the publisher's own words (opening sentence, else headline), typed by
 * keyword rules (result, transfer, release…). Never generates text; never pads a thin day.
 */
export function buildExtractiveRecap(args: {
  groups: Map<string, RankedStory[]>; period: RecapPeriod; lang: "pl" | "en"; now: Date; gaps?: string[]; range?: RecapRange;
}): Recap {
  const { groups, period, lang, now } = args;
  const range = args.range ?? defaultRange(period, now);
  const all = [...groups.values()].flat();
  const top = period === "week" && all.length ? [...all].sort((a, b) => b.score - a.score)[0] : null;
  const lead = top ? { text: eventText(top), articleIds: [top.id, ...top.related.map((r) => r.id)] } : null;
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
    rangeStart: range.start.toISOString(),
    rangeEnd: range.end.toISOString(),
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
