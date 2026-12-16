import type { Article, Category } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { RowStory } from "./story";
import { AiLoader } from "./ai-loader";

export function SearchView({
  q, category, source, categories, sources, results, searched, now, base, lang, translate,
}: {
  q: string; category?: string; source?: string; categories: Category[]; sources: { id: string; name: string }[];
  results: Article[] | null; searched: number; now: string; base: string; lang: Lang; translate?: string[];
}) {
  const t = tr(lang);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const field = "rounded-lg border border-rule bg-surface px-3 py-2 text-sm";
  return (
    <div className="mx-auto max-w-4xl">
      <header className="border-b-2 border-ink pb-4">
        <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">{t.search.title}</h1>
        <p className="mt-1 text-sm text-ink-2">{t.search.intro}</p>
        <form role="search" action={`${base}/search`} className="mt-4 flex flex-wrap gap-2">
          <label htmlFor="q" className="sr-only">{t.search.label}</label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder={t.search.placeholder} autoFocus={!q} maxLength={200}
            className={`${field} min-w-0 flex-1 basis-60 text-base`} />
          <label htmlFor="s-cat" className="sr-only">{t.feed.category}</label>
          <select id="s-cat" name="category" defaultValue={category ?? ""} className={field}>
            <option value="">{t.feed.allCategories}</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <label htmlFor="s-src" className="sr-only">{t.feed.source}</label>
          <select id="s-src" name="source" defaultValue={source ?? ""} className={`${field} max-w-[12rem]`}>
            <option value="">{t.feed.allSources}</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button type="submit" className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg">{t.search.button}</button>
        </form>
      </header>
      {translate?.length ? <AiLoader translate={translate} /> : null}
      {results === null ? (
        <p className="mt-6 text-ink-2">{t.search.available(searched)}</p>
      ) : results.length === 0 ? (
        <p className="mt-6 text-ink-2">{t.search.none(q)}</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-ink-3" aria-live="polite">{t.search.results(results.length, results.length >= 80, searched)}</p>
          <div className="divide-y divide-rule">
            {results.map((a) => <RowStory key={a.id} s={a} now={now} base={base} lang={lang} showCategory categoryName={catName.get(a.category)} />)}
          </div>
        </>
      )}
    </div>
  );
}
