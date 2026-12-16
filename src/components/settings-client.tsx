"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ActionState } from "@/app/(app)/actions";
import type { Category } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { applyTheme } from "./theme-sync";

export function LanguagePicker({
  lang, current, onlyMine, save, saveOnly,
}: { lang: Lang; current: Lang; onlyMine: boolean; save?: (l: string) => Promise<void>; saveOnly?: (on: boolean) => Promise<void> }) {
  const t = tr(lang).settings;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [only, setOnly] = useState(onlyMine);
  const opts = [
    { v: "pl", label: "Polski" },
    { v: "en", label: "English" },
  ] as const;
  return (
    <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 ${pending ? "opacity-70" : ""}`}>
      <div role="radiogroup" aria-label={t.language} className="inline-flex rounded-lg border border-rule p-0.5">
        {opts.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            lang={o.v}
            aria-checked={current === o.v}
            disabled={!save}
            onClick={() => {
              if (!save || o.v === current) return;
              document.documentElement.lang = o.v;
              start(async () => {
                await save(o.v);
                router.refresh();
              });
            }}
            className={`rounded-md px-3 py-1.5 text-sm ${current === o.v ? "bg-surface-2 font-semibold" : "text-ink-2"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <label className="inline-flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={only}
          disabled={!saveOnly}
          onChange={(e) => {
            const on = e.target.checked;
            setOnly(on);
            if (saveOnly) start(async () => {
              await saveOnly(on);
              router.refresh();
            });
          }}
          className="h-4 w-4 accent-[var(--accent)]"
        />
        {t.onlyMyLang}
      </label>
      <p className="basis-full text-xs text-ink-3">{t.onlyMyLangHint}</p>
    </div>
  );
}

export function ThemePicker({ current, save, lang }: { current: "system" | "light" | "dark"; save?: (t: string) => Promise<void>; lang: Lang }) {
  const t = tr(lang).settings;
  const [value, setValue] = useState(current);
  const [, start] = useTransition();
  const opts = [
    { v: "system", label: t.system, icon: <Monitor size={15} aria-hidden /> },
    { v: "light", label: t.light, icon: <Sun size={15} aria-hidden /> },
    { v: "dark", label: t.dark, icon: <Moon size={15} aria-hidden /> },
  ] as const;
  return (
    <div role="radiogroup" aria-label={t.theme} className="inline-flex rounded-lg border border-rule p-0.5">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => {
            setValue(o.v);
            applyTheme(o.v);
            if (save) start(() => save(o.v));
          }}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${value === o.v ? "bg-surface-2 font-semibold" : "text-ink-2"}`}
        >
          {o.icon} {o.label}
        </button>
      ))}
    </div>
  );
}

export function AddSourceForm({ action, categories, lang }: { action: (p: ActionState, f: FormData) => Promise<ActionState>; categories: Category[]; lang: Lang }) {
  const t = tr(lang).settings;
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const field = "rounded-lg border border-rule bg-surface px-3 py-2 text-sm";
  return (
    <form ref={ref} action={formAction} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <label htmlFor="src-url" className="sr-only">{t.addLabel}</label>
        <input id="src-url" name="url" required maxLength={500} placeholder={t.addPh}
          className={`${field} min-w-0 flex-1 basis-72`} />
        <label htmlFor="src-cat" className="sr-only">{t.category}</label>
        <select id="src-cat" name="category" required defaultValue="" className={field}>
          <option value="" disabled>{t.categoryPick}</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <label htmlFor="src-name" className="sr-only">{t.nameLabel}</label>
        <input id="src-name" name="name" maxLength={80} placeholder={t.namePh} className={`${field} w-40`} />
        <button type="submit" disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60">
          {pending ? t.checking : t.addSource}
        </button>
      </div>
      <p aria-live="polite" className={`text-sm ${state?.error ? "text-err" : "text-ok"}`}>
        {state?.error ?? state?.ok ?? <span className="text-ink-3">{t.addHint}</span>}
      </p>
    </form>
  );
}

export function PrefsForm({ action, children, lang }: { action: (p: ActionState, f: FormData) => Promise<ActionState>; children: React.ReactNode; lang: Lang }) {
  const t = tr(lang).settings;
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-5">
      {children}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60">
          {pending ? tr(lang).watch.saving : t.savePrefs}
        </button>
        <p aria-live="polite" className={`text-sm ${state?.error ? "text-err" : "text-ok"}`}>{state?.error ?? state?.ok}</p>
      </div>
    </form>
  );
}
