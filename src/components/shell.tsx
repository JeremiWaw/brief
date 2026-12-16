import Link from "next/link";
import { Newspaper, LayoutGrid, Eye, Search, Settings, Rows3 } from "lucide-react";
import type { Category } from "@/lib/types";
import { NavLink } from "./nav-link";

export function Shell({
  base,
  categories,
  demo = false,
  topRight,
  children,
}: {
  base: string;
  categories: Category[];
  demo?: boolean;
  topRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const home = base || "/";
  return (
    <div className="min-h-dvh">
      <a href="#main" className="skip-link rounded bg-accent px-3 py-2 text-accent-ink">Skip to content</a>
      {demo ? (
        <div role="note" className="bg-ink text-bg text-center text-xs sm:text-sm px-4 py-2">
          <strong>Public demo.</strong> Fictional sample stories, not current news. No sign-in, refresh or AI.{" "}
          <Link href="/login" className="underline underline-offset-2">Owner sign-in</Link>
        </div>
      ) : null}
      <div className="mx-auto flex max-w-[1320px]">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 overflow-y-auto border-r border-rule px-5 py-6 lg:flex" aria-label="Sidebar">
          <Link href={home} className="headline text-[1.6rem] tracking-tight">
            Brief<span className="text-accent">.</span>
          </Link>
          <nav aria-label="Primary" className="flex flex-col gap-0.5 text-[0.95rem]">
            <NavLink href={home} exact icon={<Newspaper size={18} />}>Today</NavLink>
            <NavLink href={`${base}/feed`} icon={<Rows3 size={18} />}>All stories</NavLink>
            <NavLink href={`${base}/watchlist`} icon={<Eye size={18} />}>Watchlist</NavLink>
            <NavLink href={`${base}/search`} icon={<Search size={18} />}>Search</NavLink>
            <NavLink href={`${base}/settings`} icon={<Settings size={18} />}>Settings</NavLink>
          </nav>
          <div>
            <h2 className="kicker mb-2 text-ink-3">Categories</h2>
            <nav aria-label="Categories" className="flex flex-col gap-0.5 text-[0.92rem]">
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
            <div className="flex items-center gap-2">{topRight}</div>
          </header>
          {topRight ? <div className="hidden lg:flex justify-end px-8 pt-5">{topRight}</div> : null}
          <main id="main" className="px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-16">{children}</main>
        </div>
      </div>

      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-bg/95 backdrop-blur lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          <li><NavLink href={home} exact mobile icon={<Newspaper size={21} />}>Today</NavLink></li>
          <li><NavLink href={`${base}/categories`} mobile icon={<LayoutGrid size={21} />} alsoActive={`${base}/feed`}>Categories</NavLink></li>
          <li><NavLink href={`${base}/watchlist`} mobile icon={<Eye size={21} />}>Watchlist</NavLink></li>
          <li><NavLink href={`${base}/search`} mobile icon={<Search size={21} />}>Search</NavLink></li>
          <li><NavLink href={`${base}/settings`} mobile icon={<Settings size={21} />}>Settings</NavLink></li>
        </ul>
      </nav>
    </div>
  );
}
