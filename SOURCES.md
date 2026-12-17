# Sources

The live catalog is `src/lib/catalog.ts`; validation results are in SOURCE_STATUS.md. Each source has a role:

- **news** (default): reporting that feeds the factual summary of an edition.
- **commentary**: opinion and analysis. It never feeds the factual summary. When the owner enables commentary for a category, an
  edition may attach takes to a story, each citing only commentary items and labelled with the source's **perspective**.

Catalog perspectives come from a small vocabulary: `left`, `right`, `centre` (the outlet's widely reported editorial stance) and
`expert` (specialist analysis without a partisan stance). Political categories carry at least one `left` and one `right` source so takes
show both sides. A source whose stance is disputed is left out rather than mislabelled. News sources have no perspective.

Adding a source: validate it with `npm run validate-sources -- --url "Name=https://…"` (public RSS/Atom only, recent items, no paywall or
login bypass), add it to the catalog with `since` set to a bumped `CATALOG_VERSION` so existing owners receive it once, and record the
result in SOURCE_STATUS.md.

## Initial source catalog — 36 candidates (2026-12-16)
No endpoint below is asserted tested. Discover official feeds, validate HTTP and parsing, record actual endpoint/status/terms and sample count. Prefer RSS/Atom; Google News RSS is unofficial and may break. Website monitoring only when permitted. No bypassing authentication/paywalls. Failed candidates remain visible as unsupported, not silently replaced.

| Category | Source | Candidate adapter |
|---|---|---|
| AI & Technology | OpenAI | RSS |
| AI & Technology | Anthropic | permitted web / discovery |
| AI & Technology | Google DeepMind | RSS |
| AI & Technology | Hugging Face | RSS |
| AI & Technology | The Decoder | RSS |
| AI & Technology | Latent Space | RSS |
| Startups & Business | Y Combinator | RSS |
| Career & Opportunities | Devpost | permitted web / discovery |
| Career & Opportunities | Luma | permitted web / discovery |
| Career & Opportunities | YC Work at a Startup | permitted web / discovery |
| Career & Opportunities | Google News Opportunities | query RSS |
| World News | BBC | RSS |
| World News | Reuters | discovery, attribution |
| World News | The Guardian | RSS |
| Poland | RMF24 | RSS |
| Poland | TVN24 | RSS |
| Poland | Polsat News | RSS candidate / discovery |
| Poland | PAP | RSS candidate / discovery |
| Geopolitics | OSW | RSS candidate / permitted web |
| Geopolitics | PISM | permitted web / discovery |
| Geopolitics | Politico Europe | RSS |
| Gaming | IGN | RSS |
| Gaming | PC Gamer | RSS |
| Gaming | Eurogamer | RSS |
| Gaming | Steam News | API / RSS; game IDs configurable |
| Programming | Hacker News | public API / RSS |
| Programming | GitHub Blog | RSS |
| Programming | GitHub Releases | Atom / API; repos configurable |
| Programming | Cloudflare Blog | RSS |
| Health & Fitness | Stronger by Science | RSS candidate |
| Health & Fitness | PubMed | query RSS / API |
| Health & Fitness | Lattice Training | YouTube channel RSS |
| Health & Fitness | Jeff Nippard | YouTube channel RSS |
| Culture & Entertainment | Variety | RSS |
| Culture & Entertainment | Deadline | RSS |
| Culture & Entertainment | Filmweb | permitted web / discovery |

Culture & Entertainment and Career & Opportunities were later retired.

For career discovery prioritize Warsaw, remote, hackathons, AI meetups, fellowships and early-stage startup opportunities; filter stale deadlines where known. PubMed queries, GitHub repos and Steam game IDs need user configuration; do not invent preferences. YouTube feed supplies metadata, not guaranteed transcripts. Add-by-URL detects feed autodiscovery safely. Source health shows last success, failure and adapter. Test each source independently; document results in SOURCE_STATUS.md. Facebook/X/Reddit/newsletter adapters require separate access validation.
