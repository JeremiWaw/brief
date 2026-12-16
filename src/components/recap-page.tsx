import Link from "next/link";
import type { Category, Recap } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { RecapCard } from "./recap";

export function RecapPageView({ recap, categories, lang, base, period, aiLoad }: {
  recap: Recap; categories: Category[]; lang: Lang; base: string; period: "day" | "week"; aiLoad?: { translate: string[] };
}) {
  const t = tr(lang).recap;
  const tab = (p: "day" | "week", label: string) => (
    <Link href={`${base}/recap${p === "week" ? "?period=week" : ""}`} aria-current={period === p ? "page" : undefined}
      className={`rounded-md px-4 py-1.5 text-sm ${period === p ? "bg-surface-2 font-semibold text-ink" : "text-ink-2 hover:text-ink"}`}>
      {label}
    </Link>
  );
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-3">
        <h1 className="headline text-[2.2rem] sm:text-[2.6rem]">{t.title}</h1>
        <nav aria-label={t.periodTabs} className="inline-flex rounded-lg border border-rule p-0.5">
          {tab("day", t.day)}
          {tab("week", t.week)}
        </nav>
      </header>
      <RecapCard recap={recap} categories={categories} lang={lang} base={base} aiLoad={aiLoad} />
    </div>
  );
}
