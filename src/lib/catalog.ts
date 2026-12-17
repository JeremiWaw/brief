import type { AdapterKind } from "./feeds/adapters";

type CategoryDef = { slug: string; name: string; namePl: string; cooldownMinutes: number };

export const CATEGORIES: CategoryDef[] = [
  { slug: "world", name: "World News", namePl: "Świat", cooldownMinutes: 120 },
  { slug: "poland", name: "Poland", namePl: "Polska", cooldownMinutes: 120 },
  { slug: "geopolitics", name: "Geopolitics", namePl: "Geopolityka", cooldownMinutes: 240 },
  { slug: "business", name: "Business", namePl: "Biznes", cooldownMinutes: 240 },
  { slug: "ai", name: "AI & Technology", namePl: "AI i technologia", cooldownMinutes: 120 },
  { slug: "programming", name: "Programming", namePl: "Programowanie", cooldownMinutes: 360 },
  { slug: "sports", name: "Sports", namePl: "Sport", cooldownMinutes: 120 },
  { slug: "music", name: "Music", namePl: "Muzyka", cooldownMinutes: 360 },
  { slug: "gaming", name: "Gaming", namePl: "Gry", cooldownMinutes: 360 },
  { slug: "health", name: "Health & Fitness", namePl: "Zdrowie i fitness", cooldownMinutes: 1440 },
];

export const CATALOG_VERSION = 4;

export const WATCHLIST_DISCOVERY_COOLDOWN_MINUTES = 360;

export const PERSPECTIVES = ["left", "right", "centre", "expert"] as const;
type Perspective = (typeof PERSPECTIVES)[number];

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
  since?: number;
} & ({ role?: undefined; perspective?: undefined } | { role: "commentary"; perspective: Perspective });

const gn = (query: string) => ({ query, hl: "en-US", gl: "US" });

export const SOURCE_CATALOG: CatalogEntry[] = [
  { name: "OpenAI News", category: "ai", adapter: "rss", config: { url: "https://openai.com/news/rss.xml" }, siteUrl: "https://openai.com/news/", language: "en", priority: 4 },
  { name: "Anthropic", category: "ai", adapter: "unsupported", siteUrl: "https://www.anthropic.com/news", language: "en", status: "unsupported", note: "No official RSS/Atom feed found (/rss.xml and /news/rss.xml return 404). Covered indirectly by the 'Anthropic via Google News' discovery source." },
  { name: "Anthropic via Google News", category: "ai", adapter: "google_news", config: gn("Anthropic Claude when:7d"), siteUrl: "https://news.google.com/", language: "en", priority: 2, discovery: true, note: "Unofficial Google News query feed; third-party coverage, may break." },
  { name: "Google DeepMind", category: "ai", adapter: "rss", config: { url: "https://deepmind.google/blog/rss.xml" }, siteUrl: "https://deepmind.google/blog/", language: "en", priority: 4 },
  { name: "Hugging Face Blog", category: "ai", adapter: "rss", config: { url: "https://huggingface.co/blog/feed.xml" }, siteUrl: "https://huggingface.co/blog", language: "en", priority: 3 },
  { name: "The Decoder", category: "ai", adapter: "rss", config: { url: "https://the-decoder.com/feed/" }, siteUrl: "https://the-decoder.com/", language: "en", priority: 3 },
  { name: "Latent Space", category: "ai", adapter: "rss", config: { url: "https://www.latent.space/feed" }, siteUrl: "https://www.latent.space/", language: "en", priority: 3 },

  { name: "Y Combinator Blog", category: "business", adapter: "rss", config: { url: "https://www.ycombinator.com/blog/rss/" }, siteUrl: "https://www.ycombinator.com/blog", language: "en", priority: 3 },
  { name: "BBC News – Business", category: "business", adapter: "rss", config: { url: "https://feeds.bbci.co.uk/news/business/rss.xml" }, siteUrl: "https://www.bbc.com/news/business", language: "en", priority: 4, since: 2 },
  { name: "The Guardian – Business", category: "business", adapter: "rss", config: { url: "https://www.theguardian.com/uk/business/rss" }, siteUrl: "https://www.theguardian.com/business", language: "en", priority: 3, since: 2 },
  { name: "CNBC – Top News", category: "business", adapter: "rss", config: { url: "https://www.cnbc.com/id/100003114/device/rss/rss.html" }, siteUrl: "https://www.cnbc.com/", language: "en", priority: 3, since: 2 },
  { name: "TechCrunch – Startups", category: "business", adapter: "rss", config: { url: "https://techcrunch.com/category/startups/feed/" }, siteUrl: "https://techcrunch.com/category/startups/", language: "en", priority: 3, since: 2 },
  { name: "Business Insider Polska", category: "business", adapter: "rss", config: { url: "https://businessinsider.com.pl/.feed" }, siteUrl: "https://businessinsider.com.pl/", language: "pl", priority: 4, since: 2 },
  { name: "Money.pl", category: "business", adapter: "rss", config: { url: "https://www.money.pl/rss/" }, siteUrl: "https://www.money.pl/", language: "pl", priority: 3, since: 2 },
  { name: "Puls Biznesu", category: "business", adapter: "rss", config: { url: "https://www.pb.pl/rss/najnowsze.xml" }, siteUrl: "https://www.pb.pl/", language: "pl", priority: 3, since: 2 },

  { name: "BBC Sport – Football", category: "sports", adapter: "rss", config: { url: "https://feeds.bbci.co.uk/sport/football/rss.xml" }, siteUrl: "https://www.bbc.com/sport/football", language: "en", priority: 4, since: 2 },
  { name: "ESPN – NBA", category: "sports", adapter: "rss", config: { url: "https://www.espn.com/espn/rss/nba/news" }, siteUrl: "https://www.espn.com/nba/", language: "en", priority: 3, since: 2 },
  { name: "ESPN – NHL", category: "sports", adapter: "rss", config: { url: "https://www.espn.com/espn/rss/nhl/news" }, siteUrl: "https://www.espn.com/nhl/", language: "en", priority: 3, since: 2 },
  { name: "MMA Fighting", category: "sports", adapter: "rss", config: { url: "https://www.mmafighting.com/rss/index.xml" }, siteUrl: "https://www.mmafighting.com/", language: "en", priority: 3, since: 2 },
  { name: "Sport.pl", category: "sports", adapter: "rss", config: { url: "https://www.sport.pl/pub/rss/sport.xml" }, siteUrl: "https://www.sport.pl/", language: "pl", priority: 3, since: 2 },
  { name: "WP SportoweFakty", category: "sports", adapter: "rss", config: { url: "https://sportowefakty.wp.pl/rss.xml" }, siteUrl: "https://sportowefakty.wp.pl/", language: "pl", priority: 3, since: 2 },
  { name: "Przegląd Sportowy", category: "sports", adapter: "rss", config: { url: "https://przegladsportowy.onet.pl/.feed" }, siteUrl: "https://przegladsportowy.onet.pl/", language: "pl", priority: 4, since: 2 },
  { name: "Weszło", category: "sports", adapter: "rss", config: { url: "https://weszlo.com/feed/" }, siteUrl: "https://weszlo.com/", language: "pl", priority: 3, role: "commentary", perspective: "expert", since: 4 },
  { name: "Bloody Elbow", category: "sports", adapter: "rss", config: { url: "https://bloodyelbow.com/feed/" }, siteUrl: "https://bloodyelbow.com/", language: "en", priority: 3, role: "commentary", perspective: "expert", since: 4 },

  { name: "Pitchfork – News", category: "music", adapter: "rss", config: { url: "https://pitchfork.com/feed/feed-news/rss" }, siteUrl: "https://pitchfork.com/news/", language: "en", priority: 4, since: 2 },
  { name: "Pitchfork – Album reviews", category: "music", adapter: "rss", config: { url: "https://pitchfork.com/feed/feed-album-reviews/rss" }, siteUrl: "https://pitchfork.com/reviews/albums/", language: "en", priority: 3, since: 2 },
  { name: "Stereogum", category: "music", adapter: "rss", config: { url: "https://stereogum.com/feed" }, siteUrl: "https://www.stereogum.com/", language: "en", priority: 3, since: 2 },
  { name: "NME", category: "music", adapter: "rss", config: { url: "https://www.nme.com/feed" }, siteUrl: "https://www.nme.com/", language: "en", priority: 3, since: 2 },
  { name: "Consequence", category: "music", adapter: "rss", config: { url: "https://consequence.net/feed/" }, siteUrl: "https://consequence.net/", language: "en", priority: 3, since: 2 },
  { name: "Glamrap", category: "music", adapter: "rss", config: { url: "https://glamrap.pl/feed/" }, siteUrl: "https://glamrap.pl/", language: "pl", priority: 3, since: 2 },
  { name: "Popkiller", category: "music", adapter: "rss", config: { url: "https://popkiller.pl/rss.xml" }, siteUrl: "https://popkiller.pl/", language: "pl", priority: 3, since: 2 },

  { name: "BBC News – World", category: "world", adapter: "rss", config: { url: "https://feeds.bbci.co.uk/news/world/rss.xml" }, siteUrl: "https://www.bbc.com/news/world", language: "en", priority: 4 },
  { name: "Reuters", category: "world", adapter: "unsupported", siteUrl: "https://www.reuters.com/world/", language: "en", status: "unsupported", note: "No public RSS; website returns HTTP 401 to automated requests. See 'Reuters via Google News'." },
  { name: "Reuters via Google News", category: "world", adapter: "google_news", config: gn("site:reuters.com world when:2d"), siteUrl: "https://news.google.com/", language: "en", priority: 3, discovery: true, note: "Unofficial Google News query feed for reuters.com headlines; links resolve through Google News." },
  { name: "The Guardian – World", category: "world", adapter: "rss", config: { url: "https://www.theguardian.com/world/rss" }, siteUrl: "https://www.theguardian.com/world", language: "en", priority: 4 },
  { name: "The Guardian – Opinion", category: "world", adapter: "rss", config: { url: "https://www.theguardian.com/commentisfree/rss" }, siteUrl: "https://www.theguardian.com/commentisfree", language: "en", priority: 3, role: "commentary", perspective: "left", since: 4 },
  { name: "National Review", category: "world", adapter: "rss", config: { url: "https://www.nationalreview.com/feed/" }, siteUrl: "https://www.nationalreview.com/", language: "en", priority: 3, role: "commentary", perspective: "right", since: 4 },

  { name: "RMF24", category: "poland", adapter: "rss", config: { url: "https://www.rmf24.pl/feed" }, siteUrl: "https://www.rmf24.pl/", language: "pl", priority: 4 },
  { name: "TVN24", category: "poland", adapter: "rss", config: { url: "https://tvn24.pl/najnowsze.xml" }, siteUrl: "https://tvn24.pl/", language: "pl", priority: 4 },
  { name: "Polsat News", category: "poland", adapter: "rss", config: { url: "https://www.polsatnews.pl/rss/wszystkie.xml" }, siteUrl: "https://www.polsatnews.pl/", language: "pl", priority: 3 },
  { name: "PAP", category: "poland", adapter: "unsupported", siteUrl: "https://www.pap.pl/", language: "pl", status: "unsupported", note: "No RSS/Atom feed found (/rss.xml serves HTML, no feed autodiscovery links)." },
  { name: "OKO.press", category: "poland", adapter: "rss", config: { url: "https://oko.press/feed" }, siteUrl: "https://oko.press/", language: "pl", priority: 3, role: "commentary", perspective: "left", since: 4 },
  { name: "Do Rzeczy", category: "poland", adapter: "rss", config: { url: "https://dorzeczy.pl/feed" }, siteUrl: "https://dorzeczy.pl/", language: "pl", priority: 3, role: "commentary", perspective: "right", since: 4 },

  { name: "OSW (EN)", category: "geopolitics", adapter: "rss", config: { url: "https://www.osw.waw.pl/en/rss.xml" }, siteUrl: "https://www.osw.waw.pl/en", language: "en", priority: 4 },
  { name: "PISM", category: "geopolitics", adapter: "rss", config: { url: "https://pism.pl/rss" }, siteUrl: "https://pism.pl/", language: "pl", priority: 4 },
  { name: "Politico Europe", category: "geopolitics", adapter: "rss", config: { url: "https://www.politico.eu/feed/" }, siteUrl: "https://www.politico.eu/", language: "en", priority: 3 },
  { name: "War on the Rocks", category: "geopolitics", adapter: "rss", config: { url: "https://warontherocks.com/feed/" }, siteUrl: "https://warontherocks.com/", language: "en", priority: 3, role: "commentary", perspective: "expert", since: 4 },
  { name: "Foreign Policy", category: "geopolitics", adapter: "rss", config: { url: "https://foreignpolicy.com/feed/" }, siteUrl: "https://foreignpolicy.com/", language: "en", priority: 3, role: "commentary", perspective: "expert", since: 4 },

  { name: "IGN", category: "gaming", adapter: "rss", config: { url: "https://feeds.feedburner.com/ign/all" }, siteUrl: "https://www.ign.com/", language: "en", priority: 3 },
  { name: "PC Gamer", category: "gaming", adapter: "rss", config: { url: "https://www.pcgamer.com/rss/" }, siteUrl: "https://www.pcgamer.com/", language: "en", priority: 3 },
  { name: "Eurogamer", category: "gaming", adapter: "rss", config: { url: "https://www.eurogamer.net/feed" }, siteUrl: "https://www.eurogamer.net/", language: "en", priority: 3 },
  { name: "Steam News", category: "gaming", adapter: "unsupported", siteUrl: "https://store.steampowered.com/news/", language: "en", status: "needs_config", note: "Adapter works per game (verified with app 730). Add a game via Settings → Add source → Steam app ID; no games preselected." },

  { name: "Hacker News", category: "programming", adapter: "rss", config: { url: "https://news.ycombinator.com/rss" }, siteUrl: "https://news.ycombinator.com/", language: "en", priority: 4 },
  { name: "GitHub Blog", category: "programming", adapter: "rss", config: { url: "https://github.blog/feed/" }, siteUrl: "https://github.blog/", language: "en", priority: 3 },
  { name: "GitHub Releases", category: "programming", adapter: "unsupported", siteUrl: "https://github.com/", language: "en", status: "needs_config", note: "Adapter works per repository (verified with vercel/next.js). Add repos via Settings → Add source; none preselected." },
  { name: "Cloudflare Blog", category: "programming", adapter: "rss", config: { url: "https://blog.cloudflare.com/rss/" }, siteUrl: "https://blog.cloudflare.com/", language: "en", priority: 3 },

  { name: "Stronger by Science", category: "health", adapter: "rss", config: { url: "https://www.strongerbyscience.com/feed/" }, siteUrl: "https://www.strongerbyscience.com/", language: "en", priority: 3 },
  { name: "PubMed", category: "health", adapter: "unsupported", siteUrl: "https://pubmed.ncbi.nlm.nih.gov/", language: "en", status: "needs_config", note: "Needs a user-chosen query. PubMed RSS feeds are created in the PubMed UI (Create RSS); paste the resulting feed URL via Add source." },
  { name: "Lattice Training", category: "health", adapter: "youtube", config: { channelId: "UCMQzIsi7kwz1_xZjqNhz9kw" }, siteUrl: "https://www.youtube.com/@LatticeTraining", language: "en", priority: 3, note: "YouTube channel feed: video metadata only, no transcripts." },
  { name: "Jeff Nippard", category: "health", adapter: "youtube", config: { channelId: "UC68TLK0mAEzUyHx5x5k-S1Q" }, siteUrl: "https://www.youtube.com/@JeffNippard", language: "en", priority: 3, note: "YouTube channel feed: video metadata only, no transcripts." },
];
