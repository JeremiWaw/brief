import Link from "next/link";
import type { WeekChoice } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";

export function WeekTabs({ base, current, lang }: { base: string; current: WeekChoice; lang: Lang }) {
  const t = tr(lang).week;
  const tabs: { key: WeekChoice; label: string }[] = [
    { key: "current", label: t.current },
    { key: "previous", label: t.previous },
  ];
  return (
    <nav aria-label={t.tabs} className="inline-flex rounded-lg border border-rule p-0.5">
      {tabs.map(({ key, label }) => (
        <Link
          key={key}
          href={key === "current" ? `${base}/week` : `${base}/week?w=previous`}
          aria-current={current === key ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 text-sm sm:px-4 ${current === key ? "bg-surface-2 font-semibold text-ink" : "text-ink-2 hover:text-ink"}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
