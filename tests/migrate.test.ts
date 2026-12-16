import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const sql = (f: string) => fs.readFileSync(path.join(process.cwd(), "db", "migrations", f), "utf8");

/** Migration 0002 runs on the owner's existing database, so it is tested against data shaped like the old schema. */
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
      { name: "Nvidia", boost: true, kind: "company" }, // existing watch kept, boosted because it was a priority topic
      { name: "Trump", boost: false, kind: "topic" }, // oldest of the three duplicates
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
