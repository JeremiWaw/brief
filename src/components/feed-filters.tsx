"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { LayoutGrid, List } from "lucide-react";
import { useTransition } from "react";
import { tr, type Lang } from "@/lib/i18n";

type Opt = { value: string; label: string };

export function FeedFilters({
  lang,
  categories,
  sources,
  topics = [],
  sort,
  view,
  showCategory = true,
  showSort = true,
  persistView,
}: {
  lang: Lang;
  categories: Opt[];
  sources: Opt[];
  topics?: Opt[];
  sort: string;
  view: "grid" | "list";
  showCategory?: boolean;
  showSort?: boolean;
  persistView?: (mode: "grid" | "list") => Promise<void>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const t = tr(lang).feed;

  function set(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "category") {
      next.delete("source");
      next.delete("topic");
    }
    next.delete("before");
    start(() => router.push(`${pathname}?${next.toString()}`));
  }

  function setView(v: "grid" | "list") {
    set("view", v);
    if (persistView) void persistView(v);
  }

  const select = "rounded-lg border border-rule bg-surface px-2.5 py-1.5 text-sm max-w-[11rem]";
  return (
    <div className={`flex flex-wrap items-center gap-2 ${pending ? "opacity-70" : ""}`}>
      {showCategory ? (
        <label className="sr-only" htmlFor="f-cat">{t.category}</label>
      ) : null}
      {showCategory ? (
        <select id="f-cat" className={select} value={params.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}>
          <option value="">{t.allCategories}</option>
          {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      ) : null}
      {topics.length ? (
        <>
          <label className="sr-only" htmlFor="f-topic">{t.topic}</label>
          <select id="f-topic" className={select} value={params.get("topic") ?? ""} onChange={(e) => set("topic", e.target.value)}>
            <option value="">{t.allTopics}</option>
            {topics.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </>
      ) : null}
      <label className="sr-only" htmlFor="f-src">{t.source}</label>
      <select id="f-src" className={select} value={params.get("source") ?? ""} onChange={(e) => set("source", e.target.value)}>
        <option value="">{t.allSources}</option>
        {sources.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
      {showSort ? (
        <>
          <label className="sr-only" htmlFor="f-sort">{t.sort}</label>
          <select id="f-sort" className={select} value={sort} onChange={(e) => set("sort", e.target.value)}>
            <option value="date">{t.newest}</option>
            <option value="relevance">{t.relevant}</option>
          </select>
        </>
      ) : null}
      <div className="ml-auto inline-flex rounded-lg border border-rule p-0.5" role="group" aria-label={t.layout}>
        <button type="button" onClick={() => setView("grid")} aria-pressed={view === "grid"} className={`rounded-md p-1.5 ${view === "grid" ? "bg-surface-2 text-ink" : "text-ink-3"}`}>
          <LayoutGrid size={16} aria-hidden /><span className="sr-only">{t.grid}</span>
        </button>
        <button type="button" onClick={() => setView("list")} aria-pressed={view === "list"} className={`rounded-md p-1.5 ${view === "list" ? "bg-surface-2 text-ink" : "text-ink-3"}`}>
          <List size={16} aria-hidden /><span className="sr-only">{t.list}</span>
        </button>
      </div>
    </div>
  );
}
