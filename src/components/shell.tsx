import Link from "next/link";
import { Newspaper, LayoutGrid, Eye, Search, Settings, Rows3, ListChecks } from "lucide-react";
import type { Category } from "@/lib/types";
import { tr, type Lang } from "@/lib/i18n";
import { NavLink } from "./nav-link";

export function Shell({
  base,
  categories,
  lang,
  demo = false,
  topRight,
  children,
}: {
  base: string;
  categories: Category[];
  lang: Lang;
  demo?: boolean;
  topRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const home = base || "/";
  const t = tr(lang);
  return (
    <div className="min-h-dvh">
      <a href="#main" className="skip-link rounded bg-accent px-3 py-2 text-accent-ink">{t.nav.skip}</a>
      {demo ? (
        <div role="note" className="bg-ink text-bg text-center text-xs sm:text-sm px-4 py-2">
          <strong>{t.demo.banner}</strong> {t.demo.bannerText}{" "}
          <Link href="/login" className="underline underline-offset-2">{t.demo.ownerSignIn}</Link>
        </div>
      ) : null}
      <div className="mx-auto flex max-w-[1320px]">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r border-rule px-5 py-6 lg:flex" aria-label={t.nav.sidebar}>
          <Link href={home} className="headline text-[1.6rem] tracking-tight">
            Brief<span className="text-accent">.</span>
          </Link>
          <nav aria-label={t.nav.primary} className="flex flex-col gap-0.5 text-[0.95rem]">
            <NavLink href={home} exact icon={<Newspaper size={18} />}>{t.nav.today}</NavLink>
            <NavLink href={`${base}/recap`} icon={<ListChecks size={18} />}>{t.nav.recap}</NavLink>
            <NavLink href={`${base}/feed`} icon={<Rows3 size={18} />}>{t.nav.allStoriesLong}</NavLink>
            <NavLink href={`${base}/watchlist`} icon={<Eye size={18} />}>{t.nav.watchlist}</NavLink>
            <NavLink href={`${base}/search`} icon={<Search size={18} />}>{t.nav.search}</NavLink>
            <NavLink href={`${base}/settings`} icon={<Settings size={18} />}>{t.nav.settings}</NavLink>
          </nav>
          <div>
            <h2 className="kicker mb-2 text-ink-3">{t.nav.categories}</h2>
            <nav aria-label={t.nav.categories} className="flex flex-col gap-0.5 text-[0.92rem]">
              {categories.map((c) => (
                <NavLink key={c.slug} href={`${base}/feed?category=${c.slug}`} matchQuery={`category=${c.slug}`}>
                  {c.name}
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-rule bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
            <Link href={home} className="headline text-[1.4rem]">Brief<span className="text-accent">.</span></Link>
            <div className="flex items-center gap-2">
              {topRight}
              <Link href={`${base}/search`} className="rounded-full border border-rule p-2 text-ink-2 hover:bg-surface-2" aria-label={t.nav.search}>
                <Search size={16} aria-hidden />
              </Link>
            </div>
          </header>
          {topRight ? <div className="hidden lg:flex justify-end px-8 pt-5">{topRight}</div> : null}
          <main id="main" className="px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-16">{children}</main>
        </div>
      </div>

      <nav aria-label={t.nav.primary} className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-bg/95 backdrop-blur lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          <li><NavLink href={home} exact mobile icon={<Newspaper size={21} />}>{t.nav.today}</NavLink></li>
          <li><NavLink href={`${base}/recap`} mobile icon={<ListChecks size={21} />}>{t.nav.recap}</NavLink></li>
          <li><NavLink href={`${base}/categories`} mobile icon={<LayoutGrid size={21} />} alsoActive={`${base}/feed`}>{t.nav.categories}</NavLink></li>
          <li><NavLink href={`${base}/watchlist`} mobile icon={<Eye size={21} />}>{t.nav.watchlist}</NavLink></li>
          <li><NavLink href={`${base}/settings`} mobile icon={<Settings size={21} />}>{t.nav.settings}</NavLink></li>
        </ul>
      </nav>
    </div>
  );
}
