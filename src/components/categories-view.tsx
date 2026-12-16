import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Category } from "@/lib/types";

export function CategoriesView({ categories, counts, base }: { categories: Category[]; counts: Record<string, { total: number; recent: number }>; base: string }) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="headline mb-6 border-b-2 border-ink pb-3 text-[2.2rem]">Categories</h1>
      <ul className="divide-y divide-rule">
        <li>
          <Link href={`${base}/feed`} className="flex items-center justify-between py-4">
            <span className="headline text-xl">All stories</span>
            <ChevronRight size={18} className="text-ink-3" aria-hidden />
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.slug}>
            <Link href={`${base}/feed?category=${c.slug}`} className="flex items-center justify-between gap-4 py-4">
              <span>
                <span className="headline text-xl">{c.name}</span>
                <span className="block text-sm text-ink-3">
                  {counts[c.slug]?.recent ?? 0} in the last 24h · {counts[c.slug]?.total ?? 0} stored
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
