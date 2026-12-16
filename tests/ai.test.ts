import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type * as DbMod from "@/lib/db";
import { demoArticles, demoCategories, DEMO_NOW } from "@/demo/fixtures";
import { rankStories } from "@/lib/rank";
import { selectBriefStories } from "@/lib/brief";

let pg: PGlite;
let server: PGLiteSocketServer;
let db: typeof DbMod;
let owner: string;
const now = new Date(DEMO_NOW);
const ranked = rankStories(demoArticles, { now, categoryInterest: {}, priorityTopics: [], watchlist: [] });
const stories = selectBriefStories(ranked, now);

function groqReply(content: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }], usage: { total_tokens: 1234 } }), { status }));
}

beforeAll(async () => {
  pg = await PGlite.create();
  server = new PGLiteSocketServer({ db: pg, port: 54378, host: "127.0.0.1" });
  await server.start();
  process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:54378/postgres";
  process.env.GROQ_API_KEY = "test-key-not-real";
  process.env.AI_DAILY_REQUEST_LIMIT = "3";
  db = await import("@/lib/db");
  owner = (await db.one<{ id: string }>(`insert into users(email) values ('ai@test') returning id`))!.id;
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await db?.closeDb();
  await server?.stop();
  await pg?.close();
});

describe("AI daily brief", () => {
  it("keeps only valid citations and labels output as AI", async () => {
    vi.stubGlobal("fetch", groqReply({
      intro: "A quiet morning.",
      sections: [
        { category: "world", items: [
          { heading: "Storm network agreed", text: "Coastal states agreed to share radar data.", article_refs: ["A1", "A99"] },
          { heading: "Invented", text: "Hallucinated item.", article_refs: ["A404"] },
        ] },
        { category: "not-a-category", items: [{ heading: "x", text: "y", article_refs: ["A2"] }] },
      ],
    }));
    const { generateAiBrief } = await import("@/lib/ai/brief");
    const res = await generateAiBrief(owner, stories, demoCategories, now);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.brief.mode).toBe("ai");
    expect(res.brief.sections).toHaveLength(1);
    expect(res.brief.sections[0].items).toHaveLength(1);
    expect(res.brief.sections[0].items[0].articleIds).toEqual([stories[0].id]);
    expect(res.brief.note).toMatch(/headlines and publisher snippets only/);
    // Untrusted article text is sent as data inside <items>, with the key only in the auth header.
    const call = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(call[1].body));
    expect(body.response_format.type).toBe("json_schema");
    expect(body.messages[1].content).toContain("<items>");
  });

  it("fails cleanly when no citation is valid", async () => {
    vi.stubGlobal("fetch", groqReply({ intro: "x", sections: [{ category: "world", items: [{ heading: "h", text: "t", article_refs: ["Z9"] }] }] }));
    const { generateAiBrief } = await import("@/lib/ai/brief");
    const res = await generateAiBrief(owner, stories, demoCategories, now);
    expect(res.ok).toBe(false);
  });

  it("falls back to the extractive digest on provider errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("rate limited", { status: 429 })));
    const { getDailyBrief } = await import("@/lib/repo");
    const brief = await getDailyBrief(owner, ranked.map((s) => ({ ...s, id: s.id })), demoCategories, now, { generateAi: true });
    expect(brief.mode).toBe("extractive");
    expect(brief.note).toMatch(/AI digest unavailable/);
  });

  it("enforces the daily request budget without calling the provider", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const { structuredCompletion } = await import("@/lib/ai/provider");
    const res = await structuredCompletion(owner, { system: "s", user: "u", schemaName: "x", schema: {}, maxTokens: 10, validate: () => ({}) });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/budget/);
    expect(spy).not.toHaveBeenCalled();
  });
});
