import { safeFetch, assertSafeUrl } from "../net/safe-fetch";
import { looksLikeFeed, parseFeed } from "./parse";
import { feedUrlFor, type AdapterKind } from "./adapters";

export type Discovered = {
  adapter: AdapterKind;
  config: Record<string, string>;
  feedUrl: string;
  title: string | null;
  siteUrl: string | null;
  language: string | null;
  sampleTitles: string[];
  itemCount: number;
};

async function validateFeed(adapter: AdapterKind, config: Record<string, string>): Promise<Discovered> {
  const feedUrl = feedUrlFor(adapter, config);
  const res = await safeFetch(feedUrl, { timeoutMs: 12_000 });
  if (res.status >= 400) throw new Error(`Feed returned HTTP ${res.status}`);
  const feed = await parseFeed(res.body, res.url);
  if (feed.items.length === 0) throw new Error("Feed parsed but contains no items");
  return { adapter, config, feedUrl, title: feed.title, siteUrl: feed.siteUrl, language: feed.language, itemCount: feed.items.length, sampleTitles: feed.items.slice(0, 20).map((i) => i.title) };
}

/**
 * Turns user input (site URL, feed URL, YouTube channel, GitHub repo, Steam app) into a validated feed.
 * Uses only public feed endpoints and standard <link rel="alternate"> autodiscovery.
 */
export async function discoverFeed(input: string): Promise<Discovered> {
  const raw = input.trim();

  // GitHub "owner/repo" shorthand or URL → releases Atom
  const gh = /^(?:https?:\/\/github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?(?:releases\/?)?$/i.exec(raw);
  if (gh && (raw.includes("github.com") || /^[\w.-]+\/[\w.-]+$/.test(raw))) {
    return validateFeed("github_releases", { repo: gh[1] });
  }
  // Steam store app URL or "steam:730"
  const steam = /store\.steampowered\.com\/(?:app|news\/app)\/(\d+)/i.exec(raw) ?? /^steam:(\d+)$/i.exec(raw);
  if (steam) return validateFeed("steam_news", { appId: steam[1] });

  const url = assertSafeUrl(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  const host = url.hostname.replace(/^www\./, "");

  if (host === "youtube.com" || host === "m.youtube.com") {
    const direct = url.searchParams.get("channel_id") ?? /\/channel\/(UC[\w-]{22})/.exec(url.pathname)?.[1];
    if (direct) return validateFeed("youtube", { channelId: direct });
    const page = await safeFetch(url.toString(), { timeoutMs: 12_000, accept: "text/html" });
    const id = /feeds\/videos\.xml\?channel_id=(UC[\w-]{22})/.exec(page.body)?.[1] ?? /"externalId":"(UC[\w-]{22})"/.exec(page.body)?.[1];
    if (!id) throw new Error("Could not find a YouTube channel ID on that page");
    return validateFeed("youtube", { channelId: id });
  }

  const res = await safeFetch(url.toString(), { timeoutMs: 12_000 });
  if (res.status >= 400) throw new Error(`Site returned HTTP ${res.status}`);
  if (looksLikeFeed(res.body)) return validateFeed("rss", { url: res.url });

  const candidates: string[] = [];
  for (const m of res.body.slice(0, 300_000).matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/rel=["']?alternate/i.test(tag) || !/type=["']?application\/(rss|atom)\+xml/i.test(tag)) continue;
    const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
    if (href) {
      try {
        candidates.push(new URL(href.replace(/&amp;/g, "&"), res.url).toString());
      } catch {}
    }
  }
  if (!candidates.length) throw new Error("No RSS/Atom feed advertised on that page. Try the site's feed URL directly.");
  let lastErr: unknown;
  for (const c of candidates.slice(0, 3)) {
    try {
      return await validateFeed("rss", { url: c });
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Advertised feeds could not be parsed");
}
