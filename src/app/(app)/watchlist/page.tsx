import { WatchlistView } from "@/components/watchlist-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, listSources, listWatchlist, watchlistMatches } from "@/lib/repo";
import { deleteWatch, saveWatch } from "../actions";

export const metadata = { title: "Watchlist" };

export default async function WatchlistPage() {
  const user = await requireUser();
  const [items, categories, sources] = await Promise.all([listWatchlist(user.id), getCategories(), listSources(user.id)]);
  const byId = new Map(sources.map((s) => [s.id, s]));
  const entries = await Promise.all(
    items.map(async (item) => {
      const m = await watchlistMatches(user.id, item);
      const src = item.discoverySourceId ? byId.get(item.discoverySourceId) : undefined;
      return { item, ...m, discovery: src ? { lastSuccessAt: src.lastSuccessAt, lastError: src.lastError, category: src.category } : null };
    }),
  );
  return <WatchlistView entries={entries} categories={categories} now={new Date().toISOString()} base="" save={saveWatch} remove={deleteWatch} />;
}
