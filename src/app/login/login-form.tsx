"use client";

import { useActionState } from "react";
import { tr, type Lang } from "@/lib/i18n";
import { loginAction } from "./actions";

export function LoginForm({ lang }: { lang: Lang }) {
  const [state, action, pending] = useActionState(loginAction, null);
  const t = tr(lang).login;
  return (
    <form action={action} className="mt-8 space-y-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">{t.email}</label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={state?.email} key={state?.email ?? "e"}
          className="w-full rounded-lg border border-rule bg-surface px-3 py-2.5" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">{t.password}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          className="w-full rounded-lg border border-rule bg-surface px-3 py-2.5" />
      </div>
      {state?.error ? <p role="alert" id="login-error" className="text-sm text-err">{state.error}</p> : null}
      <button type="submit" disabled={pending}
        className="w-full rounded-lg bg-ink px-4 py-2.5 font-semibold text-bg disabled:opacity-60">
        {pending ? t.signingIn : t.signIn}
      </button>
    </form>
  );
}
