import { notFound } from "next/navigation";
import { ArticleView } from "@/components/article-view";
import { demoArticle } from "@/demo/data";
import { DEMO_NOW, demoArticles, demoCategories } from "@/demo/fixtures";

export function generateStaticParams() {
  return demoArticles.map((a) => ({ id: a.id }));
}

export default async function DemoArticle({ params }: PageProps<"/demo/article/[id]">) {
  const data = demoArticle((await params).id);
  if (!data) notFound();
  return (
    <ArticleView {...data} categoryName={demoCategories.find((c) => c.slug === data.article.category)?.name ?? ""}
      now={DEMO_NOW} base="/demo" lang="en" summary={null} aiState="demo" />
  );
}
