import type { AdapterKind } from "./feeds/adapters";

export type CategoryDef = { slug: string; name: string; cooldownMinutes: number };

/** Cooldowns from ARCHITECTURE.md (hours → minutes). */
export const CATEGORIES: CategoryDef[] = [
  { slug: "ai", name: "AI & Technology", cooldownMinutes: 120 },
  { slug: "world", name: "World News", cooldownMinutes: 120 },
  { slug: "poland", name: "Poland", cooldownMinutes: 120 },
  { slug: "geopolitics", name: "Geopolitics", cooldownMinutes: 240 },
  { slug: "startups", name: "Startups & Business", cooldownMinutes: 360 },
  { slug: "programming", name: "Programming", cooldownMinutes: 360 },
  { slug: "gaming", name: "Gaming", cooldownMinutes: 360 },
  { slug: "career", name: "Career & Opportunities", cooldownMinutes: 720 },
  { slug: "culture", name: "Culture & Entertainment", cooldownMinutes: 720 },
  { slug: "health", name: "Health & Fitness", cooldownMinutes: 1440 },
];

export const WATCHLIST_DISCOVERY_COOLDOWN_MINUTES = 360;

export type CatalogEntry = {
  name: string;
  category: string;
  adapter: AdapterKind | "unsupported";
  config?: Record<string, string>;
  siteUrl: string;
  language: string;
  priority?: number;
  discovery?: boolean;
  enabled?: boolean;
  status?: "active" | "unsupported" | "needs_config";
  note?: string;
};

const gn = (query: string) => ({ query, hl: "en-US", gl: "US" });

/**
 * Validated on 2026-12-16 through the production fetch+parse path (see SOURCE_STATUS.md).
 * Unsupported candidates stay listed so they are visible in Settings, never silently replaced.
 */
export const SOURCE_CATALOG: CatalogEntry[] = [
  // AI & Technology
  { name: "OpenAI News", category: "ai", adapter: "rss", config: { url: "https://openai.com/news/rss.xml" }, siteUrl: "https://openai.com/news/", language: "en", priority: 4 },
  { name: "Anthropic", category: "ai", adapter: "unsupported", siteUrl: "https://www.anthropic.com/news", language: "en", status: "unsupported", note: "No official RSS/Atom feed found (/rss.xml and /news/rss.xml return 404). Covered indirectly by the 'Anthropic via Google News' discovery source." },
  { name: "Anthropic via Google News", category: "ai", adapter: "google_news", config: gn("Anthropic Claude when:7d"), siteUrl: "https://news.google.com/", language: "en", priority: 2, discovery: true, note: "Unofficial Google News query feed; third-party coverage, may break." },
  { name: "Google DeepMind", category: "ai", adapter: "rss", config: { url: "https://deepmind.google/blog/rss.xml" }, siteUrl: "https://deepmind.google/blog/", language: "en", priority: 4 },
  { name: "Hugging Face Blog", category: "ai", adapter: "rss", config: { url: "https://huggingface.co/blog/feed.xml" }, siteUrl: "https://huggingface.co/blog", language: "en", priority: 3 },
  { name: "The Decoder", category: "ai", adapter: "rss", config: { url: "https://the-decoder.com/feed/" }, siteUrl: "https://the-decoder.com/", language: "en", priority: 3 },
  { name: "Latent Space", category: "ai", adapter: "rss", config: { url: "https://www.latent.space/feed" }, siteUrl: "https://www.latent.space/", language: "en", priority: 3 },

  // Startups
  { name: "Y Combinator Blog", category: "startups", adapter: "rss", config: { url: "https://www.ycombinator.com/blog/rss/" }, siteUrl: "https://www.ycombinator.com/blog", language: "en", priority: 3 },

  // Career
  { name: "Devpost", category: "career", adapter: "unsupported", siteUrl: "https://devpost.com/hackathons", language: "en", status: "unsupported", note: "Feed and listing return HTTP 403 to automated requests; not bypassed." },
  { name: "Luma", category: "career", adapter: "unsupported", siteUrl: "https://luma.com/discover", language: "en", status: "unsupported", note: "No public feed; discover page is a JavaScript app. No permitted machine-readable endpoint verified." },
  { name: "YC Work at a Startup", category: "career", adapter: "unsupported", siteUrl: "https://www.workatastartup.com/jobs", language: "en", status: "unsupported", note: "Job listings require a logged-in account; not accessed." },
  { name: "Opportunities via Google News", category: "career", adapter: "google_news", config: gn('(hackathon OR fellowship OR "AI meetup" OR accelerator) (Warsaw OR Poland OR remote) when:14d'), siteUrl: "https://news.google.com/", language: "en", priority: 3, discovery: true, note: "Unofficial Google News query feed. Query follows SOURCES.md priorities (Warsaw, remote, hackathons, AI meetups, fellowships); edit in Settings." },

  // World
  { name: "BBC News – World", category: "world", adapter: "rss", config: { url: "https://feeds.bbci.co.uk/news/world/rss.xml" }, siteUrl: "https://www.bbc.com/news/world", language: "en", priority: 4 },
  { name: "Reuters", category: "world", adapter: "unsupported", siteUrl: "https://www.reuters.com/world/", language: "en", status: "unsupported", note: "No public RSS; website returns HTTP 401 to automated requests. See 'Reuters via Google News'." },
  { name: "Reuters via Google News", category: "world", adapter: "google_news", config: gn("site:reuters.com world when:2d"), siteUrl: "https://news.google.com/", language: "en", priority: 3, discovery: true, note: "Unofficial Google News query feed for reuters.com headlines; links resolve through Google News." },
  { name: "The Guardian – World", category: "world", adapter: "rss", config: { url: "https://www.theguardian.com/world/rss" }, siteUrl: "https://www.theguardian.com/world", language: "en", priority: 4 },

  // Poland
  { name: "RMF24", category: "poland", adapter: "rss", config: { url: "https://www.rmf24.pl/feed" }, siteUrl: "https://www.rmf24.pl/", language: "pl", priority: 4 },
  { name: "TVN24", category: "poland", adapter: "rss", config: { url: "https://tvn24.pl/najnowsze.xml" }, siteUrl: "https://tvn24.pl/", language: "pl", priority: 4 },
  { name: "Polsat News", category: "poland", adapter: "rss", config: { url: "https://www.polsatnews.pl/rss/wszystkie.xml" }, siteUrl: "https://www.polsatnews.pl/", language: "pl", priority: 3 },
  { name: "PAP", category: "poland", adapter: "unsupported", siteUrl: "https://www.pap.pl/", language: "pl", status: "unsupported", note: "No RSS/Atom feed found (/rss.xml serves HTML, no feed autodiscovery links)." },

  // Geopolitics
  { name: "OSW (EN)", category: "geopolitics", adapter: "rss", config: { url: "https://www.osw.waw.pl/en/rss.xml" }, siteUrl: "https://www.osw.waw.pl/en", language: "en", priority: 4 },
  { name: "PISM", category: "geopolitics", adapter: "rss", config: { url: "https://pism.pl/rss" }, siteUrl: "https://pism.pl/", language: "pl", priority: 4 },
  { name: "Politico Europe", category: "geopolitics", adapter: "rss", config: { url: "https://www.politico.eu/feed/" }, siteUrl: "https://www.politico.eu/", language: "en", priority: 3 },

  // Gaming
  { name: "IGN", category: "gaming", adapter: "rss", config: { url: "https://feeds.feedburner.com/ign/all" }, siteUrl: "https://www.ign.com/", language: "en", priority: 3 },
  { name: "PC Gamer", category: "gaming", adapter: "rss", config: { url: "https://www.pcgamer.com/rss/" }, siteUrl: "https://www.pcgamer.com/", language: "en", priority: 3 },
  { name: "Eurogamer", category: "gaming", adapter: "rss", config: { url: "https://www.eurogamer.net/feed" }, siteUrl: "https://www.eurogamer.net/", language: "en", priority: 3 },
  { name: "Steam News", category: "gaming", adapter: "unsupported", siteUrl: "https://store.steampowered.com/news/", language: "en", status: "needs_config", note: "Adapter works per game (verified with app 730). Add a game via Settings → Add source → Steam app ID; no games preselected." },

  // Programming
  { name: "Hacker News", category: "programming", adapter: "rss", config: { url: "https://news.ycombinator.com/rss" }, siteUrl: "https://news.ycombinator.com/", language: "en", priority: 4 },
  { name: "GitHub Blog", category: "programming", adapter: "rss", config: { url: "https://github.blog/feed/" }, siteUrl: "https://github.blog/", language: "en", priority: 3 },
  { name: "GitHub Releases", category: "programming", adapter: "unsupported", siteUrl: "https://github.com/", language: "en", status: "needs_config", note: "Adapter works per repository (verified with vercel/next.js). Add repos via Settings → Add source; none preselected." },
  { name: "Cloudflare Blog", category: "programming", adapter: "rss", config: { url: "https://blog.cloudflare.com/rss/" }, siteUrl: "https://blog.cloudflare.com/", language: "en", priority: 3 },

  // Health
  { name: "Stronger by Science", category: "health", adapter: "rss", config: { url: "https://www.strongerbyscience.com/feed/" }, siteUrl: "https://www.strongerbyscience.com/", language: "en", priority: 3 },
  { name: "PubMed", category: "health", adapter: "unsupported", siteUrl: "https://pubmed.ncbi.nlm.nih.gov/", language: "en", status: "needs_config", note: "Needs a user-chosen query. PubMed RSS feeds are created in the PubMed UI (Create RSS); paste the resulting feed URL via Add source." },
  { name: "Lattice Training", category: "health", adapter: "youtube", config: { channelId: "UCMQzIsi7kwz1_xZjqNhz9kw" }, siteUrl: "https://www.youtube.com/@LatticeTraining", language: "en", priority: 3, note: "YouTube channel feed: video metadata only, no transcripts." },
  { name: "Jeff Nippard", category: "health", adapter: "youtube", config: { channelId: "UC68TLK0mAEzUyHx5x5k-S1Q" }, siteUrl: "https://www.youtube.com/@JeffNippard", language: "en", priority: 3, note: "YouTube channel feed: video metadata only, no transcripts." },

  // Culture
  { name: "Variety", category: "culture", adapter: "rss", config: { url: "https://variety.com/feed/" }, siteUrl: "https://variety.com/", language: "en", priority: 3 },
  { name: "Deadline", category: "culture", adapter: "rss", config: { url: "https://deadline.com/feed/" }, siteUrl: "https://deadline.com/", language: "en", priority: 3 },
  { name: "Filmweb", category: "culture", adapter: "rss", config: { url: "https://www.filmweb.pl/feed/news/latest" }, siteUrl: "https://www.filmweb.pl/", language: "pl", priority: 3 },
];
