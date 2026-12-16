import { TodayView } from "@/components/today-view";
import { requireUser } from "@/lib/auth/session";
import { countSince, getCategories, getRecap, getSourceAffinity, lastSuccessfulRefresh, listWatchlist, localize, recentArticles, touchVisit } from "@/lib/repo";
import { assembleToday, rankForPeriod } from "@/lib/today";
import { aiConfigured } from "@/lib/ai/provider";
import { needsTranslation } from "@/lib/ai/translate";
import { currentLang } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { recapTranslationIds } from "@/lib/recap";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.today };
}

export default async function TodayPage() {
  const user = await requireUser();
  const now = new Date();
  const prefs = await touchVisit(user.id);
  const lang = prefs.language;
  const [categories, articles, watchlist, lastRefresh, sinceCount, affinity] = await Promise.all([
    getCategories(lang),
    recentArticles(user.id, { onlyLang: prefs.onlyMyLanguage ? lang : null }),
    listWatchlist(user.id),
    lastSuccessfulRefresh(user.id),
    countSince(user.id, prefs.visitBaselineAt),
    getSourceAffinity(user.id),
  ]);
  const ranked = await localize(user.id, rankForPeriod(articles, prefs, watchlist, now, affinity), lang);
  const recap = await getRecap(user.id, ranked, categories, now, { period: "day", lang, generateAi: false });
  const data = assembleToday({ ranked, prefs, watchlist, recap, now, lastRefresh, sinceCount });
  const translate = aiConfigured()
    ? [...new Set([...data.top.filter((s) => needsTranslation(s, lang)).map((s) => s.id), ...recapTranslationIds(recap, ranked, lang)])]
    : [];
  return <TodayView data={data} categories={categories} base="" lang={lang} translate={translate} />;
}
