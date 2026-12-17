import { Eye } from "lucide-react";
import type { SourceLink, Story, Take } from "@/lib/types";
import { locale, tr, type Lang } from "@/lib/i18n";

const HEADLINE_SIZE: Record<Story["importance"], string> = {
  3: "text-[1.4rem] sm:text-[1.55rem]",
  2: "text-[1.2rem] sm:text-[1.3rem]",
  1: "text-[1.05rem] sm:text-[1.1rem]",
};

export function StoryItem({ story, lang }: { story: Story; lang: Lang }) {
  const t = tr(lang).edition;
  return (
    <article className="py-5">
      {story.followed.length > 0 ? (
        <p className="kicker mb-1.5 inline-flex items-center gap-1.5 text-accent">
          <Eye size={13} aria-hidden /> {t.following(story.followed.join(", "))}
        </p>
      ) : null}
      <h3 className={`headline ${HEADLINE_SIZE[story.importance]}`}>{story.headline}</h3>
      <p className="mt-1.5 leading-relaxed text-ink-2">{story.summary}</p>
      {story.takes.length > 0 ? <Takes takes={story.takes} lang={lang} /> : null}
      {story.links.length > 0 ? <SourceList links={story.links} lang={lang} /> : null}
    </article>
  );
}

function Takes({ takes, lang }: { takes: Take[]; lang: Lang }) {
  return (
    <div className="mt-3 border-l-2 border-rule pl-3">
      <h4 className="sr-only">{tr(lang).edition.takes}</h4>
      <ul className="space-y-1.5 text-[0.92rem] leading-snug text-ink-2">
        {takes.map((take, i) => (
          <li key={i}>
            <span className="font-semibold text-ink">{perspectiveLabel(take.perspective, lang)}:</span> {take.text}
            {take.links.map((l, j) => (
              <span key={j} className="whitespace-nowrap text-xs text-ink-3">
                {" · "}
                <ExternalLink link={l} lang={lang}>{l.source}</ExternalLink>
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SourceList({ links, lang }: { links: SourceLink[]; lang: Lang }) {
  return (
    <details className="mt-2.5 text-xs text-ink-3">
      <summary className="w-fit cursor-pointer select-none hover:text-ink">{tr(lang).edition.sources(links.length)}</summary>
      <ul className="mt-1.5 space-y-1 pl-3">
        {links.map((l, i) => (
          <li key={i}>
            <ExternalLink link={l} lang={lang}>{l.title}</ExternalLink>
            <span> · {l.source}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ExternalLink({ link, lang, children }: { link: SourceLink; lang: Lang; children: React.ReactNode }) {
  return (
    <a href={link.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="underline decoration-rule underline-offset-2 hover:text-ink hover:decoration-ink-3">
      {children}
      <span className="sr-only"> {tr(lang).edition.opensNewTab}</span>
    </a>
  );
}

function perspectiveLabel(p: string, lang: Lang): string {
  return tr(lang).edition.perspectives[p] ?? p.charAt(0).toLocaleUpperCase(locale(lang)) + p.slice(1);
}
