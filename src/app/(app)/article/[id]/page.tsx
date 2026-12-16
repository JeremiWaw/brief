import { notFound } from "next/navigation";
import { ArticleView } from "@/components/article-view";
import { requireUser } from "@/lib/auth/session";
import { getArticle, getCategories, localize } from "@/lib/repo";
import { getCachedSummary } from "@/lib/ai/summary";
import { aiConfigured } from "@/lib/ai/provider";
import { needsTranslation } from "@/lib/ai/translate";
import { currentLang } from "@/lib/i18n-server";
import { setFeedback, summarizeArticle } from "../../actions";

export default async function ArticlePage({ params }: PageProps<"/article/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const lang = await currentLang();
  const data = await getArticle(user.id, id);
  if (!data) notFound();
  // The summary cache is keyed on the original text, so look it up before swapping in a translation.
  const [categories, summary] = await Promise.all([getCategories(lang), getCachedSummary(user.id, data.article, lang)]);
  const [article] = await localize(user.id, [data.article], lang);
  const [sameStory, moreFromSource] = await Promise.all([localize(user.id, data.sameStory, lang), localize(user.id, data.moreFromSource, lang)]);
  const translate = aiConfigured() ? [article, ...moreFromSource].filter((a) => needsTranslation(a, lang)).map((a) => a.id) : [];
  return (
    <ArticleView
      article={article}
      sameStory={sameStory}
      moreFromSource={moreFromSource}
      categoryName={categories.find((c) => c.slug === article.category)?.name ?? article.category}
      now={new Date().toISOString()}
      base=""
      lang={lang}
      summary={summary}
      aiState={aiConfigured() ? "available" : "unconfigured"}
      summarize={summarizeArticle}
      feedback={setFeedback}
      translate={translate}
    />
  );
}

export async function generateMetadata({ params }: PageProps<"/article/[id]">) {
  const user = await requireUser();
  const lang = await currentLang();
  const data = await getArticle(user.id, (await params).id);
  if (!data) return { title: "Brief" };
  const [article] = await localize(user.id, [data.article], lang);
  return { title: article.title };
}
