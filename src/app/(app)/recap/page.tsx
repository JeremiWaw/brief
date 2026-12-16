import { RecapPageView } from "@/components/recap-page";
import { requireUser } from "@/lib/auth/session";
import { getCategories, getRecap, getSourceAffinity, listWatchlist, localize, recentArticles } from "@/lib/repo";
import { rankForPeriod } from "@/lib/today";
import { aiConfigured } from "@/lib/ai/provider";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { recapTranslationIds } from "@/lib/recap";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.recap };
}

export default async function RecapPage({ searchParams }: PageProps<"/recap">) {
  const user = await requireUser();
  const sp = await searchParams;
  const period = sp.period === "week" ? "week" : "day";
  const prefs = await getOwnerPrefs(user.id);
  const lang = prefs.language;
  const now = new Date();
  const [categories, articles, watchlist, affinity] = await Promise.all([
    getCategories(lang),
    recentArticles(user.id, { hours: period === "week" ? 7 * 24 : 72, limit: period === "week" ? 4000 : 1500, onlyLang: prefs.onlyMyLanguage ? lang : null }),
    listWatchlist(user.id),
    getSourceAffinity(user.id),
  ]);
  const ranked = await localize(user.id, rankForPeriod(articles, prefs, watchlist, now, affinity, period), lang);
  const recap = await getRecap(user.id, ranked, categories, now, { period, lang, generateAi: false });
  return <RecapPageView recap={recap} categories={categories} lang={lang} base="" period={period}
    aiLoad={{ translate: aiConfigured() ? recapTranslationIds(recap, ranked, lang) : [] }} />;
}
