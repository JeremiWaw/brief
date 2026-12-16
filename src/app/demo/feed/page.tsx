import { FeedView } from "@/components/feed-view";
import { demoFeed } from "@/demo/data";
import { DEMO_NOW, demoCategories, demoSources } from "@/demo/fixtures";

export const metadata = { title: "Stories" };

export default async function DemoFeed({ searchParams }: PageProps<"/demo/feed">) {
  const sp = await searchParams;
  const category = demoCategories.find((c) => c.slug === sp.category)?.slug;
  const sourceId = demoSources.find((s) => s.id === sp.source)?.id;
  const sort = sp.sort === "relevance" ? "relevance" : "date";
  const view = sp.view === "list" ? "list" : "grid";
  const stories = demoFeed({ category, sourceId, sort });
  return (
    <FeedView
      title={demoCategories.find((c) => c.slug === category)?.name ?? "All stories"}
      subtitle={`${stories.length} fictional sample stories.`}
      stories={stories} categories={demoCategories}
      sources={demoSources.filter((s) => s.status === "active" && (!category || s.category === category)).map((s) => ({ id: s.id, name: s.name }))}
      category={category} sort={sort} view={view} base="/demo" now={DEMO_NOW}
    />
  );
}
