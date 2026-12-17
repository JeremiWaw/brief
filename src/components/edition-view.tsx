import { Info, ScrollText, Sparkles } from "lucide-react";
import type { Category, Edition, EditionSection, WeekChoice } from "@/lib/types";
import { STANDINGS_LINKS } from "@/lib/standings";
import { dayLabel, fullDate } from "@/lib/format";
import { tr, type Lang } from "@/lib/i18n";
import { EditionLoader } from "./edition-loader";
import { StoryItem } from "./story-item";

export function EditionView({ edition, categories, lang, kicker, title, intro, nav, week, demo = false }: {
  edition: Edition;
  categories: Category[];
  lang: Lang;
  kicker: string;
  title: string;
  intro: string;
  nav?: React.ReactNode;
  week?: WeekChoice;
  demo?: boolean;
}) {
  const t = tr(lang).edition;
  const names = new Map(categories.map((c) => [c.slug, c.name]));
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <header className="space-y-2 border-b-2 border-ink pb-4">
        <p className="kicker text-accent">{kicker}</p>
        <h1 className="headline text-[2.3rem] sm:text-[2.8rem]">{title}</h1>
        <p className="text-ink-2">{intro}</p>
        {nav}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
          <ModeBadge edition={edition} lang={lang} />
          {edition.sections.length > 0 ? <span>{t.minutes(edition.readingMinutes)}</span> : null}
          <span>{t.generated(fullDate(edition.generatedAt, lang))}</span>
          {edition.pending && !demo ? <EditionLoader key={`${edition.period}:${week ?? ""}`} period={edition.period} week={week} label={t.preparing} failedLabel={t.preparingFailed} /> : null}
        </p>
      </header>

      {edition.overview ? (
        <section aria-labelledby="overview-h">
          <h2 id="overview-h" className="kicker mb-2 text-ink-3">{t.overview}</h2>
          <p className="font-serif text-[1.25rem] leading-normal text-pretty sm:text-[1.35rem]">{edition.overview}</p>
        </section>
      ) : null}

      {edition.sections.length === 0 ? (
        <p className="rounded-xl border border-dashed border-rule p-6 text-center text-ink-2">{edition.period === "week" ? t.emptyWeek : t.empty}</p>
      ) : (
        edition.sections.map((s) => <Section key={s.category} section={s} name={names.get(s.category) ?? s.category} lang={lang} />)
      )}

      <EditionNotes edition={edition} lang={lang} demo={demo} />
    </div>
  );
}

function ModeBadge({ edition, lang }: { edition: Edition; lang: Lang }) {
  const t = tr(lang).edition;
  const ai = edition.mode === "ai";
  return (
    <span
      title={ai ? t.aiTitle(edition.model ?? t.ai) : t.extractiveTitle}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${ai ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink-2"}`}
    >
      {ai ? <Sparkles size={12} aria-hidden /> : <ScrollText size={12} aria-hidden />}
      {ai ? t.ai : t.extractive}
    </span>
  );
}

function Section({ section, name, lang }: { section: EditionSection; name: string; lang: Lang }) {
  const id = `sec-${section.category}`;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="kicker border-b border-rule pb-2 text-accent">{name}</h2>
      <ol className="divide-y divide-rule">
        {section.stories.map((story) => (
          <li key={story.id}><StoryItem story={story} lang={lang} /></li>
        ))}
      </ol>
      {section.category === "sports" ? <Standings lang={lang} /> : null}
    </section>
  );
}

function Standings({ lang }: { lang: Lang }) {
  const t = tr(lang).edition;
  return (
    <p className="mt-1 text-xs text-ink-3">
      {t.standings}:{" "}
      {STANDINGS_LINKS.map((l, i) => (
        <span key={l.url}>
          {i > 0 ? " · " : ""}
          <a href={l.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="underline decoration-rule underline-offset-2 hover:text-ink">
            {l.label}
            <span className="sr-only"> {t.opensNewTab}</span>
          </a>
        </span>
      ))}
    </p>
  );
}

function EditionNotes({ edition, lang, demo }: { edition: Edition; lang: Lang; demo: boolean }) {
  const t = tr(lang).edition;
  const byNote = { noAi: t.noteNoAi, aiFailed: t.noteAiFailed, partial: t.notePartial, short: t.noteShort, inProgress: t.noteInProgress };
  const notes: string[] = [];
  if (demo) notes.push(tr(lang).demo.note);
  if (edition.mode === "ai" && !demo) notes.push(t.noteAi);
  for (const n of edition.notes) if (n !== "gaps") notes.push(byNote[n]);
  if (edition.gaps.length > 0) notes.push(t.noteGaps(edition.gaps.map((d) => dayLabel(d, lang)).join(", ")));
  if (notes.length === 0) return null;
  return (
    <aside aria-label={t.notes} className="flex gap-2 border-t border-rule pt-4 text-xs leading-relaxed text-ink-3">
      <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
      <p>{notes.join(" ")}</p>
    </aside>
  );
}
