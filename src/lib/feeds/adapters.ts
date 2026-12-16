import { z } from "zod";

/**
 * Adapters resolve a source's config into a feed URL. All supported adapters end up as RSS/Atom,
 * fetched through safeFetch and parsed by parseFeed.
 */
export const ADAPTERS = ["rss", "google_news", "youtube", "github_releases", "steam_news"] as const;
export type AdapterKind = (typeof ADAPTERS)[number];

export const ADAPTER_LABELS: Record<AdapterKind | "unsupported", string> = {
  rss: "RSS / Atom",
  google_news: "Google News query RSS (unofficial)",
  youtube: "YouTube channel feed",
  github_releases: "GitHub releases Atom",
  steam_news: "Steam news RSS",
  unsupported: "Unsupported",
};

export const adapterConfigSchemas = {
  rss: z.object({ url: z.string().url() }),
  google_news: z.object({
    query: z.string().min(2).max(300),
    hl: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/).default("en-US"),
    gl: z.string().regex(/^[A-Z]{2}$/).default("US"),
  }),
  youtube: z.object({ channelId: z.string().regex(/^UC[\w-]{22}$/) }),
  github_releases: z.object({ repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/) }),
  steam_news: z.object({ appId: z.string().regex(/^\d{1,10}$/) }),
} satisfies Record<AdapterKind, z.ZodType>;

export function feedUrlFor(adapter: AdapterKind, config: unknown): string {
  switch (adapter) {
    case "rss":
      return adapterConfigSchemas.rss.parse(config).url;
    case "google_news": {
      const c = adapterConfigSchemas.google_news.parse(config);
      const lang = c.hl.split("-")[0];
      const params = new URLSearchParams({ q: c.query, hl: c.hl, gl: c.gl, ceid: `${c.gl}:${lang}` });
      return `https://news.google.com/rss/search?${params}`;
    }
    case "youtube":
      return `https://www.youtube.com/feeds/videos.xml?channel_id=${adapterConfigSchemas.youtube.parse(config).channelId}`;
    case "github_releases":
      return `https://github.com/${adapterConfigSchemas.github_releases.parse(config).repo}/releases.atom`;
    case "steam_news":
      return `https://store.steampowered.com/feeds/news/app/${adapterConfigSchemas.steam_news.parse(config).appId}/`;
  }
}
