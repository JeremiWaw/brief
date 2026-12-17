import { warsawDay } from "../format";
import type { Period, WeekChoice } from "../types";

export type Range = { start: Date; end: Date };

const DAY_MS = 86_400_000;

function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

function warsawMidnight(day: string): Date {
  const guess = Date.parse(`${day}T00:00:00Z`);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23" }).format(new Date(guess)),
  );
  return new Date(guess - hour * 3_600_000);
}

export function weekRange(now: Date, which: WeekChoice): Range {
  const today = warsawDay(now);
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(today, -weekday - (which === "previous" ? 7 : 0));
  const start = warsawMidnight(monday);
  return { start, end: which === "current" ? now : warsawMidnight(addDays(monday, 7)) };
}

export function editionRange(period: Period, now: Date, week: WeekChoice): Range {
  return period === "day" ? { start: new Date(now.getTime() - DAY_MS), end: now } : weekRange(now, week);
}

export function editionDate(period: Period, range: Range): string {
  return warsawDay(period === "day" ? range.end : range.start);
}

export function rangeDays(range: Range): string[] {
  const days: string[] = [];
  const last = warsawDay(range.end);
  for (let day = warsawDay(range.start); day < last; day = addDays(day, 1)) days.push(day);
  return days;
}

export function weekDays(range: Range): string[] {
  const days = rangeDays(range);
  const last = warsawDay(range.end);
  return range.end.getTime() === warsawMidnight(last).getTime() ? days : [...days, last];
}
