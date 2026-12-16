import { Search, Radar } from "lucide-react";
import type { Article, Category, WatchItem } from "@/lib/types";
import type { ActionState } from "@/app/(app)/actions";
import { RowStory } from "./story";
import { WatchForm } from "./watch-form";

export type WatchEntry = { item: WatchItem; articles: Article[]; total: number; discovery: { lastSuccessAt: string | null; lastError: string | null; category: string } | null };

export function WatchlistView({
  entries,
  categories,
  now,
  base,
  save,
  remove,
}: {
  entries: WatchEntry[];
  categories: Category[];
  now: string;
  base: string;
  save?: (prev: ActionState, form: FormData) => Promise<ActionState>;
  remove?: (form: FormData) => Promise<void>;
}) {
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="border-b-2 border-ink pb-3">
        <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">Watchlist</h1>
        <p className="mt-1 text-ink-2">Topics, companies, products and events matched across every stored story from the last 30 days.</p>
      </header>

      {save ? (
        <section aria-labelledby="add-w" className="rounded-xl border border-rule bg-surface p-5">
          <h2 id="add-w" className="mb-4 font-semibold">Add a watch</h2>
          <WatchForm action={save} categories={categories} />
        </section>
      ) : null}

      {entries.length === 0 ? (
        <p className="text-ink-2">Nothing tracked yet.</p>
      ) : (
        entries.map(({ item, articles, total, discovery }) => (
          <section key={item.id} aria-labelledby={`w-${item.id}`}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-2">
              <div>
                <p className="kicker text-accent">{item.kind}</p>
                <h2 id={`w-${item.id}`} className="headline text-[1.6rem]">{item.name}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                  <Search size={12} aria-hidden /> {item.terms.join(", ")}
                  {item.exclusions.length ? <> · excluding {item.exclusions.join(", ")}</> : null}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">
                  <Radar size={12} aria-hidden />
                  {discovery
                    ? <>Discovery on (Google News → {catName.get(discovery.category)}){discovery.lastError ? <span className="text-err"> · last error: {discovery.lastError}</span> : discovery.lastSuccessAt ? " · active" : " · runs on next refresh"}</>
                    : "Discovery off: matching your sources only"}
                </p>
              </div>
              <span className="text-sm text-ink-2">{total} {total === 1 ? "story" : "stories"}</span>
            </div>
            {articles.length ? (
              <div className="divide-y divide-rule">
                {articles.slice(0, 8).map((a) => (
                  <RowStory key={a.id} s={a} now={now} base={base} showCategory categoryName={catName.get(a.category)} />
                ))}
              </div>
            ) : (
              <p className="py-4 text-sm text-ink-3">No stored stories match yet. Matches appear after the next refresh if sources mention these terms.</p>
            )}
            {save && remove ? (
              <details className="mt-2 rounded-lg border border-rule p-3">
                <summary className="cursor-pointer text-sm font-medium">Edit or remove</summary>
                <div className="mt-4 space-y-4">
                  <WatchForm action={save} categories={categories} item={item} discoveryCategory={discovery?.category} />
                  <form action={remove}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className="text-sm font-medium text-err underline underline-offset-4">Remove “{item.name}”</button>
                  </form>
                </div>
              </details>
            ) : null}
          </section>
        ))
      )}
    </div>
  );
}
