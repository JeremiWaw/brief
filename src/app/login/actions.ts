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
  let res: Awaited<ReturnType<typeof login>>;
  try {
    // A misconfigured database must fail visibly, not leave the form spinning until the platform timeout.
    res = await Promise.race([
      login(email, password),
      new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "TIMEOUT" })), 20_000)),
    ]);
  } catch (e) {
    console.error("login failed:", dbErrorKind(e), (e as Error).message);
    return { error: t.errDatabase(dbErrorKind(e)), email };
  }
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

/** Coarse, secret-free category of a database failure, shown to help fix the deployment configuration. */
function dbErrorKind(e: unknown): string {
  const err = e as { code?: string; message?: string };
  const code = err?.code ?? "";
  const msg = err?.message ?? "";
  if (code === "TIMEOUT" || code === "QUERY_TIMEOUT") return "connected but no answer within 20 s";
  if (/EMAXCONNSESSION|max clients reached/i.test(msg)) return "too many connections — use the transaction pooler, port 6543";
  if (code === "CONNECT_TIMEOUT" || code === "ETIMEDOUT") return "connection timeout";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "host not found";
  if (code === "ECONNREFUSED") return "connection refused";
  if (code === "28P01" || /password authentication/i.test(msg)) return "wrong database password";
  if (code === "XX000" && /tenant|user not found/i.test(msg)) return "wrong pooler user (should be postgres.<project-ref>)";
  if (/DATABASE_URL is not set/.test(msg)) return "DATABASE_URL missing";
  if (/Invalid URL|invalid url/i.test(msg)) return "DATABASE_URL malformed";
  return code || "unknown";
}
