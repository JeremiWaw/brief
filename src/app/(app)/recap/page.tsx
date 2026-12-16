import { RecapPageView } from "@/components/recap-page";
import { requireUser } from "@/lib/auth/session";
import { getCategories, getRecap, getSourceAffinity, listWatchlist, localize, recentArticles } from "@/lib/repo";
import { rankForPeriod } from "@/lib/today";
import { aiConfigured } from "@/lib/ai/provider";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { recapTranslationIds, weekRange } from "@/lib/recap";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.recap };
}

export default async function RecapPage({ searchParams }: PageProps<"/recap">) {
  const user = await requireUser();
  const sp = await searchParams;
  const period = sp.period === "week" ? "week" : "day";
  const week = period === "week" && sp.w === "prev" ? "previous" : "current";
  const prefs = await getOwnerPrefs(user.id);
  const lang = prefs.language;
  const now = new Date();
  const range = weekRange(now, week);
  const hours = period === "week" ? Math.ceil((now.getTime() - range.start.getTime()) / 3_600_000) + 1 : 72;
  const [categories, articles, watchlist, affinity] = await Promise.all([
    getCategories(lang),
    recentArticles(user.id, { hours, limit: period === "week" ? 6000 : 1500, onlyLang: prefs.onlyMyLanguage ? lang : null }),
    listWatchlist(user.id),
    getSourceAffinity(user.id),
  ]);
  // A past edition is ranked as of its own end, so recency favours that week's late developments, not today's.
  const rankAt = period === "week" ? range.end : now;
  const ranked = await localize(user.id, rankForPeriod(articles, prefs, watchlist, rankAt, affinity, period), lang);
  const recap = await getRecap(user.id, ranked, categories, now, { period, lang, generateAi: false, week });
  return <RecapPageView recap={recap} categories={categories} lang={lang} base="" period={period} week={week}
    aiLoad={{ translate: aiConfigured() ? recapTranslationIds(recap, ranked, lang) : [] }} />;
}
