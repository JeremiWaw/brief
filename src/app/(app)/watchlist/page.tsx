import { WatchlistView } from "@/components/watchlist-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, listSources, listWatchlist, localize, watchlistMatches } from "@/lib/repo";
import { aiConfigured } from "@/lib/ai/provider";
import { needsTranslation } from "@/lib/ai/translate";
import { currentLang } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { deleteWatch, saveWatch } from "../actions";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.watchlist };
}

export default async function WatchlistPage() {
  const user = await requireUser();
  const lang = await currentLang();
  const [items, categories, sources] = await Promise.all([listWatchlist(user.id), getCategories(lang), listSources(user.id)]);
  const byId = new Map(sources.map((s) => [s.id, s]));
  const entries = await Promise.all(
    items.map(async (item) => {
      const m = await watchlistMatches(user.id, item);
      const src = item.discoverySourceId ? byId.get(item.discoverySourceId) : undefined;
      const articles = await localize(user.id, m.articles.slice(0, 8), lang);
      return { item, articles, total: m.total, discovery: src ? { lastSuccessAt: src.lastSuccessAt, lastError: src.lastError, category: src.category } : null };
    }),
  );
  const translate = aiConfigured()
    ? [...new Set(entries.flatMap((e) => e.articles).filter((a) => needsTranslation(a, lang)).map((a) => a.id))].slice(0, 40)
    : [];
  return <WatchlistView entries={entries} categories={categories} now={new Date().toISOString()} base="" lang={lang} save={saveWatch} remove={deleteWatch} translate={translate} />;
}
