import Link from "next/link";
import { ChevronRight, Eye } from "lucide-react";
import type { Category } from "@/lib/types";
import type { TodayData } from "@/lib/today";
import { fullDate, todayHeading, timeAgo } from "@/lib/format";
import { DailyBriefCard } from "./daily-brief";
import { CardStory, LeadStory, RowStory } from "./story";

export function TodayView({ data, categories, base, demo = false }: { data: TodayData; categories: Category[]; base: string; demo?: boolean }) {
  const h = todayHeading(data.now);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const [lead, ...rest] = data.top;
  const empty = data.totalStories === 0;

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <header className="space-y-1">
        <p className="kicker text-accent">{h.weekday}, {h.date}</p>
        <h1 className="headline text-[2.4rem] sm:text-[3rem]">{h.greeting}.</h1>
        <p className="text-ink-2">
          {empty
            ? "No stories yet."
            : data.since
              ? <>{data.sinceCount > 0 ? <><strong className="text-ink">{data.sinceCount} new {data.sinceCount === 1 ? "story" : "stories"}</strong> since your last visit ({timeAgo(data.since, data.now)}).</> : <>Nothing new since your last visit ({timeAgo(data.since, data.now)}).</>}</>
              : <>Here’s what’s happening.</>}
          {data.lastRefresh ? <span className="text-ink-3"> Last successful refresh {fullDate(data.lastRefresh)}.</span> : null}
        </p>
      </header>

      {empty ? (
        <div className="rounded-2xl border border-dashed border-rule p-8 text-center">
          <h2 className="headline text-2xl">Your sources are being checked</h2>
          <p className="mt-2 text-ink-2">
            {demo ? "The demo has no stories." : "The first refresh runs automatically when you open Brief. Stories appear here once at least one source responds."}
          </p>
        </div>
      ) : (
        <>
          <DailyBriefCard brief={data.brief} allowAiLoad={!demo} />

          {data.sinceStories.length > 0 ? (
            <section aria-labelledby="since-h">
              <SectionHeader id="since-h" title="Since your last visit" />
              <div className="divide-y divide-rule border-y border-rule">
                {data.sinceStories.map((s) => (
                  <RowStory key={s.id} s={s} now={data.now} base={base} showCategory categoryName={catName.get(s.category)} thumb={false} />
                ))}
              </div>
            </section>
          ) : null}

          {lead ? (
            <section aria-labelledby="top-h">
              <SectionHeader id="top-h" title="Top Stories" />
              <LeadStory s={lead} now={data.now} base={base} categoryName={catName.get(lead.category)} />
              {rest.length > 0 ? (
                <div className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                  {rest.map((s) => (
                    <CardStory key={s.id} s={s} now={data.now} base={base} categoryName={catName.get(s.category)} />
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="watch-h">
            <SectionHeader id="watch-h" title="Watchlist" href={`${base}/watchlist`} linkLabel="Manage" />
            {data.watch.length === 0 ? (
              <div className="flex items-start gap-3 rounded-xl border border-rule bg-surface p-5">
                <Eye size={20} className="mt-0.5 text-accent" aria-hidden />
                <p className="text-ink-2">
                  Track topics, companies, products or events across all your sources.{" "}
                  <Link href={`${base}/watchlist`} className="font-semibold text-ink underline underline-offset-4">Add your first watch</Link>.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {data.watch.map(({ item, stories, total }) => (
                  <div key={item.id} className="rounded-xl border border-rule bg-surface px-5 pt-4 pb-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-semibold">{item.name}</h3>
                      <span className="text-xs text-ink-3">{total} {total === 1 ? "match" : "matches"} · 72h</span>
                    </div>
                    {stories.length ? (
                      <div className="divide-y divide-rule">
                        {stories.map((s) => (
                          <RowStory key={s.id} s={s} now={data.now} base={base} thumb={false} />
                        ))}
                      </div>
                    ) : (
                      <p className="py-4 text-sm text-ink-3">No matching stories in the last 72 hours.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {data.byCategory.map(({ category, stories }) => (
            <section key={category.slug} aria-labelledby={`cat-${category.slug}`}>
              <SectionHeader id={`cat-${category.slug}`} title={category.name} href={`${base}/feed?category=${category.slug}`} linkLabel="More" />
              <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
                {stories.map((s) => (
                  <CardStory key={s.id} s={s} now={data.now} base={base} showCategory={false} />
                ))}
              </div>
            </section>
          ))}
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
          {linkLabel ?? "More"} <ChevronRight size={16} aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
