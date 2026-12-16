import { WatchlistView } from "@/components/watchlist-view";
import { demoWatchEntries } from "@/demo/data";
import { DEMO_NOW, demoCategories } from "@/demo/fixtures";

export const metadata = { title: "Watchlist" };

export default function DemoWatchlist() {
  return <WatchlistView entries={demoWatchEntries()} categories={demoCategories} now={DEMO_NOW} base="/demo" lang="en" />;
}
