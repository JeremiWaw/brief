"use client";

import { useActionState, useEffect, useRef } from "react";
import type { Category, WatchItem } from "@/lib/types";
import type { ActionState } from "@/app/(app)/actions";
import { tr, type Lang } from "@/lib/i18n";

export function WatchForm({
  action,
  categories,
  lang,
  item,
  discoveryCategory,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  categories: Category[];
  lang: Lang;
  item?: WatchItem;
  discoveryCategory?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && !item) formRef.current?.reset();
  }, [state, item]);
  const field = "w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm";
  const p = item?.id ?? "new";
  const t = tr(lang).watch;
  return (
    <form ref={formRef} action={formAction} className="grid gap-3 sm:grid-cols-2">
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <div>
        <label htmlFor={`w-name-${p}`} className="mb-1 block text-sm font-medium">{t.name}</label>
        <input id={`w-name-${p}`} name="name" required maxLength={80} defaultValue={item?.name} placeholder={t.namePh} className={field} />
      </div>
      <div>
        <label htmlFor={`w-kind-${p}`} className="mb-1 block text-sm font-medium">{t.type}</label>
        <select id={`w-kind-${p}`} name="kind" defaultValue={item?.kind ?? "topic"} className={field}>
          {(["topic", "company", "product", "event"] as const).map((k) => <option key={k} value={k}>{t.kinds[k]}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`w-terms-${p}`} className="mb-1 block text-sm font-medium">{t.terms} <span className="font-normal text-ink-3">{t.termsHint}</span></label>
        <input id={`w-terms-${p}`} name="terms" maxLength={1000} defaultValue={item?.terms.join(", ")} placeholder="nvidia, geforce, jensen huang" className={field} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`w-exc-${p}`} className="mb-1 block text-sm font-medium">{t.exclude} <span className="font-normal text-ink-3">{t.optional}</span></label>
        <input id={`w-exc-${p}`} name="exclusions" maxLength={1000} defaultValue={item?.exclusions.join(", ")} className={field} />
      </div>
      <label className="inline-flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="boost" defaultChecked={!!item?.boost} className="h-4 w-4 accent-[var(--accent)]" />
        {t.boost}
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" name="discovery" defaultChecked={!!item?.discoverySourceId} className="h-4 w-4 accent-[var(--accent)]" />
          {t.discover}
        </label>
        <label htmlFor={`w-cat-${p}`} className="sr-only">{t.discoverCat}</label>
        <select id={`w-cat-${p}`} name="category" defaultValue={discoveryCategory ?? "world"} className="rounded-lg border border-rule bg-surface px-2 py-1.5 text-sm">
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60">
          {pending ? t.saving : item ? t.save : t.addBtn}
        </button>
        <p aria-live="polite" className={`text-sm ${state?.error ? "text-err" : "text-ok"}`}>{state?.error ?? state?.ok}</p>
      </div>
    </form>
  );
}
