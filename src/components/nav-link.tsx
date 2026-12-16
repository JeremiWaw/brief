"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export function NavLink({
  href,
  children,
  icon,
  exact,
  mobile,
  matchQuery,
  alsoActive,
}: {
  href: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  exact?: boolean;
  mobile?: boolean;
  matchQuery?: string;
  alsoActive?: string;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const path = href.split("?")[0];
  let active = exact ? pathname === path : pathname === path || pathname.startsWith(path + "/");
  if (alsoActive && pathname.startsWith(alsoActive)) active = true;
  if (matchQuery) {
    const [k, v] = matchQuery.split("=");
    active = pathname === path && search.get(k) === v;
  } else if (path.endsWith("/feed") && search.get("category")) {
    active = false;
  }

  if (mobile) {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex flex-col items-center gap-0.5 py-2 text-[0.66rem] font-medium ${active ? "text-accent" : "text-ink-3"}`}
      >
        {icon}
        <span>{children}</span>
      </Link>
    );
  }
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 transition-colors ${
        active ? "bg-surface-2 font-semibold text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
      }`}
    >
      {icon ? <span className={active ? "text-accent" : ""}>{icon}</span> : null}
      {children}
    </Link>
  );
}
