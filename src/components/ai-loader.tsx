"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * Asks the server to generate the AI recap and/or translate the given stories after the page rendered from cache,
 * then re-renders if anything new was produced. Runs once per mount; the server enforces budgets and caching.
 */
export function AiLoader({ period, week, translate, label }: { period?: "day" | "week"; week?: "current" | "previous"; translate?: string[]; label?: string }) {
  const router = useRouter();
  const started = useRef(false);
  const key = `${period ?? ""}${period === "week" && week === "previous" ? ":previous" : ""}|${(translate ?? []).join(",")}`;
  useEffect(() => {
    if (started.current || key === "|") return;
    started.current = true;
    const [pw, ids] = key.split("|");
    const [p, w] = pw.split(":");
    fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ period: p || undefined, week: w || undefined, translate: ids ? ids.split(",") : undefined }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res: { changed?: boolean } | null) => {
        if (res?.changed) router.refresh();
      })
      .catch(() => {});
  }, [key, router]);
  return label ? <p className="mt-2 text-xs text-ink-3" aria-live="polite">{label}</p> : null;
}
