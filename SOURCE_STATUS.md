# Source status

Validated **2026-12-16** by `npm run validate-sources` (`scripts/validate-sources.ts`), which fetches each candidate through the production
SSRF-safe fetcher and parses it with the production feed parser. Counts are items present in the feed at test time.
Brief stores only metadata (title, link, publisher snippet, image URL), never full article text.

Summary: **29 working feeds** (26 official publisher feeds incl. 2 YouTube channels, plus 3 clearly labeled unofficial Google News
discovery queries), **6 unsupported** candidates (kept visible as unsupported in Settings), and **3 adapters that need user configuration**
(Steam game IDs, GitHub repos, PubMed queries — no preferences invented).

**Added 2026-12-16 (owner revision)** — validated the same way; enabled by default, remove any in Settings:

| Category | Source | Status | Endpoint | Sample |
|---|---|---|---|---|
| Sports (football) | BBC Sport – Football | **Working** | `https://feeds.bbci.co.uk/sport/football/rss.xml` | 74 items |
| Sports (NBA) | ESPN – NBA | **Working** | `https://www.espn.com/espn/rss/nba/news` | 16 items, no images |
| Sports (NHL) | ESPN – NHL | **Working** | `https://www.espn.com/espn/rss/nhl/news` | 13 items, no images |
| Sports (MMA) | MMA Fighting | **Working** | `https://www.mmafighting.com/rss/index.xml` | 10 items |
| Sports | Sport.pl · WP SportoweFakty · Przegląd Sportowy | **Working** | `sport.pl/pub/rss/sport.xml` · `sportowefakty.wp.pl/rss.xml` · `przegladsportowy.onet.pl/.feed` | 15 · 30 · 20 items |
| Sports | NHL.com · MMA Junkie · Meczyki | Unsupported | no feed · HTTP 402 · no feed | – |
| Music | Pitchfork News · Pitchfork Album reviews · Stereogum · NME · Consequence | **Working** | see `src/lib/catalog.ts` | 30 · 29 · 40 (titles only) · 10 · 15 items |
| Music | Glamrap · Popkiller (PL) | **Working** | `glamrap.pl/feed/` · `popkiller.pl/rss.xml` | 10 · 10 items |
| Music | Rolling Stone – Music | Working, not added | `rollingstone.com/music/feed/` | 10 items |
| Business | BBC Business · Guardian Business · CNBC · TechCrunch Startups | **Working** | see `src/lib/catalog.ts` | 51 · 40 · 30 · 20 items |
| Business | Business Insider Polska · Money.pl · Puls Biznesu | **Working** | `businessinsider.com.pl/.feed` · `money.pl/rss/` · `pb.pl/rss/najnowsze.xml` | 20 · 15 · 60 items |
| Business | Bankier.pl | Not added | `bankier.pl/rss/wiadomosci.xml` | newest item a week old |

Career & Opportunities was retired (Devpost, Luma, YC Work at a Startup, Opportunities via Google News removed); Y Combinator moved to Business.

### Original catalog (2026-12-16)

| Category | Source | Status | Endpoint tested | Sample | Notes |
|---|---|---|---|---|---|
| AI & Technology | OpenAI | **Working** | `https://openai.com/news/rss.xml` | 1472 items, 0 with images | Full-archive feed; Brief keeps the newest 60 items within 30 days. |
| AI & Technology | Anthropic | Unsupported (official) | `/news/rss.xml` and `/rss.xml` → HTTP 404; `/news` HTML has no feed link | – | Covered indirectly by *Anthropic via Google News* (unofficial discovery). |
| AI & Technology | Google DeepMind | **Working** | `https://deepmind.google/blog/rss.xml` | 100 items, 54 with images |  |
| AI & Technology | Hugging Face | **Working** | `https://huggingface.co/blog/feed.xml` | 941 items, 0 with images | Full-archive feed; Brief keeps the newest 60 items within 30 days. |
| AI & Technology | The Decoder | **Working** | `https://the-decoder.com/feed/` | 10 items, 10 with images |  |
| AI & Technology | Latent Space | **Working** | `https://www.latent.space/feed` | 20 items, 17 with images |  |
| Startups & Business | Y Combinator | **Working** | `https://www.ycombinator.com/blog/rss/` | 15 items, 15 with images |  |
| Career & Opportunities | Devpost | Unsupported | `/hackathons.rss` and `/hackathons` → HTTP 403 | – | Blocked for automated clients; not bypassed. |
| Career & Opportunities | Luma | Unsupported | `lu.ma/discover`, `luma.com/discover` → HTML app, no feed | – | No permitted machine-readable endpoint verified. |
| Career & Opportunities | YC Work at a Startup | Unsupported | `/jobs` → HTML, listings need login | – | Login-restricted; not accessed. |
| World News | BBC | **Working** | `https://feeds.bbci.co.uk/news/world/rss.xml` | 27 items, 27 with images |  |
| World News | Reuters | Unsupported (official) | `reuters.com/world/` → HTTP 401; `reutersagency.com/feed/` → 404 | – | See *Reuters via Google News*. |
| World News | The Guardian | **Working** | `https://www.theguardian.com/world/rss` | 45 items, 45 with images |  |
| Poland | RMF24 | **Working** | `https://www.rmf24.pl/feed` | 50 items, 50 with images |  |
| Poland | TVN24 | **Working** | `https://tvn24.pl/najnowsze.xml` | 25 items, 25 with images |  |
| Poland | Polsat News | **Working** | `https://www.polsatnews.pl/rss/wszystkie.xml` | 50 items, 50 with images |  |
| Poland | PAP | Unsupported | `/rss.xml` serves HTML; `/rss/kraj.xml` → 404; homepage has no feed links | – | No feed found. |
| Geopolitics | OSW | **Working** | `https://www.osw.waw.pl/en/rss.xml` | 10 items, 0 with images |  |
| Geopolitics | PISM | **Working** | `https://pism.pl/rss` | 30 items, 0 with images |  |
| Geopolitics | Politico Europe | **Working** | `https://www.politico.eu/feed/` | 10 items, 2 with images |  |
| Gaming | IGN | **Working** | `https://feeds.feedburner.com/ign/all` | 20 items, 20 with images |  |
| Gaming | PC Gamer | **Working** | `https://www.pcgamer.com/rss/` | 50 items, 50 with images |  |
| Gaming | Eurogamer | **Working** | `https://www.eurogamer.net/feed` | 100 items, 100 with images |  |
| Programming | Hacker News | **Working** | `https://news.ycombinator.com/rss` | 30 items, 0 with images |  |
| Programming | GitHub Blog | **Working** | `https://github.blog/feed/` | 10 items, 7 with images |  |
| Programming | Cloudflare Blog | **Working** | `https://blog.cloudflare.com/rss/` | 20 items, 20 with images |  |
| Health & Fitness | Stronger by Science | **Working** | `https://www.strongerbyscience.com/feed/` | 15 items, 5 with images | Low posting frequency (latest item 2026-06-11). |
| Health & Fitness | Lattice Training | **Working** | YouTube channel feed `https://www.youtube.com/feeds/videos.xml?channel_id=UCMQzIsi7kwz1_xZjqNhz9kw` (ID found via the channel page's advertised feed link) | 15 videos, 15 thumbnails | Video metadata only; no transcripts. |
| Health & Fitness | Jeff Nippard | **Working** | YouTube channel feed `https://www.youtube.com/feeds/videos.xml?channel_id=UC68TLK0mAEzUyHx5x5k-S1Q` | 15 videos, 15 thumbnails | Video metadata only; no transcripts. |
| Culture & Entertainment | Variety | **Working** | `https://variety.com/feed/` | 10 items, 10 with images |  |
| Culture & Entertainment | Deadline | **Working** | `https://deadline.com/feed/` | 12 items, 12 with images |  |
| Culture & Entertainment | Filmweb | **Working** | `https://www.filmweb.pl/feed/news/latest` | 30 items, 30 with images |  |
| Career & Opportunities | Google News Opportunities | **Working** | `https://news.google.com/rss/search?q=(hackathon%20OR%20fellowship%20OR%20%22AI%20meetup…` | 43 items, 0 with images | Unofficial Google News query RSS; may break. |
| World News (discovery) | Reuters via Google News | **Working** | `https://news.google.com/rss/search?q=site%3Areuters.com%20world%20when%3A2d&hl=en-US&gl…` | 100 items, 0 with images | Unofficial Google News query RSS; may break. |
| AI & Technology (discovery) | Anthropic via Google News | **Working** | `https://news.google.com/rss/search?q=Anthropic%20Claude%20when%3A7d&hl=en-US&gl=US&ceid…` | 100 items, 0 with images | Unofficial Google News query RSS; may break. |
| Gaming | Steam News | Adapter verified, needs config | `https://store.steampowered.com/feeds/news/app/730/` | 10 items | Per-game feed; add app IDs via Settings → Add source. |
| Programming | GitHub Releases | Adapter verified, needs config | `https://github.com/vercel/next.js/releases.atom` | 10 items | Per-repo Atom; add `owner/repo` via Settings → Add source. |
| Health & Fitness | PubMed | Needs config | – | – | Create a search feed in PubMed (“Create RSS”) and paste its URL via Add source. |

## Notes and terms
- Google News RSS is unofficial and may change or break; those sources are marked *discovery* in the UI, ranked lower than publisher
  feeds, and link through Google News.
- Facebook, X, Reddit and newsletter ingestion were not implemented (P2; lawful free access not validated).
- Website monitoring (non-feed scraping) was not implemented; every source uses a published RSS/Atom endpoint.
- Re-run `npm run validate-sources` to refresh this table; per-source live health is shown in Settings → Sources.
