import { normalizeForSearch } from "../text";
import type { WatchItem } from "../types";

type Follow = Pick<WatchItem, "name" | "terms" | "exclusions">;

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termMatcher(terms: string[]): ((normalized: string) => boolean) | null {
  const norm = terms.map((t) => normalizeForSearch(t)).filter((t) => t.length >= 2);
  if (!norm.length) return null;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${norm.map(escapeRegex).join("|")})(?=$|[^\\p{L}\\p{N}])`, "u");
  return (normalized) => re.test(normalized);
}

export function followMatcher(follows: Follow[]): (text: string) => string[] {
  const list = follows.map((f) => ({ name: f.name, inc: termMatcher(f.terms), exc: termMatcher(f.exclusions) }));
  return (text) => {
    const normalized = normalizeForSearch(text);
    return list.filter(({ inc, exc }) => inc?.(normalized) && !exc?.(normalized)).map((f) => f.name);
  };
}
