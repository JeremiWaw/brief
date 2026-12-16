# Implementation plan — deadline Dec 18
Status legend: [x] done and verified · [~] partially done · [ ] not done. Details and evidence in PROGRESS.md.

## Dec 16 — foundation
- [x] Inspect environment, initialize repo, verify free provider terms/limits and runtime. (Node 24 installed locally; Vercel Hobby 300 s / no billing, Supabase Free 500 MB + pooler rules, Groq free models checked 2026-12-16.)
- [x] Scaffold Next.js, responsive shell, Today and isolated static demo.
- [x] Migrations, RLS, private auth, seed categories and source catalog. (Postgres via `postgres` driver; single-owner env allowlist auth instead of Supabase Auth — see PROGRESS.md decisions.)
- [x] Implement secure RSS adapter, source health and bounded refresh with cooldown; test real feeds.
- [ ] Deploy first working vertical slice to free Vercel URL if credentials available. **Blocked: needs owner's Supabase + Vercel accounts.**

## Dec 17 — core product
- [x] Validate catalog, record source status; prioritize working RSS across categories. (SOURCE_STATUS.md: 29 working, 6 unsupported, 3 need config.)
- [x] Normalization, dedup, ranking, retention, search, category/source filters.
- [x] Watchlist, last visit, cross-device preferences, manual and on-open refresh.
- [x] Today hybrid layout and extractive Daily Brief, article links, grid/list, theme.
- [~] Optional AI integration with budget/cache/fallback; then P1 features. (Implemented and tested with a stubbed provider; not exercised against the real Groq API — no key. P1 done: related articles, YouTube, watchlist discovery, feedback + adaptive source weighting, AI summary/why-it-matters. P1 not done: reader/focus mode, website monitoring, Reddit, AI auto-categorization.)

## Dec 18 — release
- [~] Test phone/desktop, real ingestion, stale cache, cooldown concurrency, partial failures, auth/RLS, demo isolation, no-AI fallback, retention and unsafe URLs. (All done locally incl. production build at 375 px and 1440 px; real-phone and production-hosting tests pending deployment.)
- [~] Verify production deployment and free-tier configuration; README setup, architecture and limitations. (README complete; deployment pending credentials.)
- [x] Report actual feature status and source coverage; defer unsupported integrations and remaining P1/P2. (PROGRESS.md, SOURCE_STATUS.md, README limitations.)

## Dec 16 — owner review revision (see PROGRESS.md “Revision 2026-12-16”)
- [x] Watchlist duplicates: removed test data, unique watch names, test cleans up after itself; Today shows one line per watch with new matches.
- [x] Today simplified: per-category sections removed; recap, Top Stories, watch updates, link to All stories; “N new since last visit” links to those stories.
- [x] Categories: Sports (MMA/NBA/NHL/football sub-topics) and Music added, Business replaces Startups & Business and Career; 21 validated sources added.
- [x] Daily + weekly recaps with per-category line types; extractive without AI, AI path tested with a stubbed provider only.
- [x] Polish/English switch (Polish default) for interface, recaps and summaries; headline translation (AI, cached, marked) with language-badge fallback; optional “only my language” filter.
- [ ] Exercise AI recaps/translation against the real Groq API (needs key) and check Polish output quality.

## Definition of done
Working private app on phone and laptop, real validated source data, useful morning digest, watchlist and search, isolated public demo, no paid dependencies, reproducible setup and explicit limitations. Credentials and deployment access may require user action. No mock data in private production mode.
