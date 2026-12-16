# Implementation plan — deadline Dec 18
All tasks initially pending. Mark done only after actual verification. Prioritize a deployable core; do not promise all 49 features in two days.

## Dec 16 — foundation
- [ ] Inspect environment, initialize repo, verify free provider terms/limits and runtime.
- [ ] Scaffold Next.js, responsive shell, Today and isolated static demo.
- [ ] Supabase migrations, RLS, private auth, seed categories and source catalog.
- [ ] Implement secure RSS adapter, source health and bounded refresh with cooldown; test real feeds.
- [ ] Deploy first working vertical slice to free Vercel URL if credentials available.

## Dec 17 — core product
- [ ] Validate catalog, record source status; prioritize working RSS across categories.
- [ ] Normalization, dedup, ranking, retention, search, category/source filters.
- [ ] Watchlist, last visit, cross-device preferences, manual and on-open refresh.
- [ ] Today hybrid layout and extractive Daily Brief, article links, grid/list, theme.
- [ ] Optional AI integration with budget/cache/fallback; only then P1 features in SPEC.

## Dec 18 — release
- [ ] Test phone/desktop, real ingestion, stale cache, cooldown concurrency, partial failures, auth/RLS, demo isolation, no-AI fallback, retention and unsafe URLs.
- [ ] Verify production deployment and free-tier configuration; README setup, architecture and limitations.
- [ ] Report actual feature status and source coverage; defer unsupported integrations and remaining P1/P2.

## Definition of done
Working private app on phone and laptop, real validated source data, useful morning digest, watchlist and search, isolated public demo, no paid dependencies, reproducible setup and explicit limitations. Credentials and deployment access may require user action. No mock data in private production mode.
