import { safeFetch } from "../src/lib/net/safe-fetch";
import { parseFeed, looksLikeFeed } from "../src/lib/feeds/parse";
import { feedUrlFor } from "../src/lib/feeds/adapters";
import { SOURCE_CATALOG } from "../src/lib/catalog";

type Candidate = { name: string; url: string };

type Probe =
  | { name: string; url: string; ok: true; items: number; newest: string | null; ageHours: number | null; sample: string | null }
  | { name: string; url: string; ok: false; error: string; alternates?: string[] };

async function probe({ name, url }: Candidate): Promise<Probe> {
  try {
    const r = await safeFetch(url, { timeoutMs: 15_000 });
    if (r.status >= 400) return { name, url, ok: false, error: `HTTP ${r.status}` };
    if (!looksLikeFeed(r.body)) {
      const alternates = [...r.body.matchAll(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/gi)]
        .map((m) => /href=["']([^"']+)/.exec(m[0])?.[1])
        .filter((h): h is string => Boolean(h));
      return { name, url, ok: false, error: "not a feed", alternates };
    }
    const feed = await parseFeed(r.body, r.url);
    if (feed.items.length === 0) return { name, url, ok: false, error: "feed has no items" };
    const newest = Math.max(0, ...feed.items.map((i) => i.publishedAt?.getTime() ?? 0));
    return {
      name,
      url,
      ok: true,
      items: feed.items.length,
      newest: newest ? new Date(newest).toISOString() : null,
      ageHours: newest ? Math.round((Date.now() - newest) / 3_600_000) : null,
      sample: feed.items[0]?.title ?? null,
    };
  } catch (e) {
    return { name, url, ok: false, error: `${(e as Error).name}: ${(e as Error).message}`.slice(0, 200) };
  }
}

function argValues(flag: string): string[] {
  return process.argv.flatMap((a, i) => (process.argv[i - 1] === flag ? [a] : []));
}

function catalogCandidates(only: Set<string> | null): Candidate[] {
  return SOURCE_CATALOG.filter((s) => s.adapter !== "unsupported" && (!only || only.has(s.name))).map((s) => ({
    name: s.name,
    url: feedUrlFor(s.adapter as Exclude<typeof s.adapter, "unsupported">, s.config),
  }));
}

function urlCandidates(): Candidate[] {
  return argValues("--url").map((v) => {
    const eq = v.indexOf("=");
    if (eq < 1) throw new Error(`--url expects "Name=https://…", got ${v}`);
    return { name: v.slice(0, eq), url: v.slice(eq + 1) };
  });
}

const onlyArg = argValues("--only")[0];
const extra = urlCandidates();
const candidates = extra.length && !onlyArg ? extra : [...catalogCandidates(onlyArg ? new Set(onlyArg.split(",").map((s) => s.trim())) : null), ...extra];
const results = await Promise.all(candidates.map(probe));
console.log(JSON.stringify(results, null, 2));
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
