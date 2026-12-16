import { FeedView } from "@/components/feed-view";
import { requireUser } from "@/lib/auth/session";
import { feedArticles, getCategories, getPreferences, getSourceAffinity, listSources, listWatchlist } from "@/lib/repo";
import { rankStories } from "@/lib/rank";
import { setViewMode } from "../actions";

export const metadata = { title: "Stories" };

const PAGE = 90;

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const user = await requireUser();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const [categories, prefs, sources, watchlist, sourceAffinity] = await Promise.all([
    getCategories(), getPreferences(user.id), listSources(user.id), listWatchlist(user.id), getSourceAffinity(user.id),
  ]);
  const category = categories.find((c) => c.slug === str("category"))?.slug;
  const sourceId = sources.find((s) => s.id === str("source"))?.id;
  const sort = str("sort") === "relevance" ? "relevance" : "date";
  const view = str("view") === "list" || str("view") === "grid" ? (str("view") as "grid" | "list") : prefs.viewMode;
  const before = str("before") && !Number.isNaN(Date.parse(str("before")!)) ? str("before") : undefined;

  const articles = await feedArticles(user.id, { category, sourceId, before, limit: PAGE });
  const now = new Date();
  // Explicit category/source filters show everything there, even if the category is muted on Today.
  const interest = category || sourceId ? {} : prefs.categoryInterest;
  let stories = rankStories(articles, { now, categoryInterest: interest, priorityTopics: prefs.priorityTopics, watchlist, sourceAffinity });
  if (sort === "date") stories = stories.sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt));

  const oldest = articles.at(-1)?.sortAt;
  const older = articles.length === PAGE && oldest ? new URLSearchParams({ ...(category ? { category } : {}), ...(sourceId ? { source: sourceId } : {}), sort, view, before: oldest }) : null;
  const catName = categories.find((c) => c.slug === category)?.name;
  const srcList = sources.filter((s) => s.status === "active" && (!category || s.category === category)).map((s) => ({ id: s.id, name: s.name }));

  return (
    <FeedView
      title={catName ?? "All stories"}
      subtitle={`${stories.length} ${stories.length === 1 ? "story" : "stories"}${before ? " (older)" : ""}, duplicates from multiple sources grouped.`}
      stories={stories}
      categories={categories}
      sources={srcList}
      category={category}
      sort={sort}
      view={view}
      base=""
      now={now.toISOString()}
      olderHref={older ? `/feed?${older}` : null}
      persistView={setViewMode}
    />
  );
}
