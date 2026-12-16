import { describe, expect, it } from "vitest";
import { backoffMinutes, configuredCooldown, effectiveCooldown, isEligible } from "@/lib/ingest/policy";

const defaults = { ai: 120, health: 1440 };
const base = { cooldown_minutes: null, category_slug: "ai", consecutive_failures: 0, last_attempt_at: null as Date | null, lease_until: null as Date | null };
const now = new Date("2026-12-16T12:00:00Z");
const ago = (min: number) => new Date(now.getTime() - min * 60_000);

describe("refresh policy", () => {
  it("never-fetched sources are eligible", () => {
    expect(isEligible(base, "open", now, defaults, {})).toBe(true);
  });
  it("on-open refresh respects the category cooldown", () => {
    expect(isEligible({ ...base, last_attempt_at: ago(60) }, "open", now, defaults, {})).toBe(false);
    expect(isEligible({ ...base, last_attempt_at: ago(121) }, "open", now, defaults, {})).toBe(true);
  });
  it("manual refresh uses the 15-minute safe floor", () => {
    expect(isEligible({ ...base, last_attempt_at: ago(10) }, "manual", now, defaults, {})).toBe(false);
    expect(isEligible({ ...base, last_attempt_at: ago(16) }, "manual", now, defaults, {})).toBe(true);
  });
  it("user overrides apply but cannot go below the minimum", () => {
    expect(configuredCooldown(base, defaults, { ai: 30 })).toBe(30);
    expect(configuredCooldown(base, defaults, { ai: 1 })).toBe(15);
    expect(configuredCooldown({ ...base, cooldown_minutes: 600 }, defaults, { ai: 30 })).toBe(600);
  });
  it("failing sources back off exponentially, capped", () => {
    expect(backoffMinutes(1)).toBe(15);
    expect(backoffMinutes(4)).toBe(120);
    expect(backoffMinutes(20)).toBe(1440);
    expect(effectiveCooldown({ ...base, consecutive_failures: 5 }, "open", defaults, {})).toBe(240);
    expect(effectiveCooldown({ ...base, consecutive_failures: 8 }, "manual", defaults, {})).toBe(60);
  });
  it("leased sources are never eligible", () => {
    expect(isEligible({ ...base, lease_until: new Date(now.getTime() + 30_000) }, "manual", now, defaults, {})).toBe(false);
  });
});
