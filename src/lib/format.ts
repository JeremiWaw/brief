export function timeAgo(iso: string | null, nowIso: string): string {
  if (!iso) return "";
  const diff = Date.parse(nowIso) - Date.parse(iso);
  const m = Math.round(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Warsaw" });
}

export function fullDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw",
  });
}

export function todayHeading(iso: string): { weekday: string; date: string; greeting: string } {
  const d = new Date(iso);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/Warsaw" }).format(d));
  const greeting = hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return {
    weekday: d.toLocaleDateString("en-GB", { weekday: "long", timeZone: "Europe/Warsaw" }),
    date: d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Warsaw" }),
    greeting,
  };
}

export function minutesLabel(min: number): string {
  if (min % 1440 === 0) return `${min / 1440}d`;
  if (min % 60 === 0) return `${min / 60}h`;
  return `${min}m`;
}

export const LANG_NAMES: Record<string, string> = { en: "English", pl: "Polish", de: "German", fr: "French", es: "Spanish" };
