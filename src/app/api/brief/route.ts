import { NextResponse } from "next/server";
import { assertSameOrigin, getSession } from "@/lib/auth/session";
import { getCategories, getDailyBrief, getPreferences, getSourceAffinity, listWatchlist, recentArticles } from "@/lib/repo";
import { rankForToday } from "@/lib/today";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Generates (or returns cached) AI Daily Brief. Falls back to extractive on any AI failure. */
export async function POST(req: Request) {
  if (!(await assertSameOrigin(req))) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const now = new Date();
  const [prefs, categories, articles, watchlist, affinity] = await Promise.all([
    getPreferences(user.id), getCategories(), recentArticles(user.id), listWatchlist(user.id), getSourceAffinity(user.id),
  ]);
  const ranked = rankForToday(articles, prefs, watchlist, now, affinity);
  const brief = await getDailyBrief(user.id, ranked, categories, now, { generateAi: true });
  return NextResponse.json({ mode: brief.mode }, { headers: { "cache-control": "no-store" } });
}
