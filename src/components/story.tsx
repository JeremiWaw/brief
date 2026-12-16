import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import type { Article, RankedStory } from "@/lib/types";
import { timeAgo } from "@/lib/format";
import { StoryImage } from "./story-image";

type Story = Article & Partial<Pick<RankedStory, "related" | "matchedWatch">>;

export function StoryMeta({ s, now, showCategory, categoryName }: { s: Story; now: string; showCategory?: boolean; categoryName?: string }) {
  const lang = s.language && s.language !== "en" ? s.language.toUpperCase() : null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.78rem] text-ink-3">
      {showCategory && categoryName ? <span className="kicker text-accent">{categoryName}</span> : null}
      <span className="font-semibold text-ink-2">{s.isDiscovery && s.author ? s.author : s.sourceName}</span>
      <span aria-hidden>·</span>
      <time dateTime={s.sortAt}>{timeAgo(s.sortAt, now)}</time>
      {lang ? <span className="rounded border border-rule px-1 text-[0.68rem] font-semibold">{lang}</span> : null}
      {s.related && s.related.length > 0 ? (
        <span className="inline-flex items-center gap-1" title={`Also covered by ${s.related.map((r) => r.sourceName).join(", ")}`}>
          <Layers size={12} aria-hidden /> +{s.related.length} {s.related.length === 1 ? "source" : "sources"}
        </span>
      ) : null}
      {s.isDiscovery ? <span className="rounded bg-surface-2 px-1.5 text-[0.68rem]" title={`Found via ${s.sourceName} (discovery, not a publisher feed)`}>discovery</span> : null}
    </div>
  );
}

function articleHref(base: string, s: Story) {
  return `${base}/article/${s.id}`;
}

export function LeadStory({ s, now, base, categoryName }: { s: Story; now: string; base: string; categoryName?: string }) {
  return (
    <article className="group grid gap-4 md:grid-cols-5 md:gap-6">
      <Link href={articleHref(base, s)} className="md:col-span-3 block" tabIndex={-1} aria-hidden>
        <StoryImage src={s.imageUrl} label={s.title} ratio="3/2" className="rounded-xl" sizes="(min-width: 768px) 60vw, 100vw" />
      </Link>
      <div className="md:col-span-2 flex flex-col justify-center gap-3">
        <StoryMeta s={s} now={now} showCategory categoryName={categoryName} />
        <h3 className="headline text-[1.75rem] md:text-[2.1rem]">
          <Link href={articleHref(base, s)} className="hover:underline decoration-1 underline-offset-4">{s.title}</Link>
        </h3>
        {s.snippet ? <p className="text-ink-2 leading-relaxed line-clamp-3">{s.snippet}</p> : null}
      </div>
    </article>
  );
}

export function CardStory({ s, now, base, categoryName, showCategory = true }: { s: Story; now: string; base: string; categoryName?: string; showCategory?: boolean }) {
  return (
    <article className="flex flex-col gap-2.5">
      <Link href={articleHref(base, s)} tabIndex={-1} aria-hidden>
        <StoryImage src={s.imageUrl} label={s.title} className="rounded-lg" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 45vw, 100vw" />
      </Link>
      <StoryMeta s={s} now={now} showCategory={showCategory} categoryName={categoryName} />
      <h3 className="headline text-[1.15rem]">
        <Link href={articleHref(base, s)} className="hover:underline decoration-1 underline-offset-4">{s.title}</Link>
      </h3>
      {s.snippet ? <p className="text-sm text-ink-2 leading-relaxed line-clamp-2">{s.snippet}</p> : null}
    </article>
  );
}

export function RowStory({ s, now, base, categoryName, showCategory = false, thumb = true }: { s: Story; now: string; base: string; categoryName?: string; showCategory?: boolean; thumb?: boolean }) {
  return (
    <article className="flex gap-4 py-4">
      <div className="min-w-0 flex-1 flex flex-col gap-1.5">
        <StoryMeta s={s} now={now} showCategory={showCategory} categoryName={categoryName} />
        <h3 className="headline text-[1.08rem]">
          <Link href={articleHref(base, s)} className="hover:underline decoration-1 underline-offset-4">{s.title}</Link>
        </h3>
        {s.snippet ? <p className="text-sm text-ink-2 leading-relaxed line-clamp-2">{s.snippet}</p> : null}
      </div>
      {thumb && s.imageUrl ? (
        <Link href={articleHref(base, s)} tabIndex={-1} aria-hidden className="shrink-0 w-24 sm:w-32">
          <StoryImage src={s.imageUrl} label={s.title} ratio="1/1" className="rounded-md" sizes="128px" />
        </Link>
      ) : null}
    </article>
  );
}

export function ExternalLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className={`inline-flex items-center gap-1 ${className}`}>
      {children}
      <ArrowUpRight size={14} aria-hidden />
      <span className="sr-only">(opens in new tab)</span>
    </a>
  );
}
