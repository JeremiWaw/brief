import { describe, expect, it } from "vitest";
import { DICTS, plural } from "@/lib/i18n";
import { CATEGORIES } from "@/lib/catalog";

type Node = string | ((...a: never[]) => string) | Record<string, unknown>;

function leaves(obj: Record<string, unknown>, prefix = ""): [string, Node][] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? leaves(v as Record<string, unknown>, `${prefix}${k}.`) : [[`${prefix}${k}`, v as Node]],
  );
}

describe("interface strings", () => {
  const pl = new Map(leaves(DICTS.pl));
  const en = new Map(leaves(DICTS.en));

  it("Polish and English define the same keys, none empty", () => {
    expect([...pl.keys()].sort()).toEqual([...en.keys()].sort());
    for (const [k, v] of [...pl, ...en]) {
      const text = typeof v === "function" ? (v as (...a: unknown[]) => string)(2, 3, 4, "x", "y") : v;
      expect(typeof text === "string" && text.trim().length > 0, k).toBe(true);
    }
  });

  it("Polish strings are not left in English", () => {
    const sameAsEnglish = [...pl].filter(([k, v]) => typeof v === "string" && v === en.get(k) && v.length > 3);
    expect(sameAsEnglish.map(([k]) => k).filter((k) => !/adapters\.(rss|google_news)|\.ai$|meta\.demo/.test(k))).toEqual([]);
  });

  it("Polish plurals use the right form", () => {
    const f = (n: number) => plural("pl", n, ["historia", "historie", "historii"], ["story", "stories"]);
    expect([1, 2, 4, 5, 12, 14, 22, 25].map(f)).toEqual(["historia", "historie", "historie", "historii", "historii", "historii", "historie", "historii"]);
  });

  it("categories are named in both languages", () => {
    for (const c of CATEGORIES) expect(c.namePl && c.name).toBeTruthy();
  });
});
