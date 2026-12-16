"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/** Requests AI digest generation after the page has rendered from cache, then re-renders with the cached result. */
export function BriefAiLoader() {
  const router = useRouter();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    fetch("/api/brief", { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .then(() => router.refresh())
      .catch(() => {});
  }, [router]);
  return <p className="mt-2 text-xs text-ink-3" aria-live="polite">Preparing AI summary…</p>;
}
