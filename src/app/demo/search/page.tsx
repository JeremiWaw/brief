import { SearchView } from "@/components/search-view";
import { demoSearch } from "@/demo/data";
import { DEMO_NOW, demoArticles, demoCategories, demoSources } from "@/demo/fixtures";

export const metadata = { title: "Search" };

export default async function DemoSearchPage({ searchParams }: PageProps<"/demo/search">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 200) : "";
  const category = demoCategories.find((c) => c.slug === sp.category)?.slug;
  const source = demoSources.find((s) => s.id === sp.source)?.id;
  return (
    <SearchView q={q} category={category} source={source} categories={demoCategories}
      sources={demoSources.filter((s) => s.status === "active").map((s) => ({ id: s.id, name: s.name }))}
      results={demoSearch(q, category, source)} searched={demoArticles.length} now={DEMO_NOW} base="/demo" lang="en" />
  );
}
