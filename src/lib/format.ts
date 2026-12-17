import { locale, tr, type Lang } from "./i18n";

const TZ = "Europe/Warsaw";

export function fullDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleString(locale(lang), {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ,
  });
}

function shortDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(locale(lang), { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
}

export function dayLabel(day: string, lang: Lang): string {
  return shortDate(`${day}T12:00:00Z`, lang);
}

export function todayHeading(iso: string, lang: Lang): { weekday: string; date: string; greeting: string } {
  const d = new Date(iso);
  const g = tr(lang).greeting;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: TZ }).format(d));
  const greeting = hour < 5 ? g.night : hour < 12 ? g.morning : hour < 18 ? g.afternoon : g.evening;
  return {
    weekday: d.toLocaleDateString(locale(lang), { weekday: "long", timeZone: TZ }),
    date: d.toLocaleDateString(locale(lang), { day: "numeric", month: "long", timeZone: TZ }),
    greeting,
  };
}

export function warsawDay(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

export function rangeLabel(startIso: string, endIso: string, lang: Lang): string {
  const last = new Date(Date.parse(endIso) - 1).toISOString();
  return tr(lang).week.range(shortDate(startIso, lang), shortDate(last, lang));
}
