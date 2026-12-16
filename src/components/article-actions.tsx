"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ThumbsDown, ThumbsUp, Sparkles } from "lucide-react";
import { tr, type Lang } from "@/lib/i18n";

type Props =
  | { mode: "summarize"; articleId: string; summarize: (id: string) => Promise<{ error?: string }>; disabled?: boolean; lang: Lang }
  | { mode: "feedback"; articleId: string; feedback: (id: string, v: -1 | 0 | 1) => Promise<void>; current: -1 | 1 | null; lang: Lang };

export function ArticleActions(props: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const t = tr(props.lang).article;

  if (props.mode === "summarize") {
    return (
      <div className="mt-3">
        <button
          type="button"
          disabled={pending || props.disabled}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await props.summarize(props.articleId);
              if (r.error) setError(r.error);
              router.refresh();
            })
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-rule px-4 py-2 text-sm font-medium hover:bg-surface-2 disabled:opacity-60"
        >
          <Sparkles size={14} aria-hidden /> {pending ? t.summarizing : t.summarize}
        </button>
        <p className="mt-2 text-xs text-ink-3" aria-live="polite">
          {error ?? (props.disabled ? t.notEnough : t.summarizeHint)}
        </p>
      </div>
    );
  }

  const set = (v: -1 | 1) =>
    start(async () => {
      await props.feedback(props.articleId, props.current === v ? 0 : v);
      router.refresh();
    });
  const btn = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm disabled:opacity-60";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
      <span>{t.tune}</span>
      <button type="button" disabled={pending} aria-pressed={props.current === 1} onClick={() => set(1)} className={`${btn} ${props.current === 1 ? "border-ink bg-ink text-bg" : "border-rule"}`}>
        <ThumbsUp size={14} aria-hidden /> {t.more}
      </button>
      <button type="button" disabled={pending} aria-pressed={props.current === -1} onClick={() => set(-1)} className={`${btn} ${props.current === -1 ? "border-ink bg-ink text-bg" : "border-rule"}`}>
        <ThumbsDown size={14} aria-hidden /> {t.less}
      </button>
    </div>
  );
}
