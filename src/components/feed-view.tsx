import Link from "next/link";
import { Suspense } from "react";
import type { Category, RankedStory } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { CardStory, RowStory } from "./story";
import { FeedFilters } from "./feed-filters";
import { AiLoader } from "./ai-loader";

export type FeedViewProps = {
  title: string;
  subtitle?: string;
  stories: RankedStory[];
  categories: Category[];
  sources: { id: string; name: string }[];
  topics?: { value: string; label: string }[];
  category?: string;
  sort: "date" | "relevance";
  view: "grid" | "list";
  base: string;
  now: string;
  lang: Lang;
  olderHref?: string | null;
  persistView?: (mode: "grid" | "list") => Promise<void>;
  emptyHint?: React.ReactNode;
  /** Private app: on-screen stories still in another language, translated in the background when AI is available. */
  translate?: string[];
};

export function FeedView(p: FeedViewProps) {
  const t = tr(p.lang).feed;
  const catName = new Map(p.categories.map((c) => [c.slug, c.name]));
  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 space-y-4 border-b-2 border-ink pb-4">
        <div>
          <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">{p.title}</h1>
          {p.subtitle ? <p className="mt-1 text-ink-2">{p.subtitle}</p> : null}
        </div>
        <Suspense>
          <FeedFilters
            lang={p.lang}
            categories={p.categories.map((c) => ({ value: c.slug, label: c.name }))}
            sources={p.sources.map((s) => ({ value: s.id, label: s.name }))}
            topics={p.topics ?? []}
            sort={p.sort}
            view={p.view}
            persistView={p.persistView}
          />
        </Suspense>
      </header>
      {p.translate?.length ? <AiLoader translate={p.translate} /> : null}

      {p.stories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-rule p-10 text-center text-ink-2">{p.emptyHint ?? t.empty}</div>
      ) : p.view === "grid" ? (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {p.stories.map((s) => (
            <CardStory key={s.id} s={s} now={p.now} base={p.base} lang={p.lang} categoryName={catName.get(s.category)} showCategory={!p.category} />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-rule">
          {p.stories.map((s) => (
            <RowStory key={s.id} s={s} now={p.now} base={p.base} lang={p.lang} categoryName={catName.get(s.category)} showCategory={!p.category} />
          ))}
        </div>
      )}

      {p.olderHref ? (
        <div className="mt-10 text-center">
          <Link href={p.olderHref} className="inline-block rounded-full border border-rule px-5 py-2 text-sm font-medium hover:bg-surface-2">{t.olderStories}</Link>
        </div>
      ) : null}
    </div>
  );
}
