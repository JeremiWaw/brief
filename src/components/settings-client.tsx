"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ActionState } from "@/app/(app)/actions";
import type { Preferences } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { applyTheme } from "./theme-sync";

type FormAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

const SEGMENT = "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm";

export function ActionForm({ action, submit, pendingLabel, resetOnOk = false, className, children }: {
  action?: FormAction;
  submit: string;
  pendingLabel: string;
  resetOnOk?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  if (!action) {
    return (
      <fieldset disabled className={className}>
        {children}
      </fieldset>
    );
  }
  return <LiveForm action={action} submit={submit} pendingLabel={pendingLabel} resetOnOk={resetOnOk} className={className}>{children}</LiveForm>;
}

function LiveForm({ action, submit, pendingLabel, resetOnOk, className, children }: {
  action: FormAction;
  submit: string;
  pendingLabel: string;
  resetOnOk: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [, startSubmit] = useTransition();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startSubmit(() => formAction(data));
  };
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnOk && state?.ok) ref.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form ref={ref} onSubmit={onSubmit} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-60">
          {pending ? pendingLabel : submit}
        </button>
        <p aria-live="polite" className={`text-sm ${state?.error ? "text-err" : "text-ok"}`}>{state?.error ?? state?.ok}</p>
      </div>
    </form>
  );
}

export function LanguagePicker({ lang, save }: { lang: Lang; save?: (l: string) => Promise<void> }) {
  const t = tr(lang).settings;
  const router = useRouter();
  const [pending, start] = useTransition();
  const options = [
    { value: "pl", label: "Polski" },
    { value: "en", label: "English" },
  ] as const;
  return (
    <div role="radiogroup" aria-label={t.language} className={`inline-flex rounded-lg border border-rule p-0.5 ${pending ? "opacity-70" : ""}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          lang={o.value}
          aria-checked={lang === o.value}
          disabled={!save}
          onClick={() => {
            if (!save || o.value === lang) return;
            document.documentElement.lang = o.value;
            start(async () => {
              await save(o.value);
              router.refresh();
            });
          }}
          className={`${SEGMENT} ${lang === o.value ? "bg-surface-2 font-semibold" : "text-ink-2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ThemePicker({ current, lang, save }: { current: Preferences["theme"]; lang: Lang; save?: (t: string) => Promise<void> }) {
  const t = tr(lang).settings;
  const [value, setValue] = useState(current);
  const [, start] = useTransition();
  const options = [
    { value: "system", label: t.system, Icon: Monitor },
    { value: "light", label: t.light, Icon: Sun },
    { value: "dark", label: t.dark, Icon: Moon },
  ] as const;
  return (
    <div role="radiogroup" aria-label={t.theme} className="inline-flex rounded-lg border border-rule p-0.5">
      {options.map(({ value: v, label, Icon }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => {
            setValue(v);
            applyTheme(v);
            if (save) start(() => save(v));
          }}
          className={`${SEGMENT} ${value === v ? "bg-surface-2 font-semibold" : "text-ink-2"}`}
        >
          <Icon size={15} aria-hidden /> {label}
        </button>
      ))}
    </div>
  );
}
