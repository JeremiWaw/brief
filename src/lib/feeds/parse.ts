import Parser from "rss-parser";
import { canonicalizeUrl, cleanSnippet, htmlToText, safeHref } from "../text";

export type ParsedItem = {
  externalId: string;
  url: string;
  canonicalUrl: string;
  title: string;
  snippet: string;
  publishedAt: Date | null;
};

export type ParsedFeed = {
  title: string | null;
  siteUrl: string | null;
  language: string | null;
  items: ParsedItem[];
};

const parser = new Parser<{ language?: string }, { "content:encoded"?: string }>({
  customFields: { feed: ["language"], item: ["content:encoded"] },
});

class FeedParseError extends Error {}

export function looksLikeFeed(body: string): boolean {
  const head = body.slice(0, 2000).toLowerCase();
  return /<rss[\s>]|<feed[\s>]|<rdf:rdf[\s>]/.test(head);
}

export async function parseFeed(xml: string, baseUrl: string): Promise<ParsedFeed> {
  if (/<!ENTITY/i.test(xml.slice(0, 5000))) throw new FeedParseError("Feed declares XML entities; refused");
  if (!looksLikeFeed(xml)) throw new FeedParseError("Response is not an RSS/Atom feed");
  let feed;
  try {
    feed = await parser.parseString(xml);
  } catch (e) {
    throw new FeedParseError(`Malformed feed: ${(e as Error).message.slice(0, 120)}`);
  }
  const items: ParsedItem[] = [];
  for (const it of feed.items ?? []) {
    const rawLink = it.link ?? (typeof it.guid === "string" && /^https?:/.test(it.guid) ? it.guid : undefined);
    if (!rawLink) continue;
    let abs: string;
    try {
      abs = new URL(rawLink, baseUrl).toString();
    } catch {
      continue;
    }
    const url = safeHref(abs);
    const canonicalUrl = url ? canonicalizeUrl(url) : null;
    if (!url || !canonicalUrl) continue;
    const title = htmlToText(it.title, 300);
    if (!title) continue;
    const snippetSource = it.contentSnippet || it.summary || it.content || it["content:encoded"] || "";
    const snippet = cleanSnippet(htmlToText(snippetSource, 600));
    const dateRaw = it.isoDate ?? it.pubDate;
    let publishedAt = dateRaw ? new Date(dateRaw) : null;
    if (publishedAt && Number.isNaN(publishedAt.getTime())) publishedAt = null;
    if (publishedAt && publishedAt.getTime() > Date.now() + 10 * 60_000) publishedAt = new Date();
    const guid = typeof it.guid === "string" && it.guid.length < 500 ? it.guid : null;
    items.push({
      externalId: (guid ?? (it as { id?: string }).id ?? canonicalUrl).slice(0, 500),
      url,
      canonicalUrl,
      title,
      snippet: snippet === title ? "" : snippet,
      publishedAt,
    });
  }
  return {
    title: htmlToText(feed.title, 200) || null,
    siteUrl: safeHref(feed.link ?? null),
    language: typeof feed.language === "string" ? feed.language.slice(0, 2).toLowerCase() : null,
    items,
  };
}
