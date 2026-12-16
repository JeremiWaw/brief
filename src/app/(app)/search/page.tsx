import { SearchView } from "@/components/search-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, listSources, searchArticles, storedArticleCount } from "@/lib/repo";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 200) : "";
  const [categories, sources] = await Promise.all([getCategories(), listSources(user.id)]);
  const category = categories.find((c) => c.slug === sp.category)?.slug;
  const source = sources.find((s) => s.id === sp.source)?.id;
  const res = q.trim() ? await searchArticles(user.id, q, { category, sourceId: source }) : null;
  const searched = res?.searched ?? (await storedArticleCount(user.id));
  return (
    <SearchView q={q} category={category} source={source} categories={categories}
      sources={sources.filter((s) => s.status === "active").map((s) => ({ id: s.id, name: s.name }))}
      results={res?.articles ?? null} searched={searched} now={new Date().toISOString()} base="" />
  );
}
