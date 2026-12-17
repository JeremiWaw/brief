import Link from "next/link";
import { CalendarRange, Eye, Newspaper, Settings } from "lucide-react";
import { tr, type Lang } from "@/lib/i18n";
import { NavLink } from "./nav-link";

export function Shell({ base, lang, demo = false, topRight, children }: {
  base: string;
  lang: Lang;
  demo?: boolean;
  topRight: React.ReactNode;
  children: React.ReactNode;
}) {
  const home = base || "/";
  const t = tr(lang).nav;
  const links = [
    { href: home, exact: true, label: t.today, Icon: Newspaper },
    { href: `${base}/week`, exact: false, label: t.week, Icon: CalendarRange },
    { href: `${base}/follows`, exact: false, label: t.follows, Icon: Eye },
    { href: `${base}/settings`, exact: false, label: t.settings, Icon: Settings },
  ];
  return (
    <div className="min-h-dvh">
      <a href="#main" className="skip-link rounded bg-accent px-3 py-2 text-accent-ink">{t.skip}</a>
      {demo ? <DemoBanner lang={lang} /> : null}
      <div className="mx-auto flex max-w-[1240px]">
        <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-6 border-r border-rule px-5 py-6 lg:flex" aria-label={t.sidebar}>
          <Logo href={home} className="text-[1.6rem]" />
          <nav aria-label={t.primary} className="flex flex-col gap-0.5 text-[0.95rem]">
            {links.map(({ href, exact, label, Icon }) => (
              <NavLink key={href} href={href} exact={exact} icon={<Icon size={18} aria-hidden />}>{label}</NavLink>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-rule bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
            <Logo href={home} className="text-[1.4rem]" />
            {topRight}
          </header>
          <div className="hidden justify-end px-10 pt-5 lg:flex">{topRight}</div>
          <main id="main" className="px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-16">{children}</main>
        </div>
      </div>
      <nav aria-label={t.primary} className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-bg/95 backdrop-blur lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {links.map(({ href, exact, label, Icon }) => (
            <li key={href}><NavLink href={href} exact={exact} mobile icon={<Icon size={21} aria-hidden />}>{label}</NavLink></li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function Logo({ href, className }: { href: string; className: string }) {
  return <Link href={href} tabIndex={-1} className={`headline tracking-tight ${className}`}>Brief<span className="text-accent">.</span></Link>;
}

function DemoBanner({ lang }: { lang: Lang }) {
  const t = tr(lang).demo;
  return (
    <div role="note" className="bg-ink px-4 py-2 text-center text-xs text-bg sm:text-sm">
      <strong>{t.banner}</strong> {t.bannerText}{" "}
      <Link href="/login" className="underline underline-offset-2">{t.ownerSignIn}</Link>
    </div>
  );
}
