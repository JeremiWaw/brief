import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type * as DbMod from "@/lib/db";
import { demoArticles, demoCategories, DEMO_NOW } from "@/demo/fixtures";
import { rankStories } from "@/lib/rank";
import { buildExtractiveRecap, selectRecapStories } from "@/lib/recap";

let pg: PGlite;
let server: PGLiteSocketServer;
let db: typeof DbMod;
let owner: string;
const now = new Date(DEMO_NOW);
const ranked = rankStories(demoArticles, { now, categoryInterest: {}, watchlist: [] });
const groups = selectRecapStories(ranked, demoCategories, now, "day");
const base = buildExtractiveRecap({ groups, period: "day", lang: "pl", now });
const refOf = (id: string) => `A${[...groups.values()].flat().findIndex((s) => s.id === id) + 1}`;

function groqReply(content: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }], usage: { total_tokens: 1234 } }), { status }));
}
const lastBody = () => {
  const calls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls as unknown as [string, RequestInit][];
  return JSON.parse(String(calls.at(-1)![1].body));
};

beforeAll(async () => {
  pg = await PGlite.create();
  server = new PGLiteSocketServer({ db: pg, port: 54378, host: "127.0.0.1" });
  await server.start();
  process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:54378/postgres";
  process.env.GROQ_API_KEY = "test-key-not-real";
  process.env.AI_DAILY_REQUEST_LIMIT = "12";
  db = await import("@/lib/db");
  await (await import("@/lib/seed")).seedCategories();
  owner = (await db.one<{ id: string }>(`insert into users(email) values ('ai@test') returning id`))!.id;
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await db?.closeDb();
  await server?.stop();
  await pg?.close();
});

describe("AI recap", () => {
  it("writes in the reader's language, keeps only cited lines, normalises types and falls back per category", async () => {
    vi.stubGlobal("fetch", groqReply({
      lead: { text: "", refs: [] },
      sections: [
        { category: "sports", lines: [
          { type: "result", subtopic: "nba", text: "Hawks wygrywają 104–98 z Northgate", refs: [refOf("a24")] },
          { type: "made-up", subtopic: "curling", text: "Transfer Vale'a", refs: [refOf("a25")] },
          { type: "result", subtopic: "", text: "Wymyślony wynik", refs: ["A404"] },
        ] },
        { category: "not-a-category", lines: [{ type: "news", subtopic: "", text: "x", refs: [refOf("a1")] }] },
      ],
    }));
    const { generateAiRecap } = await import("@/lib/ai/recap");
    const res = await generateAiRecap(owner, { groups, categories: demoCategories, period: "day", lang: "pl", base });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const sports = res.recap.sections.find((s) => s.category === "sports")!;
    expect(sports.mode).toBe("ai");
    expect(sports.lines).toHaveLength(2); // uncited line dropped
    expect(sports.lines[0]).toMatchObject({ type: "result", subtopic: "nba", articleIds: ["a24"] });
    expect(sports.lines[1]).toMatchObject({ type: "moment", subtopic: null }); // unknown type/sub-topic normalised
    expect(res.recap.sections.some((s) => s.category === "not-a-category")).toBe(false);
    // Categories the model skipped still appear, from publisher text, so nothing silently disappears.
    expect(res.recap.sections.find((s) => s.category === "world")?.mode).toBe("extractive");
    expect(res.recap.mode).toBe("mixed");
    expect(res.recap.notes).toContain("ai");
    const body = lastBody();
    expect(body.response_format.type).toBe("json_schema");
    expect(body.messages[0].content).toContain("Polish");
    expect(body.messages[1].content).toContain("<items>");
  });

  it("reads refs however the model formats them", async () => {
    vi.stubGlobal("fetch", groqReply({
      lead: { text: "", refs: [] },
      sections: [{ category: "sports", lines: [{ type: "result", subtopic: "", text: "Hawks i Riverside", refs: [`[${refOf("a24")}], ${refOf("a25")}`] }] }],
    }));
    const { generateAiRecap } = await import("@/lib/ai/recap");
    const res = await generateAiRecap(owner, { groups, categories: demoCategories, period: "day", lang: "pl", base });
    expect(res.ok && res.recap.sections.find((s) => s.category === "sports")!.lines[0].articleIds).toEqual(["a24", "a25"]);
  });

  it("fails cleanly when no line has a valid citation", async () => {
    vi.stubGlobal("fetch", groqReply({ lead: { text: "", refs: [] }, sections: [{ category: "world", lines: [{ type: "news", subtopic: "", text: "t", refs: ["Z9"] }] }] }));
    const { generateAiRecap } = await import("@/lib/ai/recap");
    expect((await generateAiRecap(owner, { groups, categories: demoCategories, period: "day", lang: "pl", base })).ok).toBe(false);
  });

  it("serves the extractive recap on provider errors and does not retry immediately", async () => {
    const spy = vi.fn(async () => new Response("rate limited", { status: 429 }));
    vi.stubGlobal("fetch", spy);
    const { getRecap } = await import("@/lib/repo");
    const first = await getRecap(owner, ranked, demoCategories, now, { period: "day", lang: "pl", generateAi: true });
    expect(first.mode).toBe("extractive");
    expect(first.notes).toContain("aiFailed");
    const calls = spy.mock.calls.length;
    const second = await getRecap(owner, ranked, demoCategories, now, { period: "day", lang: "pl", generateAi: false });
    expect(second.aiPending).toBeFalsy(); // failure marker suppresses the background retry for a while
    expect(spy.mock.calls.length).toBe(calls);
  });
});

describe("headline translation", () => {
  it("translates only other-language stories, caches them, and applies them for display", async () => {
    const items = demoArticles.filter((a) => ["a1", "a5"].includes(a.id)); // a1 English, a5 Polish
    vi.stubGlobal("fetch", groqReply({ items: [{ ref: "T1", title: "Państwa nadbrzeżne uzgadniają wspólną sieć ostrzeżeń", snippet: "Dwanaście państw…" }] }));
    // Real articles need DB rows for the cache's foreign key.
    const src = (await db.one<{ id: string }>(
      `insert into sources(owner_id, name, category_slug, adapter) values ($1, 's', 'world', 'rss') returning id`, [owner]))!.id;
    const ids: Record<string, string> = {};
    for (const a of items) {
      ids[a.id] = (await db.one<{ id: string }>(
        `insert into articles(owner_id, source_id, external_id, url, canonical_url, title, snippet, language, category_slug, sort_at, story_key, search_text)
         values ($1,$2,$3,$4,$4,$5,$6,$7,'world',now(),gen_random_uuid(),'x') returning id`,
        [owner, src, a.id, a.url, a.title, a.snippet, a.language]))!.id;
    }
    const { translateArticles, getTranslations, applyTranslations } = await import("@/lib/ai/translate");
    const rows = items.map((a) => ({ ...a, id: ids[a.id] }));
    expect(await translateArticles(owner, rows, "pl")).toBe(1);
    expect(lastBody().messages[1].content).not.toContain("Nowa linia tramwajowa"); // Polish story not sent
    const map = await getTranslations(owner, Object.values(ids), "pl");
    expect(map.size).toBe(1);
    const shown = applyTranslations(rows, map);
    expect(shown[0]).toMatchObject({ title: "Państwa nadbrzeżne uzgadniają wspólną sieć ostrzeżeń", originalTitle: items[0].title, translatedFrom: "en" });
    expect(shown[1].translatedFrom).toBeUndefined();
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(await translateArticles(owner, rows, "pl")).toBe(0); // cached
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("budget", () => {
  it("enforces the daily request budget without calling the provider", async () => {
    await db.query(`update ai_usage set requests = 12 where owner_id = $1`, [owner]);
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const { structuredCompletion } = await import("@/lib/ai/provider");
    const res = await structuredCompletion(owner, { system: "s", user: "u", schemaName: "x", schema: {}, maxTokens: 10, validate: () => ({}) });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/budget/);
    expect(spy).not.toHaveBeenCalled();
  });
});
