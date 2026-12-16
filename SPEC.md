# Brief — product specification
Personal morning news hub: stay informed without visiting many sites or using social media. One private user, plus isolated public portfolio demo. Responsive web app on free subdomain; English UI, original article language, AI article summaries in source language. For mixed-language synthesis use English as a provisional default. Daily Brief targets 5–8 minutes; do not pad if insufficient evidence. Apple News-inspired hybrid: brief first, editorial magazine below. Deadline December 18, 2026. No incremental cost.

## Feature inventory (49)
P0 = required working core; P1 = implement after core; P2 = conditional/stretch, never fake support.
- Dashboard: Daily Brief (P0, extractive fallback), Since last visit (P0), Top stories (P0), Category overview (P0), Watchlist overview (P0).
- Feed: unified feed, categories, source filtering, article previews (title/image/snippet/source), original article link, sorting date/relevance, search, duplicate detection (all P0); reader mode, related articles (P1).
- Watchlist: topic/company/product/event tracking (P0, shared keyword engine), automatic discovery beyond fixed sources (P1).
- Sources: add by URL, RSS integration, source management, source health, source priority (P0); website monitoring, Reddit, YouTube (P1); Facebook, X, newsletter ingestion (P2, lawful free access required).
- Personalization: interest preferences, priority topics (P0); feedback, adaptive recommendations (P1).
- AI: summaries, why it matters, automatic categorization (P1); multi-source synthesis, change detection, translation (P2). Daily Brief may use AI if available; otherwise clearly labeled extractive digest.
- Updates: manual refresh, custom update frequency (P0); original scheduled updates requirement superseded by on-open refresh (P0), no cron.
- UI: responsive design, dark/light mode, cross-device sync, grid/list view (P0); focus mode (P1).

## Behavior
Today shows cached content immediately, last successful refresh, new-since-last-visit, Daily Brief, Top Stories, watchlist and category sections. Refresh eligible sources on opening app or explicit refresh; server enforces cooldown, same across devices. User can adjust cooldown. Never poll continuously. Partial failure preserves cached articles. Show progress and errors per source. Daily Brief uses ranked recent stories and links to evidence, clearly labels AI or extractive mode; cache by content version. No fabricated facts. Track last visit using previous session timestamp snapshot, not each render. Search stored articles only, distinguish discovery. Retain articles and associated enrichments for 30 days, cleanup on refresh (not background); settings persist. Public demo uses static fictional or appropriately attributed fixtures, no real private data, no live refresh or AI spending.

## Acceptance
Private user can sign in from phone and laptop, view same settings and content, refresh eligible sources, see actual articles from validated feeds, search/filter, track a topic, open original source, see digest even without AI. Public demo works without login and cannot access private APIs. No additional costs. Unavailable integrations explicitly marked. No claim of comprehensive coverage.
