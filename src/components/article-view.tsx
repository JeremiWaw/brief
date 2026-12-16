import Link from "next/link";
import { ArrowLeft, Sparkles, Info } from "lucide-react";
import type { Article } from "@/lib/types";
import type { ArticleSummary } from "@/lib/ai/summary";
import { fullDate, langLabel } from "@/lib/format";
import { tr, type Lang } from "@/lib/i18n";
import { StoryImage } from "./story-image";
import { ExternalLink, RowStory } from "./story";
import { ArticleActions } from "./article-actions";
import { AiLoader } from "./ai-loader";

export function ArticleView({
  article: a,
  sameStory,
  moreFromSource,
  categoryName,
  now,
  base,
  lang,
  summary,
  aiState,
  summarize,
  feedback,
  translate,
}: {
  article: Article;
  sameStory: Article[];
  moreFromSource: Article[];
  categoryName: string;
  now: string;
  base: string;
  lang: Lang;
  summary: { summary: ArticleSummary; model: string } | null;
  aiState: "available" | "unconfigured" | "demo";
  summarize?: (id: string) => Promise<{ error?: string }>;
  feedback?: (id: string, v: -1 | 0 | 1) => Promise<void>;
  translate?: string[];
}) {
  const t = tr(lang).article;
  const st = tr(lang).story;
  const langName = a.translatedFrom ? langLabel(a.translatedFrom, lang) : a.language ? langLabel(a.language, lang) : null;
  const displaySource = a.isDiscovery && a.author ? a.author : a.sourceName;
  return (
    <article className="mx-auto max-w-3xl">
      {translate?.length ? <AiLoader translate={translate} /> : null}
      <Link href={`${base}/feed?category=${a.category}`} className="mb-5 inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink">
        <ArrowLeft size={15} aria-hidden /> {categoryName}
      </Link>
      <p className="kicker text-accent">{categoryName}</p>
      <h1 className="headline mt-2 text-[2rem] sm:text-[2.7rem]" lang={a.translatedFrom ? lang : (a.language ?? undefined)}>{a.title}</h1>
      {a.originalTitle ? (
        <p className="mt-2 text-sm text-ink-3">
          <span className="rounded bg-surface-2 px-1.5 text-[0.7rem]" title={st.translatedTitle(langName ?? "?")}>{st.translated}</span>{" "}
          {t.original}: <span lang={a.translatedFrom}>{a.originalTitle}</span>
        </p>
      ) : null}
      <p className="mt-3 text-sm text-ink-2">
        <span className="font-semibold text-ink">{displaySource}</span>
        {a.isDiscovery ? <> · {t.foundVia(a.sourceName)}</> : null}
        {a.author && !a.isDiscovery ? <> · {a.author}</> : null}
        {a.publishedAt ? <> · <time dateTime={a.publishedAt}>{fullDate(a.publishedAt, lang)}</time></> : <> · {t.fetched(fullDate(a.fetchedAt, lang))}</>}
        {langName ? <> · {langName}</> : null}
      </p>

      {a.imageUrl ? <StoryImage src={a.imageUrl} label={a.title} ratio="16/9" className="mt-6 rounded-xl" sizes="(min-width: 768px) 768px, 100vw" /> : null}

      <div className="mt-6 space-y-4">
        {a.snippet ? (
          <div>
            <p className="kicker mb-1 text-ink-3">{t.preview}</p>
            <p className="text-lg leading-relaxed" lang={a.translatedFrom ? lang : (a.language ?? undefined)}>{a.snippet}</p>
          </div>
        ) : (
          <p className="text-ink-2">{t.headlineOnly}</p>
        )}
        <ExternalLink href={a.url} lang={lang} className="rounded-full bg-ink px-5 py-2.5 font-semibold text-bg hover:opacity-90">
          {t.readOn(displaySource)}
        </ExternalLink>
      </div>

      <section aria-labelledby="ai-h" className="mt-8 rounded-xl border border-rule bg-surface p-5">
        <h2 id="ai-h" className="flex items-center gap-2 font-semibold">
          <Sparkles size={16} className="text-accent" aria-hidden /> {t.aiSummary}
        </h2>
        {summary ? (
          <div className="mt-3 space-y-3">
            <p className="leading-relaxed" lang={summary.summary.language}>{summary.summary.summary}</p>
            {summary.summary.whyItMatters ? (
              <p className="leading-relaxed" lang={summary.summary.language}>
                <span className="font-semibold">{t.whyItMatters}</span>{summary.summary.whyItMatters}
              </p>
            ) : null}
            <p className="flex gap-1.5 text-xs text-ink-3">
              <Info size={13} className="mt-px shrink-0" aria-hidden />
              {t.generatedBy(summary.model)}
            </p>
          </div>
        ) : aiState === "available" && summarize ? (
          <ArticleActions mode="summarize" articleId={a.id} summarize={summarize} disabled={!a.snippet} lang={lang} />
        ) : (
          <p className="mt-2 text-sm text-ink-2">{aiState === "demo" ? t.aiDemo : t.aiOff}</p>
        )}
      </section>

      {feedback ? (
        <div className="mt-6">
          <ArticleActions mode="feedback" articleId={a.id} feedback={feedback} current={a.feedback ?? null} lang={lang} />
        </div>
      ) : null}

      {sameStory.length > 0 ? (
        <section aria-labelledby="rel-h" className="mt-10">
          <h2 id="rel-h" className="headline border-b-2 border-ink pb-2 text-[1.5rem]">{t.alsoCovered}</h2>
          <ul className="divide-y divide-rule">
            {sameStory.map((r) => (
              <li key={r.id} className="flex items-baseline justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="text-sm font-semibold">{r.isDiscovery && r.author ? r.author : r.sourceName}</span>
                  <span className="block truncate text-ink-2">{r.title}</span>
                </span>
                <ExternalLink href={r.url} lang={lang} className="shrink-0 text-sm font-medium">{t.open}</ExternalLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {moreFromSource.length > 0 ? (
        <section aria-labelledby="more-h" className="mt-10">
          <h2 id="more-h" className="headline border-b-2 border-ink pb-2 text-[1.5rem]">{t.moreFrom(a.sourceName)}</h2>
          <div className="divide-y divide-rule">
            {moreFromSource.map((s) => <RowStory key={s.id} s={s} now={now} base={base} lang={lang} />)}
          </div>
        </section>
      ) : null}
    </article>
  );
}
