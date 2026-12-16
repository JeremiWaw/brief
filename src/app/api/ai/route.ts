import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, getSession, rateLimit } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { aiConfigured } from "@/lib/ai/provider";
import { translateArticles } from "@/lib/ai/translate";
import { getCategories, getPreferences, getRecap, getSourceAffinity, listWatchlist, localize, recentArticles } from "@/lib/repo";
import { weekRange } from "@/lib/recap";
import { rankForPeriod } from "@/lib/today";
import { cleanSnippet } from "@/lib/text";

export const dynamic = "force-dynamic";
// Up to a few free-tier requests in sequence, each with at most one short rate-limit wait (Vercel Hobby allows 300 s).
export const maxDuration = 120;

const body = z.object({
  period: z.enum(["day", "week"]).optional(),
  week: z.enum(["current", "previous"]).optional(),
  translate: z.array(z.string().uuid()).max(60).optional(),
});

/** Background AI work requested by the page after it rendered: recap generation and on-screen headline translation. */
export async function POST(req: Request) {
  if (!(await assertSameOrigin(req))) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!aiConfigured()) return NextResponse.json({ changed: false });
  if (!(await rateLimit(`ai:${user.id}`, 30, 10 * 60))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const prefs = await getPreferences(user.id);
  const lang = prefs.language;
  let changed = false;

  if (parsed.data.period) {
    const period = parsed.data.period;
    const week = parsed.data.week ?? "current";
    const now = new Date();
    const range = weekRange(now, week);
    const hours = period === "week" ? Math.ceil((now.getTime() - range.start.getTime()) / 3_600_000) + 1 : 72;
    const [categories, articles, watchlist, affinity] = await Promise.all([
      getCategories(lang),
      recentArticles(user.id, { hours, limit: period === "week" ? 6000 : 1500, onlyLang: prefs.onlyMyLanguage ? lang : null }),
      listWatchlist(user.id),
      getSourceAffinity(user.id),
    ]);
    const ranked = await localize(user.id, rankForPeriod(articles, prefs, watchlist, period === "week" ? range.end : now, affinity, period), lang);
    const recap = await getRecap(user.id, ranked, categories, now, { period, lang, generateAi: true, week });
    changed = recap.mode !== "extractive";
  }

  if (parsed.data.translate?.length) {
    // Owner-scoped lookup: ids from the client are only hints for which stored stories are on screen.
    const rows = await query<{ id: string; title: string; snippet: string; language: string | null }>(
      `select id, title, snippet, language from articles where owner_id = $1 and id = any($2::uuid[])`,
      [user.id, parsed.data.translate],
    );
    const clean = rows.map((r) => ({ ...r, snippet: cleanSnippet(r.snippet) }));
    changed = (await translateArticles(user.id, clean, lang)) > 0 || changed;
  }

  return NextResponse.json({ changed }, { headers: { "cache-control": "no-store" } });
}
