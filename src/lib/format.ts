import { locale, tr, type Lang } from "./i18n";

const TZ = "Europe/Warsaw";

export function timeAgo(iso: string | null, nowIso: string, lang: Lang): string {
  if (!iso) return "";
  const t = tr(lang).time;
  const diff = Date.parse(nowIso) - Date.parse(iso);
  const m = Math.round(diff / 60_000);
  if (m < 1) return t.justNow;
  if (m < 60) return t.minAgo(m);
  const h = Math.round(m / 60);
  if (h < 24) return t.hAgo(h);
  const d = Math.round(h / 24);
  if (d < 7) return t.dAgo(d);
  return new Date(iso).toLocaleDateString(locale(lang), { day: "numeric", month: "short", timeZone: TZ });
}

export function fullDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleString(locale(lang), {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ,
  });
}

export function shortDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(locale(lang), { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
}

export function clockTime(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleTimeString(locale(lang), { hour: "2-digit", minute: "2-digit", timeZone: TZ });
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

/** Calendar day (YYYY-MM-DD) in the display time zone. */
export function warsawDay(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

export function minutesLabel(min: number, lang: Lang): string {
  const pl = lang === "pl";
  if (min % 1440 === 0) return pl ? `${min / 1440} d.` : `${min / 1440}d`;
  if (min % 60 === 0) return pl ? `${min / 60} godz.` : `${min / 60}h`;
  return pl ? `${min} min` : `${min}m`;
}

/** Language names for prompts (always English, the model's instruction language). */
export const LANG_NAMES: Record<string, string> = { en: "English", pl: "Polish", de: "German", fr: "French", es: "Spanish" };

/** Language name in the reader's interface language, for badges and notes. */
export function langLabel(code: string | null, lang: Lang): string {
  if (!code) return "?";
  return tr(lang).langName[code] ?? code.toUpperCase();
}
