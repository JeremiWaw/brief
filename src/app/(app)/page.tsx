import { TodayView } from "@/components/today-view";
import { requireUser } from "@/lib/auth/session";
import { countSince, getCategories, getSourceAffinity, getDailyBrief, lastSuccessfulRefresh, listWatchlist, recentArticles, touchVisit } from "@/lib/repo";
import { assembleToday, rankForToday } from "@/lib/today";

export const metadata = { title: "Today" };

export default async function TodayPage() {
  const user = await requireUser();
  const now = new Date();
  const prefs = await touchVisit(user.id);
  const [categories, articles, watchlist, lastRefresh, sinceCount, affinity] = await Promise.all([
    getCategories(),
    recentArticles(user.id),
    listWatchlist(user.id),
    lastSuccessfulRefresh(user.id),
    countSince(user.id, prefs.visitBaselineAt),
    getSourceAffinity(user.id),
  ]);
  const ranked = rankForToday(articles, prefs, watchlist, now, affinity);
  const brief = await getDailyBrief(user.id, ranked, categories, now, { generateAi: false });
  const data = assembleToday({ ranked, prefs, watchlist, categories, brief, now, lastRefresh, sinceCount });
  return <TodayView data={data} categories={categories} base="" />;
}
