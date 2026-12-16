import Link from "next/link";
import { ChevronRight, Eye } from "lucide-react";
import type { Category } from "@/lib/types";
import type { TodayData } from "@/lib/today";
import { fullDate, todayHeading, timeAgo } from "@/lib/format";
import { tr, type Lang } from "@/lib/i18n";
import { RecapCard } from "./recap";
import { CardStory, LeadStory } from "./story";

export function TodayView({
  data, categories, base, lang, demo = false, translate = [],
}: { data: TodayData; categories: Category[]; base: string; lang: Lang; demo?: boolean; translate?: string[] }) {
  const t = tr(lang);
  const h = todayHeading(data.now, lang);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const [lead, ...rest] = data.top;
  const empty = data.totalStories === 0;
  const sinceHref = data.since ? `${base}/feed?since=${encodeURIComponent(data.since)}` : null;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <header className="space-y-1">
        <p className="kicker text-accent">{h.weekday}, {h.date}</p>
        <h1 className="headline text-[2.4rem] sm:text-[3rem]">{h.greeting}.</h1>
        <p className="text-ink-2">
          {empty ? (
            t.today.noStories
          ) : data.since ? (
            data.sinceCount > 0 && sinceHref ? (
              <Link href={sinceHref} className="font-semibold text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
                {t.today.newSince(data.sinceCount)}
              </Link>
            ) : (
              t.today.nothingNew
            )
          ) : (
            t.today.whatsHappening
          )}
          {data.since && !empty ? <span className="text-ink-3"> ({timeAgo(data.since, data.now, lang)}).</span> : null}
          {data.lastRefresh ? <span className="text-ink-3"> {t.today.lastRefresh(fullDate(data.lastRefresh, lang))}</span> : null}
        </p>
      </header>

      {empty ? (
        <div className="rounded-2xl border border-dashed border-rule p-8 text-center">
          <h2 className="headline text-2xl">{t.today.emptyTitle}</h2>
          <p className="mt-2 text-ink-2">{demo ? t.today.emptyDemo : t.today.emptyText}</p>
        </div>
      ) : (
        <>
          <RecapCard recap={data.recap} categories={categories} lang={lang} base={base} moreHref={`${base}/recap`} compact aiLoad={demo ? undefined : { translate }} />

          {data.watch.length > 0 ? (
            <section aria-labelledby="watch-h" className="flex flex-wrap items-center gap-2">
              <h2 id="watch-h" className="kicker mr-1 inline-flex items-center gap-1.5 text-ink-2">
                <Eye size={14} className="text-accent" aria-hidden /> {t.today.watchTitle}
              </h2>
              {data.watch.map(({ item, count, latest }) => (
                <Link
                  key={item.id}
                  href={`${base}/watchlist#w-${item.id}`}
                  title={latest.title}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-surface px-3 py-1 text-sm hover:border-ink-3"
                >
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-accent">{t.today.watchNew(count)}</span>
                </Link>
              ))}
            </section>
          ) : null}

          {lead ? (
            <section aria-labelledby="top-h">
              <SectionHeader id="top-h" title={t.today.topStories} />
              <LeadStory s={lead} now={data.now} base={base} lang={lang} categoryName={catName.get(lead.category)} />
              {rest.length > 0 ? (
                <div className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                  {rest.map((s) => (
                    <CardStory key={s.id} s={s} now={data.now} base={base} lang={lang} categoryName={catName.get(s.category)} />
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          <div className="border-t border-rule pt-6 text-center">
            <Link href={`${base}/feed`} className="inline-flex items-center gap-1 rounded-full border border-rule px-5 py-2 text-sm font-medium hover:bg-surface-2">
              {t.today.allStoriesLink} <ChevronRight size={16} aria-hidden />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export function SectionHeader({ id, title, href, linkLabel }: { id: string; title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 border-b-2 border-ink pb-2">
      <h2 id={id} className="headline text-[1.5rem] sm:text-[1.7rem]">{title}</h2>
      {href ? (
        <Link href={href} className="inline-flex items-center text-sm font-medium text-ink-2 hover:text-ink">
          {linkLabel} <ChevronRight size={16} aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
