import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type * as DbMod from "@/lib/db";

let pg: PGlite;
let server: PGLiteSocketServer;
let db: typeof DbMod;
let ownerA: string;
let ownerB: string;
const PORT = 30377;

beforeAll(async () => {
  pg = await PGlite.create();
  await pg.exec(`create role anon nologin; create role authenticated nologin;
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  server = new PGLiteSocketServer({ db: pg, port: PORT, host: "127.0.0.1" });
  await server.start();
  process.env.DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`;
  db = await import("@/lib/db");
  const { seedOwner } = await import("@/lib/seed");
  ownerA = (await db.one<{ id: string }>(`insert into users(email) values ('a@test') returning id`))!.id;
  ownerB = (await db.one<{ id: string }>(`insert into users(email) values ('b@test') returning id`))!.id;
  await seedOwner(ownerA);
  await seedOwner(ownerA);
  await seedOwner(ownerB);
});

afterAll(async () => {
  await db?.closeDb();
  await server?.stop();
  await pg?.close();
});

describe("schema & seed", () => {
  it("seeds the catalog once per owner", async () => {
    const r = await db.one<{ n: number }>(`select count(*)::int n from sources where owner_id = $1`, [ownerA]);
    const { SOURCE_CATALOG } = await import("@/lib/catalog");
    expect(r!.n).toBe(SOURCE_CATALOG.length);
  });
  it("keeps unsupported sources visible but disabled", async () => {
    const r = await db.query<{ enabled: boolean; feed_url: string | null }>(`select enabled, feed_url from sources where owner_id = $1 and status <> 'active'`, [ownerA]);
    expect(r.length).toBeGreaterThan(3);
    expect(r.every((s) => !s.enabled && s.feed_url === null)).toBe(true);
  });
});

describe("Supabase API roles are denied", () => {
  it.each(["anon", "authenticated"])("%s cannot read or write private tables", async (role) => {
    for (const table of ["articles", "sources", "sessions", "users", "user_preferences", "watchlist_items", "editions"]) {
      await pg.exec(`set role ${role}`);
      try {
        await expect(pg.query(`select * from ${table} limit 1`)).rejects.toThrow(/permission denied/);
        await expect(pg.query(`delete from ${table}`)).rejects.toThrow(/permission denied/);
      } finally {
        await pg.exec("reset role");
      }
    }
  });
  it("RLS still hides rows even if a grant is added later", async () => {
    await pg.exec(`grant select on sources to anon; set role anon`);
    try {
      const res = await pg.query<{ n: number }>(`select count(*)::int n from sources`);
      expect(res.rows[0].n).toBe(0);
    } finally {
      await pg.exec(`reset role; revoke select on sources from anon`);
    }
    expect((await pg.query<{ n: number }>(`select count(*)::int n from sources`)).rows[0].n).toBeGreaterThan(0);
  });
});

describe("refresh leases", () => {
  it("only one concurrent caller wins a source lease; cooldown blocks re-lease", async () => {
    const { tryLease } = await import("@/lib/ingest/refresh");
    const s = (await db.one<{ id: string }>(`select id from sources where owner_id = $1 and status = 'active' limit 1`, [ownerA]))!;
    const results = await Promise.all([tryLease(ownerA, s.id, "t1", 120), tryLease(ownerA, s.id, "t2", 120)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    await db.query(`update sources set lease_until = null where id = $1`, [s.id]);
    expect(await tryLease(ownerA, s.id, "t3", 120)).toBe(false);
    expect(await tryLease(ownerB, s.id, "t4", 0)).toBe(false);
    expect(await tryLease(ownerA, s.id, "t5", 0)).toBe(true);
  });
});

describe("owner isolation and retention", () => {
  it("loads only the owner's articles with source role and perspective, and cleans up old articles and editions on refresh", async () => {
    const src = (await db.one<{ id: string }>(`select id from sources where owner_id = $1 and status = 'active' limit 1`, [ownerA]))!;
    await db.query(`update sources set role = 'commentary', perspective = 'expert' where id = $1`, [src.id]);
    const ins = `insert into articles(owner_id, source_id, external_id, url, canonical_url, title, category_slug, sort_at, story_key)
      values ($1, $2, $3, $4, $4, $5, 'ai', now() - make_interval(hours => $6), gen_random_uuid())`;
    await db.query(ins, [ownerA, src.id, "old", "https://x.test/old", "Very old story", 4 * 24]);
    await db.query(ins, [ownerA, src.id, "new", "https://x.test/new", "Fresh story", 2]);
    const { loadArticles } = await import("@/lib/edition/store");
    const week = { start: new Date(Date.now() - 7 * 86_400_000), end: new Date() };
    const mine = await loadArticles(ownerA, week);
    expect(mine.map((a) => a.title).sort()).toEqual(["Fresh story", "Very old story"]);
    expect(mine[0]).toMatchObject({ sourceRole: "commentary", perspective: "expert" });
    expect(await loadArticles(ownerB, week)).toEqual([]);

    const ed = `insert into editions(owner_id, period, edition_date, language, mode, input_hash, content) values ($1, 'day', current_date - $2::int, 'pl', 'ai', 'h', '{}')`;
    await db.query(ed, [ownerA, 61]);
    await db.query(ed, [ownerA, 59]);

    await db.query(`update sources set enabled = false where owner_id = $1`, [ownerA]);
    const { refreshStep } = await import("@/lib/ingest/refresh");
    const r = await refreshStep(ownerA, "manual");
    expect(r.results).toHaveLength(0);
    const left = await db.query<{ external_id: string }>(`select external_id from articles where owner_id = $1`, [ownerA]);
    expect(left.map((x) => x.external_id)).toEqual(["new"]);
    const editions = await db.query<{ age: number }>(`select current_date - edition_date age from editions where owner_id = $1`, [ownerA]);
    expect(editions.map((e) => e.age)).toEqual([59]);
  });

  it("allows one follow per normalized name per owner", async () => {
    await db.query(`insert into watchlist_items(owner_id, name, name_key, terms) values ($1, 'Łódź', 'lodz', '{lodz}')`, [ownerA]);
    await expect(db.query(`insert into watchlist_items(owner_id, name, name_key, terms) values ($1, 'lodz', 'lodz', '{lodz}')`, [ownerA])).rejects.toThrow(/duplicate key/);
    await db.query(`insert into watchlist_items(owner_id, name, name_key, terms) values ($1, 'lodz', 'lodz', '{lodz}')`, [ownerB]);
    const repo = await import("@/lib/repo");
    expect((await repo.listWatchlist(ownerA)).map((w) => w.name)).toEqual(["Łódź"]);
  });
});

describe("catalog sync", () => {
  it("adds entries newer than the owner's catalog version exactly once", async () => {
    const { syncCatalog } = await import("@/lib/seed");
    const { SOURCE_CATALOG } = await import("@/lib/catalog");
    const added = SOURCE_CATALOG.filter((s) => (s.since ?? 1) > 1);
    expect(added.length).toBeGreaterThan(10);
    await db.query(`update user_preferences set catalog_version = 1 where owner_id = $1`, [ownerB]);
    await db.query(`delete from sources where owner_id = $1 and name = any($2::text[])`, [ownerB, added.map((s) => s.name)]);
    await syncCatalog(ownerB);
    const n = async () => (await db.one<{ n: number }>(`select count(*)::int n from sources where owner_id = $1 and name = any($2::text[])`, [ownerB, added.map((s) => s.name)]))!.n;
    expect(await n()).toBe(added.length);
    await db.query(`delete from sources where owner_id = $1 and name = $2`, [ownerB, added[0].name]);
    await syncCatalog(ownerB);
    expect(await n()).toBe(added.length - 1);
    const commentary = await db.one<{ role: string; perspective: string }>(`select role, perspective from sources where owner_id = $1 and name = 'Weszło'`, [ownerA]);
    expect(commentary).toEqual({ role: "commentary", perspective: "expert" });
  });
});
