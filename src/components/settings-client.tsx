"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ActionState } from "@/app/(app)/actions";
import type { Category } from "@/lib/types";
import { applyTheme } from "./theme-sync";

export function ThemePicker({ current, save }: { current: "system" | "light" | "dark"; save?: (t: string) => Promise<void> }) {
  const [value, setValue] = useState(current);
  const [, start] = useTransition();
  const opts = [
    { v: "system", label: "System", icon: <Monitor size={15} aria-hidden /> },
    { v: "light", label: "Light", icon: <Sun size={15} aria-hidden /> },
    { v: "dark", label: "Dark", icon: <Moon size={15} aria-hidden /> },
  ] as const;
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-lg border border-rule p-0.5">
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

export function AddSourceForm({ action, categories }: { action: (p: ActionState, f: FormData) => Promise<ActionState>; categories: Category[] }) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const field = "rounded-lg border border-rule bg-surface px-3 py-2 text-sm";
  return (
    <form ref={ref} action={formAction} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <label htmlFor="src-url" className="sr-only">Website, feed, YouTube channel, GitHub repo or Steam app</label>
        <input id="src-url" name="url" required maxLength={500} placeholder="https://example.com, owner/repo, youtube.com/@channel, store.steampowered.com/app/730"
          className={`${field} min-w-0 flex-1 basis-72`} />
        <label htmlFor="src-cat" className="sr-only">Category</label>
        <select id="src-cat" name="category" required defaultValue="" className={field}>
          <option value="" disabled>Category…</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <label htmlFor="src-name" className="sr-only">Display name (optional)</label>
        <input id="src-name" name="name" maxLength={80} placeholder="Name (optional)" className={`${field} w-40`} />
        <button type="submit" disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60">
          {pending ? "Checking…" : "Add source"}
        </button>
      </div>
      <p aria-live="polite" className={`text-sm ${state?.error ? "text-err" : "text-ok"}`}>
        {state?.error ?? state?.ok ?? <span className="text-ink-3">Brief looks for an RSS/Atom feed (including page autodiscovery) and validates it before saving.</span>}
      </p>
    </form>
  );
}

export function PrefsForm({ action, children }: { action: (p: ActionState, f: FormData) => Promise<ActionState>; children: React.ReactNode }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-5">
      {children}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60">
          {pending ? "Saving…" : "Save preferences"}
        </button>
        <p aria-live="polite" className={`text-sm ${state?.error ? "text-err" : "text-ok"}`}>{state?.error ?? state?.ok}</p>
      </div>
    </form>
  );
}
