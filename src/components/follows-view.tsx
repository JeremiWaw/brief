import { Radar, Search } from "lucide-react";
import type { Category, SourceHealth, WatchItem } from "@/lib/types";
import type { ActionState } from "@/app/(app)/actions";
import { tr, type Lang } from "@/lib/i18n";
import { FollowForm } from "./follow-form";

export type FollowActions = {
  save: (prev: ActionState, form: FormData) => Promise<ActionState>;
  remove: (form: FormData) => Promise<void>;
};

export function FollowsView({ follows, sources, categories, lang, actions }: {
  follows: WatchItem[];
  sources: SourceHealth[];
  categories: Category[];
  lang: Lang;
  actions?: FollowActions;
}) {
  const t = tr(lang).follows;
  const byId = new Map(sources.map((s) => [s.id, s]));
  const names = new Map(categories.map((c) => [c.slug, c.name]));
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <header className="border-b-2 border-ink pb-4">
        <h1 className="headline text-[2.3rem] sm:text-[2.8rem]">{t.title}</h1>
        <p className="mt-1 text-ink-2">{t.intro}</p>
      </header>

      {actions ? (
        <section aria-labelledby="follow-add" className="rounded-xl border border-rule bg-surface p-5">
          <h2 id="follow-add" className="mb-4 font-semibold">{t.add}</h2>
          <FollowForm action={actions.save} categories={categories} lang={lang} />
        </section>
      ) : null}

      {follows.length === 0 ? (
        <p className="text-ink-2">{t.nothing}</p>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule">
          {follows.map((f) => {
            const discovery = f.discoverySourceId ? byId.get(f.discoverySourceId) : undefined;
            return (
              <li key={f.id} className="py-4">
                <h2 className="headline text-[1.4rem]">{f.name}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                  <Search size={12} aria-hidden /> {f.terms.join(", ")}
                  {f.exclusions.length ? <> · {t.excluding(f.exclusions.join(", "))}</> : null}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                  <Radar size={12} aria-hidden />
                  {discovery ? (
                    <>
                      {t.discoveryOn(names.get(discovery.category) ?? discovery.category)}
                      {discovery.lastError ? <span className="text-err">{t.lastError(discovery.lastError)}</span> : discovery.lastSuccessAt ? t.active : t.nextRefresh}
                    </>
                  ) : (
                    t.discoveryOff
                  )}
                </p>
                {actions ? (
                  <details className="mt-3 rounded-lg border border-rule p-3">
                    <summary className="cursor-pointer text-sm font-medium">{t.edit}</summary>
                    <div className="mt-4 space-y-4">
                      <FollowForm action={actions.save} categories={categories} lang={lang} item={f} discoveryCategory={discovery?.category} />
                      <form action={actions.remove}>
                        <input type="hidden" name="id" value={f.id} />
                        <button type="submit" className="text-sm font-medium text-err underline underline-offset-4">{t.remove(f.name)}</button>
                      </form>
                    </div>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
