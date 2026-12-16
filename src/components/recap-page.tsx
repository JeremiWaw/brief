import Link from "next/link";
import type { Category, Recap } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { RecapCard } from "./recap";

export function RecapPageView({ recap, categories, lang, base, period, week = "current", aiLoad }: {
  recap: Recap; categories: Category[]; lang: Lang; base: string; period: "day" | "week"; week?: "current" | "previous"; aiLoad?: { translate: string[] };
}) {
  const t = tr(lang).recap;
  const current = period === "day" ? "day" : week === "previous" ? "prev" : "week";
  const tab = (key: "day" | "week" | "prev", href: string, label: string) => (
    <Link href={`${base}/recap${href}`} aria-current={current === key ? "page" : undefined}
      className={`rounded-md px-3 py-1.5 text-sm sm:px-4 ${current === key ? "bg-surface-2 font-semibold text-ink" : "text-ink-2 hover:text-ink"}`}>
      {label}
    </Link>
  );
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-3">
        <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">{t.title}</h1>
        <nav aria-label={t.periodTabs} className="inline-flex rounded-lg border border-rule p-0.5">
          {tab("day", "", t.day)}
          {tab("week", "?period=week", t.thisWeek)}
          {tab("prev", "?period=week&w=prev", t.lastWeek)}
        </nav>
      </header>
      <RecapCard recap={recap} categories={categories} lang={lang} base={base} aiLoad={aiLoad} week={week} />
    </div>
  );
}
