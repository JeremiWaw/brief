import type { Article, Category } from "@/lib/types";
import { RowStory } from "./story";

export function SearchView({
  q, category, source, categories, sources, results, searched, now, base,
}: {
  q: string; category?: string; source?: string; categories: Category[]; sources: { id: string; name: string }[];
  results: Article[] | null; searched: number; now: string; base: string;
}) {
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const field = "rounded-lg border border-rule bg-surface px-3 py-2 text-sm";
  return (
    <div className="mx-auto max-w-4xl">
      <header className="border-b-2 border-ink pb-4">
        <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">Search</h1>
        <p className="mt-1 text-sm text-ink-2">Searches only stories already stored in Brief (last 30 days). It does not search the web.</p>
        <form role="search" action={`${base}/search`} className="mt-4 flex flex-wrap gap-2">
          <label htmlFor="q" className="sr-only">Search stories</label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Search headlines and previews" autoFocus={!q} maxLength={200}
            className={`${field} min-w-0 flex-1 basis-60 text-base`} />
          <label htmlFor="s-cat" className="sr-only">Category</label>
          <select id="s-cat" name="category" defaultValue={category ?? ""} className={field}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <label htmlFor="s-src" className="sr-only">Source</label>
          <select id="s-src" name="source" defaultValue={source ?? ""} className={`${field} max-w-[12rem]`}>
            <option value="">All sources</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button type="submit" className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg">Search</button>
        </form>
      </header>
      {results === null ? (
        <p className="mt-6 text-ink-2">{searched} stored stories available to search.</p>
      ) : results.length === 0 ? (
        <p className="mt-6 text-ink-2">No stored stories match “{q}”. Try fewer words, or add a watch to catch it in future refreshes.</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-ink-3" aria-live="polite">{results.length}{results.length >= 80 ? "+" : ""} results from {searched} stored stories</p>
          <div className="divide-y divide-rule">
            {results.map((a) => <RowStory key={a.id} s={a} now={now} base={base} showCategory categoryName={catName.get(a.category)} />)}
          </div>
        </>
      )}
    </div>
  );
}
