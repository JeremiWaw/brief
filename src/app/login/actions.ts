"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { login, logout } from "@/lib/auth/session";
import { getPreferences } from "@/lib/repo";
import { currentLang } from "@/lib/i18n-server";
import { LANG_COOKIE, tr } from "@/lib/i18n";

export async function loginAction(_prev: { error: string; email?: string } | null, form: FormData): Promise<{ error: string; email?: string } | null> {
  const t = tr(await currentLang()).login;
  const email = String(form.get("email") ?? "").slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 1024);
  if (!email || !password) return { error: t.errMissing, email };
  const res = await login(email, password);
  if (!res.ok) {
    const messages = { not_configured: t.errConfig, rate_limited: t.errRate, invalid: t.errInvalid, session: t.errSession };
    return { error: messages[res.error], email };
  }
  // Remember the owner's language on this device so the sign-in page matches it next time.
  const { language } = await getPreferences(res.userId);
  (await cookies()).set(LANG_COOKIE, language, { path: "/", sameSite: "lax", maxAge: 400 * 86400, secure: process.env.NODE_ENV === "production" });
  redirect("/");
}

export async function logoutAction() {
  await logout();
  redirect("/login");
}
