import crypto from "node:crypto";
import type { Lang } from "../i18n";
import type { Article, Edition, EditionNote, EditionSection, Period, SourceLink, Story } from "../types";
import { firstSentence, normalizeForSearch, safeHref, wordCount } from "../text";
import type { Range } from "./range";

const WORDS_PER_MINUTE = 230;
const MAX_LINKS = 6;
export const MIN_STORIES = 3;

export function toLink(a: Pick<Article, "title" | "url" | "sourceName">): SourceLink {
  return { title: a.title, url: a.url, source: a.sourceName };
}

export function uniqueLinks(links: SourceLink[]): SourceLink[] {
  const seen = new Set<string>();
  return links.filter((l) => safeHref(l.url) !== null && !seen.has(l.url) && !!seen.add(l.url)).slice(0, MAX_LINKS);
}

export function storyId(links: SourceLink[]): string {
  const urls = links.map((l) => l.url).sort();
  return crypto.createHash("sha256").update(urls.join("\n")).digest("hex").slice(0, 16);
}

const DEPENDENT_OPENER =
  /^(["“„'‘]?)(he|she|they|it|its|it's|this|these|those|that|there|here|here's|in which|we|you|i|his|her|their|but|and|so|also|now|ona|on|oni|one|ono|to|ten|ta|te|tam|tu|tutaj|jego|jej|ich|ale|więc|też|teraz)\b/i;

export function standaloneSentence(a: Pick<Article, "title" | "snippet">): string {
  const sentence = a.snippet ? firstSentence(a.snippet, 240).trim() : "";
  if (wordCount(sentence) < 8 || DEPENDENT_OPENER.test(sentence) || /(\.\.\.|…)$/.test(sentence)) return "";
  const s = normalizeForSearch(sentence);
  const t = normalizeForSearch(a.title);
  return s === t || s.startsWith(t) ? "" : sentence;
}

function storyCount(sections: EditionSection[]): number {
  return sections.reduce((n, s) => n + s.stories.length, 0);
}

function readingMinutes(overview: string | null, sections: EditionSection[]): number {
  const words =
    wordCount(overview ?? "") +
    sections.reduce(
      (n, s) => n + s.stories.reduce((m, st) => m + wordCount(`${st.headline} ${st.summary}`) + st.takes.reduce((k, t) => k + wordCount(t.text), 0), 0),
      0,
    );
  return words ? Math.max(1, Math.round(words / WORDS_PER_MINUTE)) : 0;
}

export function assembleEdition(args: {
  period: Period;
  lang: Lang;
  mode: Edition["mode"];
  model: string | null;
  now: Date;
  range: Range;
  overview: string | null;
  sections: EditionSection[];
  gaps: string[];
  notes: EditionNote[];
}): Edition {
  const sections = args.sections.filter((s) => s.stories.length > 0);
  const count = storyCount(sections);
  const notes = new Set(args.notes);
  if (count > 0 && count < MIN_STORIES) notes.add("short");
  if (args.gaps.length) notes.add("gaps");
  return {
    period: args.period,
    language: args.lang,
    mode: args.mode,
    model: args.model,
    generatedAt: args.now.toISOString(),
    rangeStart: args.range.start.toISOString(),
    rangeEnd: args.range.end.toISOString(),
    overview: args.overview,
    sections,
    gaps: args.gaps,
    readingMinutes: readingMinutes(args.overview, sections),
    notes: [...notes],
    pending: false,
  };
}

export function dedupeStories(stories: Story[], seen: Set<string>): Story[] {
  return stories.filter((s) => {
    const fresh = s.links.length > 0 && s.links.every((l) => !seen.has(l.url));
    if (fresh) s.links.forEach((l) => seen.add(l.url));
    return fresh;
  });
}
