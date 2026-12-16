import "server-only";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { one, query } from "../db";
import { sha256, timingSafeEqualStr, verifyPassword } from "./password";
import { seedOwner } from "../seed";

export { SESSION_COOKIE } from "./cookie";
import { SESSION_COOKIE } from "./cookie";
const SESSION_DAYS = 30;

export type SessionUser = { id: string; email: string };

function ownerConfig() {
  const email = process.env.BRIEF_OWNER_EMAIL?.trim().toLowerCase();
  const hash = process.env.BRIEF_OWNER_PASSWORD_HASH?.trim();
  if (!email || !hash) return null;
  return { email, hash };
}

/** On Vercel both headers are set by the platform from the connecting client (not trusted from the request). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "local").trim().slice(0, 64);
}

/** Fingerprint of the configured owner credentials; sessions only count while it matches (password change = sign-out everywhere). */
function credentialFingerprint(cfg: { email: string; hash: string }): string {
  return sha256(`${cfg.email}\n${cfg.hash}`).slice(0, 32);
}

/** Fixed-window limiter stored in Postgres. Returns false when limit exceeded. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const row = await one<{ count: number }>(
    `insert into rate_limits(key, window_start, count) values ($1, now(), 1)
     on conflict (key) do update set
       count = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.count + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end
     returning count`,
    [key, windowSeconds],
  );
  return (row?.count ?? 0) <= limit;
}

export type LoginError = "not_configured" | "rate_limited" | "invalid" | "session";
export type LoginResult = { ok: true; userId: string } | { ok: false; error: LoginError };

export async function login(emailRaw: string, password: string): Promise<LoginResult> {
  const cfg = ownerConfig();
  if (!cfg) return { ok: false, error: "not_configured" };
  const ip = await clientIp();
  const ipOk = await rateLimit(`login:ip:${ip}`, 8, 15 * 60);
  const globalOk = await rateLimit(`login:global`, 30, 15 * 60);
  if (!ipOk || !globalOk) return { ok: false, error: "rate_limited" };

  const email = emailRaw.trim().toLowerCase();
  // Always run the hash to keep timing uniform regardless of email match.
  const passOk = verifyPassword(password, cfg.hash);
  const emailOk = timingSafeEqualStr(email, cfg.email);
  if (!passOk || !emailOk) return { ok: false, error: "invalid" };

  // Single-owner app: if BRIEF_OWNER_EMAIL was changed, the one existing owner account takes the new address and keeps
  // its preferences, watchlist and stories. (Only the configured owner can reach this point.)
  const user =
    (await one<{ id: string }>(
      `update users set email = $1 where email <> $1 and (select count(*) from users) = 1
         and not exists (select 1 from users where email = $1) returning id`,
      [email],
    )) ??
    (await one<{ id: string }>(
      `insert into users(email) values ($1) on conflict (email) do update set email = excluded.email returning id`,
      [email],
    ));
  if (!user) return { ok: false, error: "session" };
  await seedOwner(user.id);

  const token = crypto.randomBytes(32).toString("base64url");
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await query(
    `insert into sessions(token_hash, user_id, expires_at, user_agent, credential_fp) values ($1, $2, now() + make_interval(days => $3), $4, $5)`,
    [sha256(token), user.id, SESSION_DAYS, ua, credentialFingerprint(cfg)],
  );
  await query(`delete from rate_limits where key = $1`, [`login:ip:${ip}`]);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  return { ok: true, userId: user.id };
}

export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const cfg = ownerConfig();
  if (!cfg) return null;
  const row = await one<SessionUser>(
    `select u.id, u.email from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now() and s.credential_fp = $2`,
    [sha256(token), credentialFingerprint(cfg)],
  );
  // Server-side allowlist: a session only counts while its user is still the configured owner.
  if (!row || row.email !== cfg.email) return null;
  return { id: row.id, email: row.email };
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect("/login");
  return u;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query(`delete from sessions where token_hash = $1`, [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}

/** For route handlers: reject cross-origin state-changing requests (defense in depth with SameSite=Lax). */
export async function assertSameOrigin(req: Request): Promise<boolean> {
  const origin = req.headers.get("origin");
  if (!origin) return req.method === "GET";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
