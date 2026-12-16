import { Search, Radar, TrendingUp } from "lucide-react";
import type { Article, Category, WatchItem } from "@/lib/types";
import type { ActionState } from "@/app/(app)/actions";
import { tr, type Lang } from "@/lib/i18n";
import { RowStory } from "./story";
import { WatchForm } from "./watch-form";
import { AiLoader } from "./ai-loader";

export type WatchEntry = { item: WatchItem; articles: Article[]; total: number; discovery: { lastSuccessAt: string | null; lastError: string | null; category: string } | null };

export function WatchlistView({
  entries,
  categories,
  now,
  base,
  lang,
  save,
  remove,
  translate,
}: {
  entries: WatchEntry[];
  categories: Category[];
  now: string;
  base: string;
  lang: Lang;
  save?: (prev: ActionState, form: FormData) => Promise<ActionState>;
  remove?: (form: FormData) => Promise<void>;
  translate?: string[];
}) {
  const t = tr(lang).watch;
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="border-b-2 border-ink pb-3">
        <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">{t.title}</h1>
        <p className="mt-1 text-ink-2">{t.intro}</p>
      </header>
      {translate?.length ? <AiLoader translate={translate} /> : null}

      {save ? (
        <section aria-labelledby="add-w" className="rounded-xl border border-rule bg-surface p-5">
          <h2 id="add-w" className="mb-4 font-semibold">{t.add}</h2>
          <WatchForm action={save} categories={categories} lang={lang} />
        </section>
      ) : null}

      {entries.length === 0 ? (
        <p className="text-ink-2">{t.nothing}</p>
      ) : (
        entries.map(({ item, articles, total, discovery }) => (
          <section key={item.id} id={`w-${item.id}`} aria-labelledby={`wh-${item.id}`} className="scroll-mt-20">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-2">
              <div>
                <p className="kicker text-accent">{t.kinds[item.kind] ?? item.kind}</p>
                <h2 id={`wh-${item.id}`} className="headline text-[1.6rem]">{item.name}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                  <Search size={12} aria-hidden /> {item.terms.join(", ")}
                  {item.exclusions.length ? <> · {t.excluding(item.exclusions.join(", "))}</> : null}
                  {item.boost ? <span className="ml-1 inline-flex items-center gap-1 text-accent"><TrendingUp size={12} aria-hidden /> {t.boosted}</span> : null}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-3">
                  <Radar size={12} aria-hidden />
                  {discovery ? (
                    <>
                      {t.discoveryOn(catName.get(discovery.category) ?? discovery.category)}
                      {discovery.lastError ? <span className="text-err">{t.lastError(discovery.lastError)}</span> : discovery.lastSuccessAt ? t.active : t.nextRefresh}
                    </>
                  ) : (
                    t.discoveryOff
                  )}
                </p>
              </div>
              <span className="text-sm text-ink-2">{t.count(total)}</span>
            </div>
            {articles.length ? (
              <div className="divide-y divide-rule">
                {articles.slice(0, 8).map((a) => (
                  <RowStory key={a.id} s={a} now={now} base={base} lang={lang} showCategory categoryName={catName.get(a.category)} />
                ))}
              </div>
            ) : (
              <p className="py-4 text-sm text-ink-3">{t.noMatches}</p>
            )}
            {save && remove ? (
              <details className="mt-2 rounded-lg border border-rule p-3">
                <summary className="cursor-pointer text-sm font-medium">{t.editRemove}</summary>
                <div className="mt-4 space-y-4">
                  <WatchForm action={save} categories={categories} lang={lang} item={item} discoveryCategory={discovery?.category} />
                  <form action={remove}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className="text-sm font-medium text-err underline underline-offset-4">{t.remove(item.name)}</button>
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
