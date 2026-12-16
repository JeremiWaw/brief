import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Category } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";

export function CategoriesView({ categories, counts, base, lang }: { categories: Category[]; counts: Record<string, { total: number; recent: number }>; base: string; lang: Lang }) {
  const t = tr(lang);
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="headline mb-6 border-b-2 border-ink pb-3 text-[2.2rem]">{t.categories.title}</h1>
      <ul className="divide-y divide-rule">
        <li>
          <Link href={`${base}/feed`} className="flex items-center justify-between py-4">
            <span className="headline text-xl">{t.nav.allStoriesLong}</span>
            <ChevronRight size={18} className="text-ink-3" aria-hidden />
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.slug}>
            <Link href={`${base}/feed?category=${c.slug}`} className="flex items-center justify-between gap-4 py-4">
              <span>
                <span className="headline text-xl">{c.name}</span>
                <span className="block text-sm text-ink-3">
                  {t.categories.counts(counts[c.slug]?.recent ?? 0, counts[c.slug]?.total ?? 0)}
                </span>
              </span>
              <ChevronRight size={18} className="text-ink-3" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
