/**
 * Probes candidate endpoints for the SOURCES.md catalog through the production fetch+parse path.
 * Usage: npx tsx scripts/validate-sources.ts > scratch.json
 */
import { safeFetch } from "../src/lib/net/safe-fetch";
import { parseFeed, looksLikeFeed } from "../src/lib/feeds/parse";

const candidates: Record<string, string[]> = {
  OpenAI: ["https://openai.com/news/rss.xml", "https://openai.com/blog/rss.xml"],
  Anthropic: ["https://www.anthropic.com/news/rss.xml", "https://www.anthropic.com/rss.xml", "https://www.anthropic.com/news"],
  "Google DeepMind": ["https://deepmind.google/blog/rss.xml", "https://deepmind.google/discover/blog/rss.xml"],
  "Hugging Face": ["https://huggingface.co/blog/feed.xml"],
  "The Decoder": ["https://the-decoder.com/feed/"],
  "Latent Space": ["https://www.latent.space/feed"],
  "Y Combinator": ["https://www.ycombinator.com/blog/rss/", "https://www.ycombinator.com/blog/rss.xml", "https://www.ycombinator.com/blog"],
  Devpost: ["https://devpost.com/hackathons.rss", "https://devpost.com/hackathons"],
  Luma: ["https://lu.ma/discover", "https://luma.com/discover"],
  "YC Work at a Startup": ["https://www.workatastartup.com/jobs"],
  BBC: ["https://feeds.bbci.co.uk/news/world/rss.xml"],
  Reuters: ["https://www.reuters.com/world/", "https://www.reutersagency.com/feed/"],
  "The Guardian": ["https://www.theguardian.com/world/rss"],
  RMF24: ["https://www.rmf24.pl/feed", "https://www.rmf24.pl/fakty/feed"],
  TVN24: ["https://tvn24.pl/najnowsze.xml", "https://tvn24.pl/najwazniejsze.xml"],
  "Polsat News": ["https://www.polsatnews.pl/rss/wszystkie.xml", "https://www.polsatnews.pl/rss/kraj.xml"],
  PAP: ["https://www.pap.pl/rss.xml", "https://www.pap.pl/rss/kraj.xml", "https://www.pap.pl"],
  OSW: ["https://www.osw.waw.pl/en/rss.xml", "https://www.osw.waw.pl/pl/rss.xml", "https://www.osw.waw.pl/en/publikacje/rss.xml", "https://www.osw.waw.pl/en"],
  PISM: ["https://pism.pl/rss", "https://www.pism.pl/rss", "https://pism.pl/en", "https://pism.pl"],
  "Politico Europe": ["https://www.politico.eu/feed/"],
  IGN: ["https://feeds.feedburner.com/ign/all", "https://www.ign.com/rss/articles/feed"],
  "PC Gamer": ["https://www.pcgamer.com/rss/"],
  Eurogamer: ["https://www.eurogamer.net/feed", "https://www.eurogamer.net/?format=rss"],
  "Hacker News": ["https://news.ycombinator.com/rss"],
  "GitHub Blog": ["https://github.blog/feed/"],
  "Cloudflare Blog": ["https://blog.cloudflare.com/rss/"],
  "Stronger by Science": ["https://www.strongerbyscience.com/feed/"],
  "Lattice Training": ["https://www.youtube.com/@LatticeTraining", "https://www.youtube.com/c/LatticeTraining"],
  "Jeff Nippard": ["https://www.youtube.com/@JeffNippard"],
  Variety: ["https://variety.com/feed/"],
  Deadline: ["https://deadline.com/feed/"],
  Filmweb: ["https://www.filmweb.pl/feed/news/latest", "https://www.filmweb.pl/news", "https://www.filmweb.pl"],
  "Google News Opportunities": [
    "https://news.google.com/rss/search?q=" + encodeURIComponent('(hackathon OR fellowship OR "AI meetup" OR accelerator) (Warsaw OR Poland OR remote) when:14d') + "&hl=en-US&gl=US&ceid=US:en",
  ],
  "Reuters via Google News": [
    "https://news.google.com/rss/search?q=" + encodeURIComponent("site:reuters.com world when:2d") + "&hl=en-US&gl=US&ceid=US:en",
  ],
  "Anthropic via Google News": [
    "https://news.google.com/rss/search?q=" + encodeURIComponent('Anthropic Claude when:7d') + "&hl=en-US&gl=US&ceid=US:en",
  ],
};

async function probe(url: string) {
  try {
    const r = await safeFetch(url, { timeoutMs: 15000 });
    const base = { url, finalUrl: r.url, status: r.status, contentType: r.headers.get("content-type"), etag: !!r.headers.get("etag"), lastModified: !!r.headers.get("last-modified") };
    if (r.status >= 400) return { ...base, ok: false, error: `HTTP ${r.status}` };
    if (looksLikeFeed(r.body)) {
      const f = await parseFeed(r.body, r.url);
      const latest = f.items.map((i) => i.publishedAt?.getTime() ?? 0).sort((a, b) => b - a)[0];
      return {
        ...base, ok: f.items.length > 0, kind: "feed", title: f.title, language: f.language, items: f.items.length,
        withImage: f.items.filter((i) => i.imageUrl).length, withSnippet: f.items.filter((i) => i.snippet).length,
        latest: latest ? new Date(latest).toISOString() : null, sampleTitle: f.items[0]?.title,
      };
    }
    const alt = [...r.body.matchAll(/<link[^>]+type=["']application\/(rss|atom)\+xml["'][^>]*>/gi)].map((m) => /href=["']([^"']+)/.exec(m[0])?.[1]);
    const channelId = /"(?:channelId|externalId)":"(UC[\w-]{22})"/.exec(r.body)?.[1] ?? /channel_id=(UC[\w-]{22})/.exec(r.body)?.[1];
    return { ...base, ok: false, kind: "html", alternates: alt, channelId, bytes: r.body.length };
  } catch (e) {
    return { url, ok: false, error: `${(e as Error).name}: ${(e as Error).message}`.slice(0, 200) };
  }
}

const out: Record<string, unknown[]> = {};
await Promise.all(
  Object.entries(candidates).map(async ([name, urls]) => {
    out[name] = [];
    for (const u of urls) {
      const res = await probe(u);
      out[name].push(res);
      if ((res as { ok: boolean }).ok) break;
    }
  }),
);
console.log(JSON.stringify(out, null, 2));
