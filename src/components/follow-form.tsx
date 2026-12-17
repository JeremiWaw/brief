"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import type { Category, WatchItem } from "@/lib/types";
import type { ActionState } from "@/app/(app)/actions";
import { tr, type Lang } from "@/lib/i18n";

const FIELD = "w-full rounded-lg border border-rule bg-surface px-3 py-2 text-sm";

export function FollowForm({ action, categories, lang, item, discoveryCategory }: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  categories: Category[];
  lang: Lang;
  item?: WatchItem;
  discoveryCategory?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [, startSubmit] = useTransition();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSubmit(() => formAction(data));
  };
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && !item) formRef.current?.reset();
  }, [state, item]);
  const p = item?.id ?? "new";
  const t = tr(lang).follows;
  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-3">
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <div>
        <label htmlFor={`f-name-${p}`} className="mb-1 block text-sm font-medium">{t.name}</label>
        <input id={`f-name-${p}`} name="name" required maxLength={80} defaultValue={item?.name} placeholder={t.namePh} className={FIELD} />
      </div>
      <div>
        <label htmlFor={`f-terms-${p}`} className="mb-1 block text-sm font-medium">{t.terms} <span className="font-normal text-ink-3">{t.termsHint}</span></label>
        <input id={`f-terms-${p}`} name="terms" maxLength={1000} defaultValue={item?.terms.join(", ")} className={FIELD} />
      </div>
      <div>
        <label htmlFor={`f-exc-${p}`} className="mb-1 block text-sm font-medium">{t.exclude} <span className="font-normal text-ink-3">{t.optional}</span></label>
        <input id={`f-exc-${p}`} name="exclusions" maxLength={1000} defaultValue={item?.exclusions.join(", ")} className={FIELD} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" name="discovery" defaultChecked={!!item?.discoverySourceId} className="h-4 w-4 accent-[var(--accent)]" />
          {t.discover}
        </label>
        <label htmlFor={`f-cat-${p}`} className="sr-only">{t.discoverCat}</label>
        <select id={`f-cat-${p}`} name="category" defaultValue={discoveryCategory ?? "world"} className="rounded-lg border border-rule bg-surface px-2 py-1.5 text-sm">
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60">
          {pending ? t.saving : item ? t.save : t.addBtn}
        </button>
        <p aria-live="polite" className={`text-sm ${state?.error ? "text-err" : "text-ok"}`}>{state?.error ?? state?.ok}</p>
      </div>
    </form>
  );
}
