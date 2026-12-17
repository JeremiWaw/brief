import type { Lang } from "../i18n";
import type { Category, EditionSection, Story } from "../types";
import { promptSafe } from "../ai/provider";
import { clip, importance, LANGUAGE, OVERVIEW_RULE, prioritise, runBatches, SHARED_RULES, type BatchSection, type RawStory } from "./ai";
import type { AiEditionResult } from "./daily-ai";
import type { WeekPool } from "./extractive";
import type { Range } from "./range";
import { assembleEdition, dedupeStories, storyId, uniqueLinks } from "./story";

const ITEMS_PER_CATEGORY = 10;
const SUMMARY_CHARS = 180;
const MAX_TAKES = 2;

function system(lang: Lang): string {
  return `You edit a personal weekly news briefing written in ${LANGUAGE[lang]}. The items are stories from this week's daily briefings.
For each category, say what changed this week: the main developments, merging day-by-day updates of the same story into one story
that states where things stand at the end of the week.
${SHARED_RULES(lang)}
- "refs": the S-refs (e.g. "S3") of the daily stories the story is based on. Every story needs at least one.
- "takes": always [].
${OVERVIEW_RULE("week")}`;
}

function item(ref: string, s: Story): string {
  const follows = s.followed.length ? ` | follows: ${promptSafe(s.followed.join(", "), 80)}` : "";
  return `[${ref}] importance ${s.importance}${follows}\n${promptSafe(s.headline, 200)}\n${promptSafe(s.summary, SUMMARY_CHARS) || "-"}`;
}

function toStory(raw: RawStory, daily: Map<string, Story>): Story | null {
  const cited = raw.refs.map((r) => daily.get(r)).filter((s): s is Story => !!s);
  const headline = clip(raw.headline, 160);
  if (!cited.length || !headline) return null;
  const links = uniqueLinks(cited.flatMap((s) => s.links));
  return {
    id: storyId(links),
    headline,
    summary: clip(raw.summary, 480),
    importance: importance(raw.importance),
    followed: [...new Set(cited.flatMap((s) => s.followed))],
    links,
    takes: cited.flatMap((s) => s.takes).slice(0, MAX_TAKES),
  };
}

export async function aiWeek(
  ownerId: string,
  args: { pools: WeekPool[]; categories: Category[]; lang: Lang; range: Range; gaps: string[]; now: Date; deadline?: number },
): Promise<AiEditionResult> {
  const names = new Map(args.categories.map((c) => [c.slug, c]));
  const daily = new Map<string, Story>();
  const sections: BatchSection[] = args.pools.map((p) => {
    const refs: string[] = [];
    const lines = p.stories.slice(0, ITEMS_PER_CATEGORY).map((s) => {
      const ref = `S${daily.size + 1}`;
      daily.set(ref, s);
      refs.push(ref);
      return item(ref, s);
    });
    const category = names.get(p.category) ?? { slug: p.category, name: p.category };
    return { category, block: `## ${category.slug} (${category.name}): up to ${p.cap} stories\n${lines.join("\n\n")}`, refs };
  });

  const outcome = await runBatches(ownerId, { system: system(args.lang), intro: "Week of daily briefings.", lang: args.lang, sections, deadline: args.deadline });

  const seen = new Set<string>();
  let produced = 0;
  const out: EditionSection[] = args.pools.map((p) => {
    if (outcome.failed.has(p.category)) return { category: p.category, stories: dedupeStories(p.stories.slice(0, p.cap), seen) };
    const stories = (outcome.stories.get(p.category) ?? []).map((raw) => toStory(raw, daily)).filter((s): s is Story => !!s);
    const kept = prioritise(dedupeStories(stories, seen).slice(0, p.cap));
    produced += kept.length;
    return { category: p.category, stories: kept };
  });

  if (!produced) return { ok: false, error: outcome.error || "AI output had no valid citations" };
  return {
    ok: true,
    edition: assembleEdition({
      period: "week",
      lang: args.lang,
      mode: "ai",
      model: outcome.model,
      now: args.now,
      range: args.range,
      overview: outcome.overview,
      sections: out,
      gaps: args.gaps,
      notes: outcome.failed.size ? ["partial"] : [],
    }),
  };
}
