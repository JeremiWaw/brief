"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, AlertTriangle, Check } from "lucide-react";
import type { RefreshResponse, SourceResult } from "@/lib/ingest/refresh";

type State =
  | { phase: "idle" }
  | { phase: "running"; done: number; total: number }
  | { phase: "done"; newArticles: number; failed: SourceResult[]; checked: number; nextEligibleAt: string | null }
  | { phase: "error"; message: string };

const OPEN_KEY = "brief-open-refresh-at";

function rel(iso: string | null): string {
  if (!iso) return "never";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

function until(iso: string | null): string | null {
  if (!iso) return null;
  const m = Math.max(1, Math.round((Date.parse(iso) - Date.now()) / 60000));
  return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}

export function RefreshController({ lastRefresh, autoOnOpen = true }: { lastRefresh: string | null; autoOnOpen?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ phase: "idle" });
  const [showDetails, setShowDetails] = useState(false);
  const running = useRef(false);

  const run = useCallback(
    async (trigger: "open" | "manual") => {
      if (running.current) return;
      running.current = true;
      const all: SourceResult[] = [];
      let total = 0;
      let next: string | null = null;
      setState({ phase: "running", done: 0, total: 0 });
      try {
        for (let i = 0; i < 12; i++) {
          const res = await fetch("/api/refresh", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ trigger }),
          });
          if (res.status === 401) {
            router.push("/login");
            return;
          }
          if (!res.ok) throw new Error(res.status === 429 ? "Too many refresh requests; try again shortly." : `Refresh failed (${res.status})`);
          const data = (await res.json()) as RefreshResponse;
          all.push(...data.results);
          if (i === 0) total = data.eligibleTotal;
          next = data.nextEligibleAt;
          setState({ phase: "running", done: all.length, total: Math.max(total, all.length) });
          if (data.remaining === 0 || data.results.length === 0) break;
        }
        const newArticles = all.reduce((n, r) => n + r.newArticles, 0);
        setState({ phase: "done", newArticles, failed: all.filter((r) => !r.ok), checked: all.length, nextEligibleAt: next });
        if (newArticles > 0 || all.length > 0) router.refresh();
      } catch (e) {
        setState({ phase: "error", message: (e as Error).message || "Network error. Showing cached stories." });
      } finally {
        running.current = false;
      }
    },
    [router],
  );

  useEffect(() => {
    if (!autoOnOpen) return;
    // On-open refresh once per app open (the server still enforces per-source cooldowns across devices).
    const t = setTimeout(() => {
      let last = 0;
      try {
        last = Number(sessionStorage.getItem(OPEN_KEY) ?? 0);
        sessionStorage.setItem(OPEN_KEY, String(Date.now()));
      } catch {}
      if (Date.now() - last > 10 * 60_000) void run("open");
    }, 0);
    return () => clearTimeout(t);
  }, [autoOnOpen, run]);

  let label: React.ReactNode = <>Updated {rel(lastRefresh)}</>;
  if (state.phase === "running") label = state.total ? <>Checking sources {state.done}/{state.total}…</> : <>Checking sources…</>;
  if (state.phase === "done") {
    if (state.checked === 0) label = <>Up to date{state.nextEligibleAt ? ` · next check in ${until(state.nextEligibleAt)}` : ""}</>;
    else label = state.newArticles > 0 ? <>{state.newArticles} new {state.newArticles === 1 ? "story" : "stories"}</> : <>No new stories</>;
  }
  if (state.phase === "error") label = <>{state.message}</>;

  const failed = state.phase === "done" ? state.failed : [];

  return (
    <div className="relative flex items-center gap-2 text-sm">
      <span className="text-ink-3 hidden sm:inline" aria-live="polite">{label}</span>
      <span className="sr-only sm:hidden" aria-live="polite">{label}</span>
      {failed.length > 0 ? (
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          aria-expanded={showDetails}
          className="inline-flex items-center gap-1 rounded-full border border-rule px-2 py-1 text-xs text-warn"
        >
          <AlertTriangle size={13} aria-hidden /> {failed.length} failed
        </button>
      ) : state.phase === "done" && state.checked > 0 ? (
        <Check size={15} className="text-ok" aria-hidden />
      ) : null}
      <button
        type="button"
        onClick={() => run("manual")}
        disabled={state.phase === "running"}
        className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-surface px-3 py-1.5 font-medium hover:bg-surface-2 disabled:opacity-60"
      >
        <RefreshCw size={14} className={state.phase === "running" ? "spin" : ""} aria-hidden />
        <span>{state.phase === "running" ? "Refreshing" : "Refresh"}</span>
      </button>
      {showDetails && failed.length > 0 ? (
        <div role="dialog" aria-label="Source errors" className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-rule bg-surface p-3 shadow-lg">
          <p className="mb-2 text-xs text-ink-3">Cached stories from these sources are kept. Details in Settings → Sources.</p>
          <ul className="space-y-1.5 text-xs">
            {failed.map((f) => (
              <li key={f.sourceId}>
                <span className="font-semibold">{f.name}</span>: <span className="text-err">{f.error}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
