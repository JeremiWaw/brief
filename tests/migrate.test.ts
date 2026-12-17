import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const sql = (f: string) => fs.readFileSync(path.join(process.cwd(), "db", "migrations", f), "utf8");

describe("migration 0002 on existing data", () => {
  it("moves Startups to Business, retires Career, de-duplicates watches and turns priority topics into boosted watches", async () => {
    const pg = await PGlite.create();
    await pg.exec(sql("0001_init.sql"));
    await pg.exec(`
      insert into categories(slug, name, sort_order, default_cooldown_minutes) values
        ('world','World',0,120),('startups','Startups & Business',1,360),('career','Career',2,720);
      insert into users(id, email) values ('00000000-0000-0000-0000-000000000001', 'o@test');
      insert into user_preferences(owner_id, priority_topics, category_interest, category_cooldowns)
        values ('00000000-0000-0000-0000-000000000001', '{Warsaw,Nvidia}', '{"startups":2,"career":0}', '{"startups":60}');
      insert into sources(id, owner_id, name, category_slug, adapter) values
        ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000001', 'Y Combinator Blog', 'startups', 'rss'),
        ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000001', 'Devpost', 'career', 'unsupported'),
        ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000001', 'Watch: Hackathons', 'career', 'google_news');
      insert into articles(owner_id, source_id, external_id, url, canonical_url, title, category_slug, sort_at, story_key, search_text) values
        ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'x', 'https://a', 'https://a', 'YC news', 'startups', now(), gen_random_uuid(), 'yc');
      insert into watchlist_items(owner_id, name, kind, terms, created_at) values
        ('00000000-0000-0000-0000-000000000001', 'Trump', 'topic', '{Trump}', now() - interval '2 days'),
        ('00000000-0000-0000-0000-000000000001', 'Trump', 'topic', '{Trump}', now() - interval '1 day'),
        ('00000000-0000-0000-0000-000000000001', 'trump ', 'topic', '{Trump}', now()),
        ('00000000-0000-0000-0000-000000000001', 'Nvidia', 'company', '{nvidia}', now());
    `);
    await pg.exec(sql("0002_categories_language_recaps.sql"));

    const cats = (await pg.query<{ slug: string }>(`select slug from categories order by slug`)).rows.map((r) => r.slug);
    expect(cats).toEqual(["business", "music", "sports", "world"]);
    const srcs = (await pg.query<{ name: string; category_slug: string }>(`select name, category_slug from sources order by name`)).rows;
    expect(srcs).toEqual([{ name: "Watch: Hackathons", category_slug: "world" }, { name: "Y Combinator Blog", category_slug: "business" }]);
    expect((await pg.query<{ category_slug: string }>(`select category_slug from articles`)).rows[0].category_slug).toBe("business");

    const watches = (await pg.query<{ name: string; boost: boolean; kind: string }>(`select name, boost, kind from watchlist_items order by name`)).rows;
    expect(watches).toEqual([
      { name: "Nvidia", boost: true, kind: "company" },
      { name: "Trump", boost: false, kind: "topic" },
      { name: "Warsaw", boost: true, kind: "topic" },
    ]);
    const prefs = (await pg.query<{ language: string; category_interest: Record<string, number>; category_cooldowns: Record<string, number> }>(
      `select language, category_interest, category_cooldowns from user_preferences`)).rows[0];
    expect(prefs.language).toBe("pl");
    expect(prefs.category_interest).toEqual({ business: 2 });
    expect(prefs.category_cooldowns).toEqual({ business: 60 });
    await pg.close();
  });
});

describe("migration 0005 on existing data", () => {
  it("keeps sources, follows and preferences, drops old tables and columns, and trims articles to three days", async () => {
    const pg = await PGlite.create();
    for (const f of ["0001_init.sql", "0002_categories_language_recaps.sql", "0003_session_binding.sql", "0004_fold_culture.sql"]) await pg.exec(sql(f));
    const owner = "00000000-0000-0000-0000-000000000001";
    await pg.exec(`
      insert into categories(slug, name, sort_order, default_cooldown_minutes) values ('world','World',0,120);
      insert into users(id, email) values ('${owner}', 'o@test');
      insert into user_preferences(owner_id, view_mode, only_my_language, category_interest) values ('${owner}', 'list', true, '{"world":2}');
      insert into sources(id, owner_id, name, category_slug, adapter, subtopic) values
        ('00000000-0000-0000-0000-00000000000a', '${owner}', 'Wire', 'world', 'rss', 'nba'),
        ('00000000-0000-0000-0000-00000000000b', '${owner}', 'Watch: Legia', 'world', 'google_news', null);
      insert into articles(id, owner_id, source_id, external_id, url, canonical_url, title, image_url, author, category_slug, published_at, sort_at, story_key, search_text) values
        ('00000000-0000-0000-0000-0000000000a1', '${owner}', '00000000-0000-0000-0000-00000000000a', 'old', 'https://a/old', 'https://a/old', 'Old', null, 'Jan', 'world', now() - interval '5 days', now() - interval '5 days', gen_random_uuid(), 'old'),
        ('00000000-0000-0000-0000-0000000000a2', '${owner}', '00000000-0000-0000-0000-00000000000a', 'new', 'https://a/new', 'https://a/new', 'New', 'https://img', 'Jan', 'world', now(), now(), gen_random_uuid(), 'new'),
        ('00000000-0000-0000-0000-0000000000a3', '${owner}', '00000000-0000-0000-0000-00000000000b', 'gn', 'https://g/1', 'https://g/1', 'Legia wins', null, 'Sport.pl', 'world', now(), now(), gen_random_uuid(), 'legia');
      insert into article_feedback(owner_id, article_id, value) values ('${owner}', '00000000-0000-0000-0000-0000000000a2', 1);
      insert into daily_briefs(owner_id, brief_date, input_hash, mode, content) values ('${owner}', current_date, 'h', 'ai', '{}');
      insert into watchlist_items(owner_id, name, name_key, kind, terms, boost) values ('${owner}', 'Legia', 'legia', 'topic', '{Legia}', true);
    `);
    await pg.exec(sql("0005_editions.sql"));

    const tables = (await pg.query<{ t: string }>(`select table_name t from information_schema.tables where table_schema = 'public' order by 1`)).rows.map((r) => r.t);
    expect(tables).toContain("editions");
    expect(tables.some((t) => ["article_feedback", "article_enrichments", "daily_briefs"].includes(t))).toBe(false);
    const columns = async (table: string) =>
      (await pg.query<{ c: string }>(`select column_name c from information_schema.columns where table_name = $1`, [table])).rows.map((r) => r.c);
    for (const c of ["image_url", "search_text", "published_at", "fetched_at", "author"]) expect(await columns("articles")).not.toContain(c);
    for (const c of ["view_mode", "only_my_language"]) expect(await columns("user_preferences")).not.toContain(c);
    for (const c of ["kind", "boost"]) expect(await columns("watchlist_items")).not.toContain(c);
    expect(await columns("sources")).not.toContain("subtopic");

    const sources = (await pg.query<{ name: string; role: string; perspective: string | null }>(`select name, role, perspective from sources order by name`)).rows;
    expect(sources).toEqual([{ name: "Watch: Legia", role: "news", perspective: null }, { name: "Wire", role: "news", perspective: null }]);
    const articles = (await pg.query<{ external_id: string; publisher: string | null }>(`select external_id, publisher from articles order by external_id`)).rows;
    expect(articles).toEqual([{ external_id: "gn", publisher: "Sport.pl" }, { external_id: "new", publisher: null }]);
    const prefs = (await pg.query<{ commentary: object; category_interest: object }>(`select commentary, category_interest from user_preferences`)).rows[0];
    expect(prefs).toEqual({ commentary: {}, category_interest: { world: 2 } });
    expect((await pg.query<{ name: string }>(`select name from watchlist_items`)).rows).toEqual([{ name: "Legia" }]);

    const insert = (mode: string) =>
      pg.query(`insert into editions(owner_id, period, edition_date, language, mode, input_hash, content) values ($1, 'day', current_date, 'pl', $2, 'h', '{}')`, [owner, mode]);
    await insert("ai");
    await insert("failed");
    await expect(insert("ai")).rejects.toThrow(/duplicate key/);
    await expect(insert("draft")).rejects.toThrow(/check constraint/);
    await expect(pg.exec(`update sources set role = 'opinion'`)).rejects.toThrow(/check constraint/);
    await pg.close();
  });
});
