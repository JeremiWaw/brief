"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Asks the server to generate the AI recap and/or translate the given stories after the page rendered from cache,
 * then re-renders: always after a recap attempt (so a failure note replaces "preparing"), after translations only if
 * something new was stored. Runs once per mount; the server enforces budgets, caching and retry back-off.
 */
export function AiLoader({ period, week, translate, label }: { period?: "day" | "week"; week?: "current" | "previous"; translate?: string[]; label?: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [done, setDone] = useState(false);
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
        if (p || res?.changed) router.refresh();
      })
      .catch(() => {})
      .finally(() => setDone(true));
  }, [key, router]);
  return label && !done ? <p className="mt-2 text-xs text-ink-3" aria-live="polite">{label}</p> : null;
}
