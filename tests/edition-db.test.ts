import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type * as DbMod from "@/lib/db";
import type * as EditionMod from "@/lib/edition";
import type { Edition, Story } from "@/lib/types";
import { weekDays, weekRange } from "@/lib/edition/range";
import { assembleEdition } from "@/lib/edition/story";

let pg: PGlite;
let server: PGLiteSocketServer;
let db: typeof DbMod;
let edition: typeof EditionMod;
let owner: string;
const KEY = "test-key-not-real";

type Body = { model: string; reasoning_effort?: string; response_format: { type: string }; messages: { content: string }[] };
const bodies: Body[] = [];

function groq(reply: (user: string) => unknown) {
  return vi.fn(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Body;
    bodies.push(body);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply(body.messages[1].content)) } }], usage: { total_tokens: 900 } }));
  });
}

function refFor(user: string, title: string): string {
  const lines = user.split("\n");
  const i = lines.findIndex((l) => l === title);
  return /^\[([A-Z]\d+)\]/.exec(lines[i - 1])![1];
}

async function source(name: string, category: string, role = "news", perspective: string | null = null, priority = 3) {
  return (await db.one<{ id: string }>(
    `insert into sources(owner_id, name, category_slug, adapter, role, perspective, priority, feed_url) values ($1,$2,$3,'rss',$4,$5,$6,$7) returning id`,
    [owner, name, category, role, perspective, priority, `https://feeds.example/${encodeURIComponent(name)}`],
  ))!.id;
}

async function article(sourceId: string, title: string, category: string, storyKey: string, snippet = "", hours = 2) {
  await db.query(
    `insert into articles(owner_id, source_id, external_id, url, canonical_url, title, snippet, language, category_slug, sort_at, story_key)
     values ($1,$2,$3,$4,$4,$5,$6,'en',$7, now() - make_interval(hours => $8), $9)`,
    [owner, sourceId, title, `https://news.example/${encodeURIComponent(title)}`, title, snippet, category, hours, storyKey],
  );
}

beforeAll(async () => {
  pg = await PGlite.create();
  server = new PGLiteSocketServer({ db: pg, port: 30378, host: "127.0.0.1" });
  await server.start();
  process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:30378/postgres";
  process.env.AI_DAILY_REQUEST_LIMIT = "20";
  delete process.env.GROQ_MODEL;
  db = await import("@/lib/db");
  edition = await import("@/lib/edition");
  await (await import("@/lib/seed")).seedCategories();
  owner = (await db.one<{ id: string }>(`insert into users(email) values ('edition@test') returning id`))!.id;
  await db.query(`insert into user_preferences(owner_id, commentary) values ($1, '{"world": true}')`, [owner]);
  await db.query(`insert into watchlist_items(owner_id, name, name_key, terms) values ($1, 'Legia', 'legia', '{Legia}')`, [owner]);
  const wire = await source("Wire", "world", "news", null, 4);
  const daily = await source("Daily", "world");
  const sport = await source("Sport Desk", "sports");
  const left = await source("Left Review", "world", "commentary", "left", 4);
  const right = await source("Right Review", "world", "commentary", "right", 3);
  await article(wire, "Parliament passes the budget", "world", "00000000-0000-0000-0000-0000000000b1", "The lower house approved the 2027 budget by 240 votes to 200 on Thursday evening.");
  await article(daily, "Budget approved after late vote", "world", "00000000-0000-0000-0000-0000000000b1");
  await article(wire, "Storm closes ports in the north", "world", "00000000-0000-0000-0000-0000000000c1");
  await article(sport, "Legia beat Lech 2-1", "sports", "00000000-0000-0000-0000-0000000000d1");
  await article(left, "The budget fails young families", "world", "00000000-0000-0000-0000-0000000000e1", "The author argues that the 2027 budget does too little for young families.");
  await article(right, "The budget finally restores discipline", "world", "00000000-0000-0000-0000-0000000000e2", "The author argues that the 2027 budget finally brings spending under control.");
});

beforeEach(() => {
  process.env.GROQ_API_KEY = KEY;
  bodies.length = 0;
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await db?.closeDb();
  await server?.stop();
  await pg?.close();
});

describe("daily edition", () => {
  it("is extractive and labelled without an AI key, and stores a snapshot", async () => {
    delete process.env.GROQ_API_KEY;
    const e = await edition.getEdition(owner, new Date(), { period: "day", lang: "en" });
    expect(e).toMatchObject({ mode: "extractive", pending: false, overview: null });
    expect(e.notes).toContain("noAi");
    expect(e.sections.map((s) => s.category)).toEqual(["world", "sports"]);
    const world = e.sections[0].stories;
    expect(world[0].headline).toBe("Parliament passes the budget");
    expect(world[0].links).toHaveLength(2);
    expect(world.flatMap((s) => s.links).some((l) => l.source.includes("Review"))).toBe(false);
    expect(e.sections[1].stories[0].followed).toEqual(["Legia"]);
    const rows = await db.query<{ mode: string }>(`select mode from editions where owner_id = $1 and period = 'day' and language = 'en'`, [owner]);
    expect(rows.map((r) => r.mode)).toEqual(["extractive"]);
  });

  it("asks the client to generate instead of calling the AI during render", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const e = await edition.getEdition(owner, new Date(), { period: "day", lang: "pl" });
    expect(e).toMatchObject({ mode: "extractive", pending: true });
    expect(spy).not.toHaveBeenCalled();
  });

  it("keeps only cited stories, takes perspectives from sources, marks follows and caches the result", async () => {
    vi.stubGlobal("fetch", groq((user) => ({
      overview: "Parlament przyjął budżet. Legia wygrała z Lechem.",
      sections: [
        {
          category: "world",
          stories: [
            {
              headline: "Sejm przyjął budżet na 2027 rok",
              summary: "Izba niższa przyjęła budżet stosunkiem głosów 240 do 200.",
              importance: 7,
              refs: [`[${refFor(user, "Parliament passes the budget")}]`],
              takes: [
                { text: "Lewicowy komentator twierdzi, że budżet szkodzi rodzinom.", refs: [refFor(user, "The budget fails young families")] },
                { text: "Wplątany cytat bez źródła komentarza.", refs: [refFor(user, "Storm closes ports in the north")] },
                { text: "Prawicowy komentator twierdzi, że budżet przywraca dyscyplinę.", refs: [refFor(user, "The budget finally restores discipline")] },
              ],
            },
            { headline: "Wymyślona historia", summary: "Bez źródła.", importance: 2, refs: ["N99"], takes: [] },
            { headline: "Burza zamyka porty", summary: "", importance: 1, refs: [], takes: [] },
          ],
        },
        { category: "sports", stories: [{ headline: "Legia pokonała Lecha 2:1", summary: "", importance: 2, refs: [refFor(user, "Legia beat Lech 2-1")], takes: [] }] },
        { category: "music", stories: [{ headline: "Nie ma takiej kategorii w danych", summary: "", importance: 3, refs: ["N1"], takes: [] }] },
      ],
    })));
    expect(await edition.generateEdition(owner, new Date(), { period: "day", lang: "pl" })).toEqual({ changed: true });
    const body = bodies[0];
    expect(body.model).toBe("openai/gpt-oss-120b");
    expect(body.reasoning_effort).toBe("low");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.messages[0].content).toContain("Polish");
    expect(body.messages[1].content).toContain("follows: Legia");
    expect(body.messages[1].content).toMatch(/\[C\d+\] commentary: Left Review \(left\)/);

    const e = await edition.getEdition(owner, new Date(), { period: "day", lang: "pl" });
    expect(e).toMatchObject({ mode: "ai", pending: false, model: "openai/gpt-oss-120b", overview: "Parlament przyjął budżet. Legia wygrała z Lechem." });
    expect(e.sections.map((s) => s.category)).toEqual(["world", "sports"]);
    const [budget] = e.sections[0].stories;
    expect(e.sections[0].stories).toHaveLength(1);
    expect(budget.importance).toBe(3);
    expect(budget.links.map((l) => l.source).sort()).toEqual(["Daily", "Wire"]);
    expect(budget.takes.map((t) => t.perspective)).toEqual(["left", "right"]);
    expect(budget.takes[0].links[0].source).toBe("Left Review");
    expect(e.sections[1].stories[0].followed).toEqual(["Legia"]);

    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(await edition.generateEdition(owner, new Date(), { period: "day", lang: "pl" })).toEqual({ changed: false });
    expect(spy).not.toHaveBeenCalled();
  });

  it("treats a cached AI edition as stale when section or commentary settings change", async () => {
    const before = await edition.getEdition(owner, new Date(), { period: "day", lang: "pl" });
    expect(before.mode).toBe("ai");
    expect(before.pending).toBe(false);
    const sport = (await db.one<{ id: string }>(`select id from sources where owner_id = $1 and name = 'Sport Desk'`, [owner]))!.id;
    await article(sport, "Lech sign a new goalkeeper", "sports", "00000000-0000-0000-0000-0000000000f1");
    expect((await edition.getEdition(owner, new Date(), { period: "day", lang: "pl" })).pending).toBe(false);
    await db.query(`update user_preferences set category_interest = '{"sports": 2}' where owner_id = $1`, [owner]);
    const hidden = await edition.getEdition(owner, new Date(), { period: "day", lang: "pl" });
    expect(hidden.pending).toBe(true);
    await db.query(`update user_preferences set category_interest = '{}', commentary = '{}' where owner_id = $1`, [owner]);
    expect((await edition.getEdition(owner, new Date(), { period: "day", lang: "pl" })).pending).toBe(true);
    await db.query(`update user_preferences set commentary = '{"world": true}' where owner_id = $1`, [owner]);
    expect((await edition.getEdition(owner, new Date(), { period: "day", lang: "pl" })).pending).toBe(false);
  });

  it("falls back to the extractive edition on provider errors and backs off", async () => {
    const spy = vi.fn(async () => new Response("rate limited", { status: 429 }));
    vi.stubGlobal("fetch", spy);
    expect(await edition.generateEdition(owner, new Date(), { period: "day", lang: "en" })).toEqual({ changed: true });
    const calls = spy.mock.calls.length;
    const e = await edition.getEdition(owner, new Date(), { period: "day", lang: "en" });
    expect(e).toMatchObject({ mode: "extractive", pending: false });
    expect(e.notes).toContain("aiFailed");
    expect(await edition.generateEdition(owner, new Date(), { period: "day", lang: "en" })).toEqual({ changed: false });
    expect(spy.mock.calls.length).toBe(calls);
  });

  it("retries a rate-limited edition after a short wait even when the provider sends no retry-after", async () => {
    const spy = vi.fn(async () => new Response("rate limited", { status: 429 }));
    vi.stubGlobal("fetch", spy);
    expect(await edition.generateEdition(owner, new Date(Date.now() + 3 * 60_000), { period: "day", lang: "en" })).toEqual({ changed: true });
    expect(spy).toHaveBeenCalled();
  });

  it("runs one generation at a time per edition, so a concurrent request does not call the AI", async () => {
    await db.query(`delete from editions where owner_id = $1 and period = 'day' and language = 'en'`, [owner]);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const reply = groq(() => ({ overview: "", sections: [{ category: "sports", stories: [{ headline: "Legia beat Lech", summary: "", importance: 2, refs: ["N1", "N2", "N3"], takes: [] }] }] }));
    const spy = vi.fn(async (url: string, init: RequestInit) => {
      await gate;
      return reply(url, init);
    });
    vi.stubGlobal("fetch", spy);
    const first = edition.generateEdition(owner, new Date(), { period: "day", lang: "en" });
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    expect(await edition.generateEdition(owner, new Date(), { period: "day", lang: "en" })).toEqual({ changed: false });
    release();
    expect(await first).toEqual({ changed: true });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(await db.query(`select key from rate_limits where key like 'edition-run:%'`)).toEqual([]);
    await db.query(`delete from editions where owner_id = $1 and period = 'day' and language = 'en' and mode <> 'extractive'`, [owner]);
    vi.stubGlobal("fetch", groq(() => ({ overview: "", sections: [] })));
    expect(await edition.generateEdition(owner, new Date(), { period: "day", lang: "en" })).toEqual({ changed: true });
  });
});

describe("weekly edition", () => {
  const story = (headline: string, urls: string[], importance: Story["importance"], followed: string[] = []): Story => ({
    id: headline, headline, summary: `${headline}.`, importance, followed, links: urls.map((url) => ({ title: headline, url, source: "Wire" })),
    takes: [],
  });
  const dailyContent = (sections: Edition["sections"]) =>
    assembleEdition({ period: "day", lang: "en", mode: "ai", model: "m", now: new Date(), range: { start: new Date(), end: new Date() }, overview: null, sections, gaps: [], notes: [] });

  it("is built from stored dailies, deduplicated by links, with gaps for missing days", async () => {
    const days = weekDays(weekRange(new Date(), "previous"));
    const save = async (date: string, sections: Edition["sections"]) =>
      db.query(
        `insert into editions(owner_id, period, edition_date, language, mode, model, input_hash, content) values ($1,'day',$2::date,'en','ai','m','h',$3::jsonb)`,
        [owner, date, JSON.stringify(dailyContent(sections))],
      );
    await save(days[0], [{ category: "world", stories: [story("Talks open", ["https://u/1"], 2), story("Port strike", ["https://u/3"], 1)] }]);
    await save(days[2], [
      { category: "world", stories: [story("Talks end in a deal", ["https://u/1", "https://u/2"], 3)] },
      { category: "sports", stories: [story("Legia top the table", ["https://u/4"], 2, ["Legia"])] },
    ]);

    delete process.env.GROQ_API_KEY;
    const base = await edition.getEdition(owner, new Date(), { period: "week", lang: "en", week: "previous" });
    expect(base.mode).toBe("extractive");
    expect(base.gaps).toEqual(days.filter((d) => d !== days[0] && d !== days[2]));
    expect(base.notes).toEqual(expect.arrayContaining(["gaps", "noAi"]));
    expect(base.sections[0].stories.map((s) => s.headline)).toEqual(["Talks end in a deal", "Port strike"]);

    process.env.GROQ_API_KEY = KEY;
    vi.stubGlobal("fetch", groq((user) => ({
      overview: "Talks ended in a deal.",
      sections: [
        { category: "world", stories: [{ headline: "Talks end in a deal", summary: "After a week of talks a deal was signed.", importance: 3, refs: [refFor(user, "Talks end in a deal"), refFor(user, "Port strike")], takes: [] }] },
        { category: "sports", stories: [{ headline: "Legia lead the league", summary: "", importance: 2, refs: ["S404"], takes: [] }] },
      ],
    })));
    expect((await edition.getEdition(owner, new Date(), { period: "week", lang: "en", week: "previous" })).pending).toBe(true);
    expect(await edition.generateEdition(owner, new Date(), { period: "week", lang: "en", week: "previous" })).toEqual({ changed: true });
    expect(bodies[0].messages[1].content).toContain("follows: Legia");
    const e = await edition.getEdition(owner, new Date(), { period: "week", lang: "en", week: "previous" });
    expect(e).toMatchObject({ mode: "ai", period: "week", overview: "Talks ended in a deal.", gaps: base.gaps });
    expect(e.sections.map((s) => s.category)).toEqual(["world"]);
    expect(e.sections[0].stories[0].links.map((l) => l.url)).toEqual(["https://u/1", "https://u/2", "https://u/3"]);

    await save(days[4], [{ category: "world", stories: [story("Ports reopen", ["https://u/5"], 2)] }]);
    expect((await edition.getEdition(owner, new Date(), { period: "week", lang: "en", week: "previous" })).pending).toBe(false);
  });

  it("lists the running week without AI until it is finished", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const current = await edition.getEdition(owner, new Date(), { period: "week", lang: "en", week: "current" });
    expect(current).toMatchObject({ mode: "extractive", pending: false });
    expect(await edition.generateEdition(owner, new Date(), { period: "week", lang: "en", week: "current" })).toEqual({ changed: false });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("budget", () => {
  it("enforces the daily request budget without calling the provider", async () => {
    await db.query(`update ai_usage set requests = 20 where owner_id = $1`, [owner]);
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const { structuredCompletion } = await import("@/lib/ai/provider");
    const res = await structuredCompletion(owner, { system: "s", user: "u", schemaName: "x", schema: {}, maxTokens: 10, validate: () => ({}) });
    expect(res).toEqual({ ok: false, error: "Daily AI budget reached" });
    expect(spy).not.toHaveBeenCalled();
  });
});
