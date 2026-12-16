import Parser from "rss-parser";
import { canonicalizeUrl, cleanSnippet, htmlToText, safeHref } from "../text";

export type ParsedItem = {
  externalId: string;
  url: string;
  canonicalUrl: string;
  title: string;
  snippet: string;
  imageUrl: string | null;
  author: string | null;
  publishedAt: Date | null;
};

export type ParsedFeed = {
  title: string | null;
  siteUrl: string | null;
  language: string | null;
  items: ParsedItem[];
};

type CustomItem = {
  "media:content"?: unknown;
  "media:thumbnail"?: unknown;
  "media:group"?: unknown;
  "content:encoded"?: string;
  enclosure?: { url?: string; type?: string };
  "dc:creator"?: string;
};

const parser = new Parser<{ language?: string }, CustomItem>({
  customFields: {
    feed: ["language"],
    item: [
      ["media:content", "media:content", { keepArray: false }],
      ["media:thumbnail", "media:thumbnail", { keepArray: false }],
      ["media:group", "media:group", { keepArray: false }],
      "content:encoded",
      "dc:creator",
    ],
  },
});

export class FeedParseError extends Error {}

export function looksLikeFeed(body: string): boolean {
  const head = body.slice(0, 2000).toLowerCase();
  return /<rss[\s>]|<feed[\s>]|<rdf:rdf[\s>]/.test(head);
}

function pickAttrUrl(node: unknown): string | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const u = pickAttrUrl(n);
      if (u) return u;
    }
    return null;
  }
  if (typeof node === "object") {
    const o = node as Record<string, unknown>;
    const attrs = (o.$ as Record<string, string> | undefined) ?? (o as Record<string, string>);
    if (typeof attrs.url === "string") {
      const medium = attrs.medium ?? attrs.type ?? "image";
      if (!/video|audio/.test(String(medium)) || o["media:thumbnail"]) return attrs.url;
    }
    if (o["media:thumbnail"]) return pickAttrUrl(o["media:thumbnail"]);
  }
  return null;
}

function firstImgInHtml(html: string | undefined): string | null {
  if (!html) return null;
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  return m ? m[1].replace(/&amp;/g, "&") : null;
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
    let image =
      pickAttrUrl(it["media:content"]) ??
      pickAttrUrl(it["media:thumbnail"]) ??
      pickAttrUrl(it["media:group"]) ??
      (it.enclosure?.url && (!it.enclosure.type || it.enclosure.type.startsWith("image")) ? it.enclosure.url : null) ??
      firstImgInHtml(it["content:encoded"]) ??
      firstImgInHtml(it.content);
    if (image) {
      try {
        image = new URL(image, url).toString();
      } catch {
        image = null;
      }
    }
    const imageUrl = image && image.startsWith("https://") ? image : null;
    const dateRaw = it.isoDate ?? it.pubDate;
    let publishedAt = dateRaw ? new Date(dateRaw) : null;
    if (publishedAt && Number.isNaN(publishedAt.getTime())) publishedAt = null;
    // Clamp future dates (bad feeds) to now to avoid pinning items at the top.
    if (publishedAt && publishedAt.getTime() > Date.now() + 10 * 60_000) publishedAt = new Date();
    const guid = typeof it.guid === "string" && it.guid.length < 500 ? it.guid : null;
    items.push({
      externalId: (guid ?? (it as { id?: string }).id ?? canonicalUrl).slice(0, 500),
      url,
      canonicalUrl,
      title,
      snippet: snippet === title ? "" : snippet,
      imageUrl,
      author: htmlToText(it.creator ?? it["dc:creator"] ?? (it as { author?: string }).author ?? "", 120) || null,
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
