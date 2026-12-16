import Link from "next/link";
import { Sparkles, ScrollText, Info, ChevronRight } from "lucide-react";
import type { Category, Recap } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { shortDate } from "@/lib/format";
import { defaultType, recapTypes, STANDINGS_LINKS, subtopicLabel, typeLabel } from "@/lib/topics";
import { AiLoader } from "./ai-loader";

/**
 * Compact, scannable recap: one row per development with a small type tag (Result, Transfer, New release…),
 * grouped by category. Used on Today (daily) and on /recap (daily or weekly).
 */
export function RecapCard({
  recap, categories, lang, base, aiLoad, moreHref, headingLevel = 2, title, compact = false, week,
}: {
  /** Weekly edition shown (passed through to background AI generation). */
  week?: "current" | "previous";
  /** Today on phones: only each category's top line, so Top Stories stay within reach; the rest is on /recap. */
  compact?: boolean;
  recap: Recap;
  categories: Category[];
  lang: Lang;
  base: string;
  /** Private app only: background AI work for this page (recap generation if pending, plus on-screen translations). */
  aiLoad?: { translate: string[] };
  moreHref?: string;
  headingLevel?: 1 | 2;
  title?: string;
}) {
  const t = tr(lang).recap;
  const names = new Map(categories.map((c) => [c.slug, c.name]));
  const isAi = recap.mode !== "extractive";
  const empty = recap.sections.length === 0;
  const H = headingLevel === 1 ? "h1" : "h2";
  const notes = recap.notes
    .map((n) => ({ short: t.short, ai: t.noteAi, noAi: t.noteNoAi, aiFailed: t.noteAiFailed, partial: t.notePartial, demo: t.noteDemo })[n as "short"])
    .filter(Boolean);
  if (recap.gaps.length) notes.push(t.gaps(recap.gaps.map((d) => shortDate(`${d}T12:00:00Z`, lang)).join(", ")));

  return (
    <section aria-labelledby={`recap-${recap.period}`} className="rounded-2xl border border-rule bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <H id={`recap-${recap.period}`} className="headline text-[1.6rem]">{title ?? (recap.period === "day" ? t.daily : t.weekly)}</H>
          <span className="text-xs text-ink-3">
            {recap.period === "week" ? `${t.range(shortDate(recap.rangeStart, lang), shortDate(new Date(Date.parse(recap.rangeEnd) - 60_000).toISOString(), lang))} · ` : ""}
            {!empty ? t.minutes(recap.readingMinutes) : null}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${isAi ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink-2"}`}
            title={isAi ? t.aiTitle(recap.model ?? "AI") : t.noAiTitle}
          >
            {isAi ? <Sparkles size={12} aria-hidden /> : <ScrollText size={12} aria-hidden />}
            {isAi ? t.ai : t.noAi}
          </span>
          {moreHref ? (
            <Link href={moreHref} className="inline-flex items-center font-medium text-ink-2 hover:text-ink">
              {t.openFull} <ChevronRight size={15} aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
      {aiLoad && (recap.aiPending || aiLoad.translate.length) ? (
        <AiLoader period={recap.aiPending ? recap.period : undefined} week={week} translate={aiLoad.translate} label={recap.aiPending ? t.preparing : undefined} />
      ) : null}

      {empty ? <p className="mt-3 text-ink-2">{t.empty}</p> : null}

      {recap.lead ? (
        <p className="mt-4 border-l-2 border-accent pl-3">
          <span className="kicker mr-2 text-accent">{t.storyOfWeek}</span>
          <span className="font-semibold leading-snug">{recap.lead.text}</span> <Sources ids={recap.lead.articleIds} recap={recap} lang={lang} />
        </p>
      ) : null}

      {!empty ? (
        <div className="mt-4 gap-x-8 md:columns-2">
          {recap.sections.map((sec) => (
            <div key={sec.category} className="mb-4 min-w-0 break-inside-avoid">
              <h3 className="kicker mb-1.5 flex items-center gap-2 text-accent">
                <Link href={`${base}/feed?category=${sec.category}`} className="hover:underline underline-offset-4">{names.get(sec.category) ?? sec.category}</Link>
              </h3>
              <ul className="divide-y divide-rule/70">
                {sec.lines.map((l, i) => {
                  // The fallback type ("news", "key moment"…) carries no information, so only specific types get a tag.
                  const tag = l.type === defaultType(sec.category) ? "" : typeLabel(sec.category, l.type, lang);
                  // Music/business sub-topics mirror their line types (release, markets…); show them only where they add information.
                  const sub = l.subtopic && l.subtopic !== l.type && !recapTypes(sec.category).some((x) => x.key === l.subtopic) ? subtopicLabel(sec.category, l.subtopic, lang) : null;
                  const lead = recap.evidence[l.articleIds[0]];
                  const foreign = sec.mode === "extractive" && !l.translated && lead?.language && lead.language !== lang;
                  return (
                    <li key={i} className={`py-1.5 text-[0.93rem] leading-snug ${compact && i > 0 ? "max-md:hidden" : ""}`}>
                      {tag || sub ? (
                        <span className="mr-1.5 inline-flex gap-1 align-[1px]">
                          {tag ? <span className="rounded bg-surface-2 px-1.5 py-px text-[0.68rem] font-semibold uppercase tracking-wide text-ink-2">{tag}</span> : null}
                          {sub ? <span className="rounded border border-rule px-1.5 py-px text-[0.68rem] text-ink-3">{sub}</span> : null}
                        </span>
                      ) : null}
                      <span lang={foreign ? (lead?.language ?? undefined) : lang}>{l.text}</span>
                      {foreign ? <span className="ml-1 rounded border border-rule px-1 text-[0.62rem] font-semibold text-ink-3">{lead!.language!.toUpperCase()}</span> : null}
                      {l.translated ? <span className="ml-1 text-[0.68rem] text-ink-3" title={t.translatedLine}>· {tr(lang).story.translated}</span> : null}{" "}
                      <Sources ids={l.articleIds} recap={recap} lang={lang} />
                    </li>
                  );
                })}
              </ul>
              {sec.category === "sports" ? (
                <p className={`mt-1 text-[0.74rem] text-ink-3 ${compact ? "max-md:hidden" : ""}`}>
                  {t.standings}:{" "}
                  {STANDINGS_LINKS.map((l, i) => (
                    <span key={l.url}>
                      {i > 0 ? " · " : ""}
                      <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="underline decoration-rule underline-offset-2 hover:text-ink">{l.label}</a>
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {notes.length ? (
        <p className="mt-2 flex gap-2 border-t border-rule pt-3 text-xs text-ink-3">
          <Info size={14} className="mt-px shrink-0" aria-hidden />
          <span>{notes.join(" ")}</span>
        </p>
      ) : null}
    </section>
  );
}

/** First source as a link, plus a count of other outlets covering the same development. */
function Sources({ ids, recap, lang }: { ids: string[]; recap: Recap; lang: Lang }) {
  const ev = ids.map((id) => recap.evidence[id]).filter(Boolean);
  if (!ev.length) return null;
  const [first, ...rest] = ev;
  const others = [...new Set(rest.map((e) => e.sourceName).filter((n) => n !== first.sourceName))];
  return (
    <span className="whitespace-nowrap text-[0.74rem] text-ink-3">
      <a href={first.url} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" title={first.title}
        className="underline decoration-rule underline-offset-2 hover:text-ink hover:decoration-ink-3">
        {first.sourceName}<span aria-hidden> ↗</span><span className="sr-only"> {tr(lang).recap.sourceLink(first.sourceName, first.title)}</span>
      </a>
      {others.length ? <span title={others.join(", ")}> +{others.length}</span> : null}
    </span>
  );
}
