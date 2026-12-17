import { warsawDay } from "../format";
import type { Lang } from "../i18n";
import type { Article, Category, Edition, EditionSection, Story, Take } from "../types";
import { promptSafe } from "../ai/provider";
import { clip, importance, LANGUAGE, OVERVIEW_RULE, prioritise, runBatches, SHARED_RULES, type BatchSection, type RawStory } from "./ai";
import { clusterStory } from "./extractive";
import type { Range } from "./range";
import type { CategoryPool, Cluster } from "./select";
import { assembleEdition, dedupeStories, storyId, toLink, uniqueLinks } from "./story";

export type AiEditionResult = { ok: true; edition: Edition } | { ok: false; error: string };

const SNIPPET_CHARS = 200;
const MAX_TAKES = 2;

function system(lang: Lang): string {
  return `You edit a personal daily news briefing written in ${LANGUAGE[lang]}. From the numbered items, write the most important news
stories of the last 24 hours for each category.
${SHARED_RULES(lang)}
- "refs": the N-refs (e.g. "N3") of the news items the story is based on. Every story needs at least one.
- Commentary items (C-refs) are opinions. Never use them as a source for a headline or summary.
- "takes": check every commentary item; when one (from any category) discusses the same event, decision or person's action as a
  story, attach it to that story as a take. "text" is one or two sentences reporting only what that item says, as the author's
  view (e.g. "The author argues that…"), without endorsing it and without naming the outlet; "refs" its C-refs.
  Each commentary item supports at most one take in the whole briefing.
  When commentators with different perspectives cover the story, give one take per perspective (at most ${MAX_TAKES}).
  If no commentary item is about the story's event, "takes" is [].
${OVERVIEW_RULE("day")}`;
}

function newsItem(ref: string, c: Cluster): string {
  const head = `[${ref}] ${promptSafe(c.lead.sourceName, 40)} | ${c.lead.language ?? "?"}${c.followed.length ? ` | follows: ${promptSafe(c.followed.join(", "), 80)}` : ""}`;
  const also = c.articles.slice(1, 4).map((a) => `\nalso: ${promptSafe(a.sourceName, 30)}: ${promptSafe(a.title, 140)}`).join("");
  return `${head}\n${promptSafe(c.lead.title, 200)}\n${promptSafe(c.lead.snippet, SNIPPET_CHARS) || "-"}${also}`;
}

function commentaryItem(ref: string, a: Article): string {
  return `[${ref}] commentary: ${promptSafe(a.sourceName, 40)} (${promptSafe(a.perspective ?? "commentary", 40)})\n${promptSafe(a.title, 200)}\n${promptSafe(a.snippet, SNIPPET_CHARS) || "-"}`;
}

function perspectiveOf(articles: Article[]): string {
  return [...new Set(articles.map((a) => a.perspective ?? a.sourceName))].join(" / ");
}

export function pickTakes(raw: RawStory["takes"], commentary: Map<string, Article>, used: Set<string>): Take[] {
  const perspectives = new Set<string>();
  const out: Take[] = [];
  for (const t of raw) {
    const articles = [...new Set(t.refs)].map((r) => commentary.get(r)).filter((a): a is Article => !!a && !used.has(a.id));
    const text = clip(t.text, 320);
    const perspective = perspectiveOf(articles);
    if (!text || !articles.length || perspectives.has(perspective) || out.length >= MAX_TAKES) continue;
    perspectives.add(perspective);
    articles.forEach((a) => used.add(a.id));
    out.push({ perspective, text, links: uniqueLinks(articles.map(toLink)) });
  }
  return out;
}

function toStory(raw: RawStory, news: Map<string, Cluster>, commentary: Map<string, Article>, used: Set<string>): Story | null {
  const clusters = raw.refs.map((r) => news.get(r)).filter((c): c is Cluster => !!c);
  const headline = clip(raw.headline, 160);
  if (!clusters.length || !headline) return null;
  const links = uniqueLinks(clusters.flatMap((c) => c.articles.map(toLink)));
  return {
    id: storyId(links),
    headline,
    summary: clip(raw.summary, 480),
    importance: importance(raw.importance),
    followed: [...new Set(clusters.flatMap((c) => c.followed))],
    links,
    takes: pickTakes(raw.takes, commentary, used),
  };
}

export async function aiDay(
  ownerId: string,
  args: { pools: CategoryPool[]; categories: Category[]; lang: Lang; range: Range; now: Date; deadline?: number },
): Promise<AiEditionResult> {
  const names = new Map(args.categories.map((c) => [c.slug, c]));
  const news = new Map<string, Cluster>();
  const commentary = new Map<string, Article>();
  const sections: BatchSection[] = args.pools.map((p) => {
    const refs: string[] = [];
    const lines: string[] = [];
    for (const c of p.clusters) {
      const ref = `N${news.size + 1}`;
      news.set(ref, c);
      refs.push(ref);
      lines.push(newsItem(ref, c));
    }
    for (const a of p.commentary) {
      const ref = `C${commentary.size + 1}`;
      commentary.set(ref, a);
      refs.push(ref);
      lines.push(commentaryItem(ref, a));
    }
    const category = names.get(p.category) ?? { slug: p.category, name: p.category };
    return { category, block: `## ${category.slug} (${category.name}): up to ${p.cap} stories\n${lines.join("\n\n")}`, refs };
  });

  const outcome = await runBatches(ownerId, {
    system: system(args.lang),
    intro: `Briefing date: ${warsawDay(args.range.end)}.`,
    lang: args.lang,
    sections,
    deadline: args.deadline,
  });

  const seen = new Set<string>();
  const used = new Set<string>();
  let produced = 0;
  const out: EditionSection[] = args.pools.map((p) => {
    if (outcome.failed.has(p.category)) return { category: p.category, stories: dedupeStories(p.clusters.slice(0, p.cap).map(clusterStory), seen) };
    const stories = (outcome.stories.get(p.category) ?? [])
      .map((raw) => toStory(raw, news, commentary, used))
      .filter((s): s is Story => !!s);
    const kept = prioritise(dedupeStories(stories, seen).slice(0, p.cap));
    produced += kept.length;
    return { category: p.category, stories: kept };
  });

  if (!produced) return { ok: false, error: outcome.error || "AI output had no valid citations" };
  return {
    ok: true,
    edition: assembleEdition({
      period: "day",
      lang: args.lang,
      mode: "ai",
      model: outcome.model,
      now: args.now,
      range: args.range,
      overview: outcome.overview,
      sections: out,
      gaps: [],
      notes: outcome.failed.size ? ["partial"] : [],
    }),
  };
}
