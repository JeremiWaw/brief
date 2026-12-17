const MIN_COOLDOWN_MINUTES = 15;
const MANUAL_FLOOR_MINUTES = 15;
const MAX_BACKOFF_MINUTES = 24 * 60;
export const LEASE_SECONDS = 90;
export const RETENTION_DAYS = 3;
export const EDITION_RETENTION_DAYS = 60;
export const MAX_ITEM_AGE_HOURS = 48;
export const MAX_ITEMS_PER_FETCH = 30;

export type Trigger = "open" | "manual";

export type PolicySource = {
  cooldown_minutes: number | null;
  category_slug: string;
  consecutive_failures: number;
  last_attempt_at: Date | null;
  lease_until: Date | null;
};

export function configuredCooldown(
  s: Pick<PolicySource, "cooldown_minutes" | "category_slug">,
  categoryDefaults: Record<string, number>,
  overrides: Record<string, number>,
): number {
  const v = s.cooldown_minutes ?? overrides[s.category_slug] ?? categoryDefaults[s.category_slug] ?? 360;
  return Math.max(MIN_COOLDOWN_MINUTES, v);
}

export function backoffMinutes(failures: number): number {
  if (failures <= 0) return 0;
  return Math.min(MAX_BACKOFF_MINUTES, MIN_COOLDOWN_MINUTES * 2 ** (failures - 1));
}

export function effectiveCooldown(s: PolicySource, trigger: Trigger, categoryDefaults: Record<string, number>, overrides: Record<string, number>): number {
  const base = trigger === "manual" ? MANUAL_FLOOR_MINUTES : configuredCooldown(s, categoryDefaults, overrides);
  const back = backoffMinutes(s.consecutive_failures);
  return Math.max(base, trigger === "manual" ? Math.min(back, 60) : back);
}

export function isEligible(s: PolicySource, trigger: Trigger, now: Date, categoryDefaults: Record<string, number>, overrides: Record<string, number>): boolean {
  if (s.lease_until && s.lease_until.getTime() > now.getTime()) return false;
  if (!s.last_attempt_at) return true;
  const cd = effectiveCooldown(s, trigger, categoryDefaults, overrides);
  return now.getTime() - s.last_attempt_at.getTime() >= cd * 60_000;
}

export function nextEligibleAt(s: PolicySource, trigger: Trigger, categoryDefaults: Record<string, number>, overrides: Record<string, number>): Date | null {
  if (!s.last_attempt_at) return null;
  return new Date(s.last_attempt_at.getTime() + effectiveCooldown(s, trigger, categoryDefaults, overrides) * 60_000);
}
