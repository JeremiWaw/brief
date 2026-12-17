import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type * as DbMod from "@/lib/db";
import { CATALOG_VERSION, CATEGORIES, PERSPECTIVES, SOURCE_CATALOG } from "@/lib/catalog";
import { feedUrlFor } from "@/lib/feeds/adapters";

const PORT = 54380;
const supported = SOURCE_CATALOG.flatMap((s) => (s.adapter === "unsupported" ? [] : [{ ...s, feedUrl: feedUrlFor(s.adapter, s.config) }]));
const commentary = SOURCE_CATALOG.filter((s) => s.role === "commentary");

describe("source catalog", () => {
  it("has unique names and feed URLs", () => {
    const names = SOURCE_CATALOG.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    const urls = supported.map((s) => s.feedUrl);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("uses only known categories and https feeds", () => {
    const slugs = new Set(CATEGORIES.map((c) => c.slug));
    for (const s of SOURCE_CATALOG) expect(slugs.has(s.category), s.name).toBe(true);
    for (const s of supported) expect(new URL(s.feedUrl).protocol, s.name).toBe("https:");
  });

  it("labels every commentary source with a known perspective and no news source with one", () => {
    expect(commentary.length).toBeGreaterThan(0);
    for (const s of SOURCE_CATALOG) {
      if (s.role === "commentary") expect(PERSPECTIVES, s.name).toContain(s.perspective);
      else expect(s.perspective, s.name).toBeUndefined();
    }
  });

  it("offers both sides wherever political commentary exists", () => {
    for (const category of ["poland", "world"]) {
      const sides = new Set(commentary.filter((s) => s.category === category).map((s) => s.perspective));
      expect(sides.has("left") && sides.has("right"), category).toBe(true);
    }
  });

  it("introduces entries at or below the current catalog version", () => {
    for (const s of SOURCE_CATALOG) {
      expect(s.since ?? 1, s.name).toBeGreaterThanOrEqual(1);
      expect(s.since ?? 1, s.name).toBeLessThanOrEqual(CATALOG_VERSION);
    }
    expect(SOURCE_CATALOG.some((s) => s.since === CATALOG_VERSION)).toBe(true);
  });

  it("does not enable unsupported entries", () => {
    for (const s of SOURCE_CATALOG.filter((x) => x.adapter === "unsupported")) {
      expect(s.config, s.name).toBeUndefined();
      expect(s.status === "unsupported" || s.status === "needs_config", s.name).toBe(true);
    }
  });
});

describe("catalog seeding", () => {
  let pg: PGlite;
  let server: PGLiteSocketServer;
  let db: typeof DbMod;

  beforeAll(async () => {
    pg = await PGlite.create();
    server = new PGLiteSocketServer({ db: pg, port: PORT, host: "127.0.0.1" });
    await server.start();
    process.env.DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`;
    db = await import("@/lib/db");
  });

  afterAll(async () => {
    await db?.closeDb();
    await server?.stop();
    await pg?.close();
  });

  const newOwner = async (email: string) => (await db.one<{ id: string }>(`insert into users(email) values ($1) returning id`, [email]))!.id;

  it("stores role and perspective for a new owner", async () => {
    const { seedOwner } = await import("@/lib/seed");
    const owner = await newOwner("new@test");
    await seedOwner(owner);
    const rows = await db.query<{ name: string; role: string; perspective: string | null; enabled: boolean }>(
      `select name, role, perspective, enabled from sources where owner_id = $1`,
      [owner],
    );
    expect(rows).toHaveLength(SOURCE_CATALOG.length);
    const byName = new Map(rows.map((r) => [r.name, r]));
    for (const s of SOURCE_CATALOG) {
      const row = byName.get(s.name);
      expect(row?.role, s.name).toBe(s.role ?? "news");
      expect(row?.perspective, s.name).toBe(s.perspective ?? null);
      expect(row?.enabled, s.name).toBe(s.adapter !== "unsupported" && (s.enabled ?? true));
    }
  });

  it("adds the newest entries to an existing owner exactly once", async () => {
    const { seedOwner, syncCatalog } = await import("@/lib/seed");
    const owner = await newOwner("old@test");
    await seedOwner(owner);
    const fresh = SOURCE_CATALOG.filter((s) => s.since === CATALOG_VERSION).map((s) => s.name);
    await db.query(`update user_preferences set catalog_version = $2 where owner_id = $1`, [owner, CATALOG_VERSION - 1]);
    await db.query(`delete from sources where owner_id = $1 and name = any($2::text[])`, [owner, fresh]);
    const count = async () =>
      (await db.one<{ n: number }>(`select count(*)::int n from sources where owner_id = $1 and name = any($2::text[])`, [owner, fresh]))!.n;
    await syncCatalog(owner);
    expect(await count()).toBe(fresh.length);
    await db.query(`delete from sources where owner_id = $1 and name = $2`, [owner, fresh[0]]);
    await seedOwner(owner);
    expect(await count()).toBe(fresh.length - 1);
  });
});
