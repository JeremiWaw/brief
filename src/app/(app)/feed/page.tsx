import { FeedView } from "@/components/feed-view";
import { requireUser } from "@/lib/auth/session";
import { feedArticles, getCategories, getSourceAffinity, listSources, listWatchlist, localize } from "@/lib/repo";
import { rankStories } from "@/lib/rank";
import { SUBTOPICS } from "@/lib/topics";
import { aiConfigured } from "@/lib/ai/provider";
import { needsTranslation } from "@/lib/ai/translate";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { setViewMode } from "../actions";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.feed };
}

const PAGE = 90;

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const user = await requireUser();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const prefs = await getOwnerPrefs(user.id);
  const lang = prefs.language;
  const t = tr(lang).feed;
  const [categories, sources, watchlist, sourceAffinity] = await Promise.all([
    getCategories(lang), listSources(user.id), listWatchlist(user.id), getSourceAffinity(user.id),
  ]);
  const category = categories.find((c) => c.slug === str("category"))?.slug;
  const sourceId = sources.find((s) => s.id === str("source"))?.id;
  const topic = category ? SUBTOPICS[category]?.find((s) => s.key === str("topic"))?.key : undefined;
  const sort = str("sort") === "relevance" ? "relevance" : "date";
  const view = str("view") === "list" || str("view") === "grid" ? (str("view") as "grid" | "list") : prefs.viewMode;
  const before = str("before") && !Number.isNaN(Date.parse(str("before")!)) ? str("before") : undefined;
  const since = str("since") && !Number.isNaN(Date.parse(str("since")!)) ? new Date(str("since")!).toISOString() : undefined;

  const articles = await feedArticles(user.id, {
    category, sourceId, before, topic, fetchedAfter: since, limit: PAGE, onlyLang: prefs.onlyMyLanguage ? lang : null,
  });
  const now = new Date();
  // Explicit category/source filters show everything there, even if the category is muted on Today.
  const interest = category || sourceId ? {} : prefs.categoryInterest;
  let stories = rankStories(articles, { now, categoryInterest: interest, watchlist, sourceAffinity, preferLanguage: lang });
  if (sort === "date") stories = stories.sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt));
  stories = await localize(user.id, stories, lang);

  const oldest = articles.at(-1)?.sortAt;
  const keep = { ...(category ? { category } : {}), ...(sourceId ? { source: sourceId } : {}), ...(topic ? { topic } : {}), ...(since ? { since } : {}) };
  const older = articles.length === PAGE && oldest ? new URLSearchParams({ ...keep, sort, view, before: oldest }) : null;
  const catName = categories.find((c) => c.slug === category)?.name;
  const srcList = sources.filter((s) => s.status === "active" && (!category || s.category === category)).map((s) => ({ id: s.id, name: s.name }));
  const translate = aiConfigured() ? stories.filter((s) => needsTranslation(s, lang)).slice(0, 40).map((s) => s.id) : [];

  return (
    <FeedView
      title={since ? t.newSinceTitle : (catName ?? t.title)}
      subtitle={`${t.count(stories.length)}${before ? t.older : ""}`}
      stories={stories}
      categories={categories}
      sources={srcList}
      topics={category ? (SUBTOPICS[category] ?? []).map((s) => ({ value: s.key, label: s[lang] })) : []}
      category={category}
      sort={sort}
      view={view}
      base=""
      now={now.toISOString()}
      lang={lang}
      olderHref={older ? `/feed?${older}` : null}
      persistView={setViewMode}
      translate={translate}
    />
  );
}
