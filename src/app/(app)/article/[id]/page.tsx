import { notFound } from "next/navigation";
import { ArticleView } from "@/components/article-view";
import { requireUser } from "@/lib/auth/session";
import { getArticle, getCategories } from "@/lib/repo";
import { getCachedSummary } from "@/lib/ai/summary";
import { aiConfigured } from "@/lib/ai/provider";
import { setFeedback, summarizeArticle } from "../../actions";

export default async function ArticlePage({ params }: PageProps<"/article/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const data = await getArticle(user.id, id);
  if (!data) notFound();
  const [categories, summary] = await Promise.all([getCategories(), getCachedSummary(user.id, data.article)]);
  return (
    <ArticleView
      {...data}
      categoryName={categories.find((c) => c.slug === data.article.category)?.name ?? data.article.category}
      now={new Date().toISOString()}
      base=""
      summary={summary}
      aiState={aiConfigured() ? "available" : "unconfigured"}
      summarize={summarizeArticle}
      feedback={setFeedback}
    />
  );
}

export async function generateMetadata({ params }: PageProps<"/article/[id]">) {
  const user = await requireUser();
  const data = await getArticle(user.id, (await params).id);
  return { title: data?.article.title ?? "Article" };
}
