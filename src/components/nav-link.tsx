"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLinkProps = { href: string; children: React.ReactNode; icon: React.ReactNode; exact: boolean; mobile?: boolean };

export function NavLink({ href, children, icon, exact, mobile = false }: NavLinkProps) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const current = active ? "page" : undefined;
  if (mobile) {
    return (
      <Link href={href} aria-current={current} className={`flex flex-col items-center gap-0.5 py-2 text-[0.68rem] font-medium ${active ? "text-accent" : "text-ink-3"}`}>
        {icon}
        <span>{children}</span>
      </Link>
    );
  }
  return (
    <Link
      href={href}
      aria-current={current}
      className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 transition-colors ${active ? "bg-surface-2 font-semibold text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}
    >
      <span className={active ? "text-accent" : ""}>{icon}</span>
      {children}
    </Link>
  );
}
