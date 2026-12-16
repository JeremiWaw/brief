import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type * as DbMod from "@/lib/db";

// Minimal stand-ins for Next's request APIs: one cookie jar, fixed client IP.
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
  headers: async () => new Headers({ "x-real-ip": "203.0.113.7", "user-agent": "vitest" }),
}));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`redirect ${u}`); } }));

let pg: PGlite;
let server: PGLiteSocketServer;
let db: typeof DbMod;
const PASS = "a long owner passphrase";

beforeAll(async () => {
  pg = await PGlite.create();
  server = new PGLiteSocketServer({ db: pg, port: 54379, host: "127.0.0.1" });
  await server.start();
  process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:54379/postgres";
  const { hashPassword } = await import("@/lib/auth/password");
  process.env.BRIEF_OWNER_EMAIL = "Owner@Example.com";
  process.env.BRIEF_OWNER_PASSWORD_HASH = hashPassword(PASS);
  db = await import("@/lib/db");
});

afterAll(async () => {
  await db?.closeDb();
  await server?.stop();
  await pg?.close();
});

describe("owner sign-in", () => {
  it("rejects wrong credentials with one generic error and accepts the owner (email case-insensitive)", async () => {
    const { login, getSession } = await import("@/lib/auth/session");
    expect(await login("owner@example.com", "wrong passphrase!!")).toEqual({ ok: false, error: "invalid" });
    expect(await login("someone@else.com", PASS)).toEqual({ ok: false, error: "invalid" });
    const res = await login("OWNER@example.com ", PASS);
    expect(res.ok).toBe(true);
    const user = await getSession();
    expect(user?.email).toBe("owner@example.com");
    // Only a hash of the token is stored.
    const token = [...jar.values()][0];
    const row = await db.one<{ token_hash: string }>(`select token_hash from sessions`);
    expect(row!.token_hash).not.toBe(token);
  });

  it("a forged or unknown token is not a session", async () => {
    const { getSession, SESSION_COOKIE } = await import("@/lib/auth/session");
    const real = jar.get(SESSION_COOKIE)!;
    jar.set(SESSION_COOKIE, "forged-token-value");
    expect(await getSession()).toBeNull();
    jar.set(SESSION_COOKIE, real);
  });

  it("changing the owner password hash signs out every existing session", async () => {
    const { getSession } = await import("@/lib/auth/session");
    const { hashPassword } = await import("@/lib/auth/password");
    expect(await getSession()).not.toBeNull();
    const before = process.env.BRIEF_OWNER_PASSWORD_HASH;
    process.env.BRIEF_OWNER_PASSWORD_HASH = hashPassword("a brand new passphrase");
    expect(await getSession()).toBeNull();
    process.env.BRIEF_OWNER_PASSWORD_HASH = before;
  });

  it("changing the owner email revokes access too", async () => {
    const { getSession } = await import("@/lib/auth/session");
    process.env.BRIEF_OWNER_EMAIL = "new-owner@example.com";
    expect(await getSession()).toBeNull();
    process.env.BRIEF_OWNER_EMAIL = "owner@example.com";
  });

  it("a new owner email keeps the existing owner's account and data", async () => {
    const { login } = await import("@/lib/auth/session");
    const before = await db.one<{ id: string }>(`select id from users`);
    process.env.BRIEF_OWNER_EMAIL = "renamed@example.com";
    expect((await login("renamed@example.com", PASS)).ok).toBe(true);
    const after = await db.query<{ id: string; email: string }>(`select id, email from users`);
    expect(after).toEqual([{ id: before!.id, email: "renamed@example.com" }]);
    process.env.BRIEF_OWNER_EMAIL = "owner@example.com";
    expect((await login("owner@example.com", PASS)).ok).toBe(true);
  });

  it("logout deletes the server-side session", async () => {
    const { logout, getSession } = await import("@/lib/auth/session");
    const count = async () => (await db.one<{ n: number }>(`select count(*)::int n from sessions`))!.n;
    const before = await count();
    await logout();
    expect(await getSession()).toBeNull();
    expect(await count()).toBe(before - 1); // only this device's session
  });

  it("rate-limits repeated failures per client IP", async () => {
    const { login } = await import("@/lib/auth/session");
    for (let i = 0; i < 8; i++) await login("owner@example.com", "wrong passphrase!!");
    const last = await login("owner@example.com", PASS);
    expect(last).toEqual({ ok: false, error: "rate_limited" }); // even the right password is refused while limited
  });
});
