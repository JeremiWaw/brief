# Brief — progress log

Last updated: **2026-12-16** (deadline 2026-12-18). This file plus TASKS.md is enough for a new session to resume.

## Current state (one paragraph)
The app is feature-complete for all P0 requirements and several P1s, and verified locally end to end against real feeds, on both the
dev server and a production build (`next build` + `next start`). It is **not deployed yet**: deployment needs the owner to create a
free Supabase project and a free Vercel project (credentials below). No paid service is used or required.

## Environment notes (this machine)
- Node.js was not installed; Node **24.24.0 LTS** was installed user-locally at `~/.local/node` (checksum verified). Use
  `export PATH=~/.local/node/bin:$PATH`.
- No Docker/Postgres: local DB is PGlite served over the Postgres wire protocol (`npm run db:local`, port 54329, data in `.data/pglite`).
  It is single-connection; stop the dev server before connecting other clients to the same DB.
- Playwright Chromium (headless shell) installed in `~/.cache/ms-playwright` for browser tests/screenshots.
- `.env.local` (gitignored) contains a **local-only** owner hash for `the owner email in .env.local`; the matching local password is in
  `.data/local-dev-password.txt` (gitignored, mode 600). Generate a new hash for production — do not reuse the local one.
- Kill servers with bracket patterns (`pkill -f "[n]ext start"`) so `pkill -f` doesn't match its own shell.

## Completed work (verified)
| Area | What | Evidence |
|---|---|---|
| Ingestion | SSRF-safe fetcher (connect-time DNS/IP validation, redirect re-validation, 3 MB / 12 s caps, http(s) only), RSS/Atom parser with sanitization, entity-declaration refusal, canonical URLs, guid+URL dedup, near-title clustering | `tests/security.test.ts`, `tests/text.test.ts`; live smoke: 774 articles from 29 feeds |
| Refresh | On-open + manual refresh, per-category cooldowns (user-configurable, min 15 min), manual floor 15 min, exponential backoff, atomic per-source leases, ≤8 sources/step, client loops until done, partial failures isolated, conditional GET (ETag/Last-Modified), 30-day retention during refresh | `tests/policy.test.ts`, `tests/db.test.ts` (lease race, cleanup); `scripts/smoke-partial.ts` live run (404 + metadata-IP source fail alone, 3 healthy sources +63 articles, second manual refresh blocked by cooldown) |
| Sources | 38-entry catalog: 29 working (26 official + 3 labeled Google News discovery), 6 unsupported shown as such, 3 need config | SOURCE_STATUS.md, `npm run validate-sources` |
| Add source | URL autodiscovery (feed URL, `<link rel=alternate>`, YouTube channel pages, GitHub `owner/repo`, Steam app URLs), validated before saving | adapters verified live (YouTube, GitHub releases, Steam app 730) |
| Auth | Single-owner allowlist via env, scrypt hash (no `$`), DB sessions (hashed tokens, HttpOnly, SameSite=Lax, Secure in prod), login rate limits (8/IP, 30 global per 15 min), same-origin check on API POSTs, every page/action/route re-checks session | e2e: wrong password rejected, anon redirects, anon/forged-cookie API → 401 |
| DB | SQL migration, auto-applied under advisory lock; RLS enabled with no policies + revoked grants for Supabase `anon`/`authenticated`; all queries owner-scoped | `tests/db.test.ts` (roles denied, RLS hides rows even with a grant, cross-owner denial) |
| Today | Greeting/date, last refresh, since-last-visit (session snapshot, 30-min inactivity rule), Daily Brief, Top Stories (diverse, lead with image), Watchlist, category sections | screenshots desktop + 375 px |
| Daily Brief | Extractive digest (publisher headline + first sentence, citations, reading time, no padding), cached by content hash; AI mode generated asynchronously after render, validated citations, fallback on any failure | `tests/rank-brief.test.ts`, `tests/ai.test.ts` (stubbed provider) |
| Feed/Search | Unified + category feeds, source filter, date/relevance sort, grid/list persisted, “older stories” paging; search over stored articles with category/source filters | e2e |
| Watchlist | CRUD, kinds, terms/exclusions, word-boundary diacritic-insensitive SQL regex over 30 days; optional Google News discovery source per item | e2e + `tests/db.test.ts` |
| Personalization | Category interest (hide/normal/more), priority topics, feedback buttons, adaptive per-source affinity from feedback (bounded) | `tests/rank-brief.test.ts` |
| AI | Groq provider (`openai/gpt-oss-20b` default), strict json_schema, per-day request/token caps in DB, article summary + “why it matters” in article language (snippet-only, labeled), no paid fallback | `tests/ai.test.ts` (citation filtering, fallback, budget) — **not tested against the real API (no key)** |
| UI | Editorial design (Newsreader + Inter, restrained red), light/dark/system synced across devices, sidebar/bottom nav, skip link, focus rings, reduced motion, no layout shift for images, typographic fallback tiles | Playwright: no horizontal overflow at 375 px on all pages; zero console errors on prod build |
| Demo | `/demo` static fictional fixtures pinned to a fictional edition date (2 Mar 2026), banner on every page, read-only settings, no DB/auth/AI imports | `scripts/e2e-demo.mjs`: 0 API calls, works logged out |
| Security headers | CSP (self + https images), X-Frame-Options DENY, nosniff, referrer policy, permissions policy, no `x-powered-by` | `curl -I` on prod build |

## Test results (latest run, 2026-12-16)
- After the revision: lint and typecheck clean; `npm test` **82/82** (8 files); `next build` OK; `e2e-private` all PASS on the dev server, `e2e-demo` 69/69.
- Before the revision: `npm run lint` — clean. `npm run typecheck` — clean. `npm test` — **66/66 passed** (6 files).
- `next build` — success (demo prerendered static; private routes dynamic).
- `scripts/e2e-private.mjs` on production server — 17/17 PASS on two consecutive runs, no console errors.
- `scripts/e2e-demo.mjs` on production server — 51/51 PASS (7 pages × desktop + mobile, 0 private API calls, anon/forged session denied).
- Live smoke: `scripts/smoke-refresh.ts` and `scripts/smoke-partial.ts` (see above).

## Technical decisions
1. **Postgres via `postgres` driver everywhere** (Supabase in prod, PGlite locally) instead of supabase-js — single code path,
   fully testable offline. Supabase pooler requires `prepare: false` (set).
2. **Own single-owner auth instead of Supabase Auth** — no sign-up surface at all; allowlist enforced server-side on every request.
   Deviation from the *proposed* stack in ARCHITECTURE.md, consistent with "disable public signup or enforce allowlist".
3. **RLS deny-all** for API roles (server is the only DB client) rather than per-user policies keyed to Supabase JWTs.
4. **No Cache Components** (`cacheComponents: false`): the app is entirely per-user and dynamic.
5. **No shadcn/ui CLI**: a small set of hand-written Tailwind components keeps the bundle lean; Lucide icons used.
6. **Hot-linked https images, no proxy** (CSP allows `https:` images, `referrerpolicy=no-referrer`), typographic fallback.
7. **Groq default model `openai/gpt-oss-20b`**: Llama models are now listed as Enterprise/contact-sales on Groq; gpt-oss-20b shows
   free limits 10 RPM / 100 RPD / 8K TPM / 200K TPD (checked 2026-12-16). Requests kept < 7.5K tokens.
8. **Times displayed in Europe/Warsaw**; mixed-language digest in English (provisional, per SPEC).
9. **Manual refresh floor 15 min per source**; on-open uses configured cooldown. Backoff 15·2^(n−1) min, capped 24 h (manual capped 1 h).

## Revision 2026-12-16 (owner review)
| Change | What | Evidence |
|---|---|---|
| Watchlist bug | The six identical “Trump” blocks were left by the e2e test (one watch per run, never removed). Removed; migration de-duplicates; unique `(owner, name_key)` index (case/diacritics-insensitive); e2e uses `e2e-test-watch` and deletes it | `tests/migrate.test.ts`, `tests/db.test.ts`, e2e “duplicate watch name rejected”, “test watch removed” |
| Watchlist purpose | Follows named people/companies/products/events across all categories. Today shows only one chip per watch with new matches; “Priority topics” merged into watches as “Boost in rankings” | `tests/rank-recap.test.ts` |
| Today | Removed per-category sections; order: header (N new → `/feed?since=`), daily recap (phones: top line per category), Top Stories (7), watch updates, link to All stories | e2e “no per-category sections on Today”, screenshots desktop + 375 px |
| Categories | Business replaces Startups & Business + Career (career catalog sources removed, user sources moved to World); Sports and Music added with sub-topic filters (`/feed?category=sports&topic=nba`) | migration test; e2e Sports → NBA, Music |
| Sources | 21 new validated feeds (7 sports, 7 music, 7 business + YC moved), added once to existing owners via catalog versioning | SOURCE_STATUS.md, `tests/db.test.ts` catalog sync |
| Recaps | `/recap` Day/Week + daily recap on Today; typed lines per category; weekly “story of the week”; coverage-gap note (no background fetching). AI: one request per batch of categories, uncited lines dropped, failures fall back per category, retry suppressed for 30 min, recap reused 2 h (day) / 12 h (week) | `tests/rank-recap.test.ts`, `tests/ai.test.ts` (stubbed provider) |
| Language | `language` preference (pl default) + cookie; all UI strings in `src/lib/i18n.ts`; recaps/summaries in the reader's language; cached AI headline translations marked “tłum. AI” with the original on the article page; language badge when untranslated; “only my language” filter | `tests/i18n.test.ts`, e2e language round trip |
| Demo | Stays English (portfolio audience), new fictional sports/music stories, `/demo/recap` | `scripts/e2e-demo.mjs` 69/69 |

Known limitations of this revision: without a Groq key, recaps list publisher headlines (keyword-typed, occasionally mis-typed) and foreign
headlines stay in their language with a badge; a few feeds labelled English contain French/German items (Politico Europe, The Decoder) and are
badged “EN”; standings/live scores exist only where headlines state them (no sports data API). Local DB backup before migration:
`.data/pglite-backup-2026-12-16-pre-0002`.

## Revision 2 (2026-12-16, owner decisions)
- Recap lines describe events: the AI prompt asks for one-sentence summaries combining all outlets' coverage (other outlets' headlines are
  passed in); without AI, the publisher's opening sentence is used when it stands on its own, else the headline (`eventText`).
- Weekly recap = fixed Monday–Sunday editions (Europe/Warsaw): tabs Day / This week / Last week; editions cached separately.
- Sports: official standings links (NBA, NHL, Premier League, Ekstraklasa, UFC) under the Sports recap; scores only when stated.
- Culture & Entertainment folded into Music (migration 0004): Variety, Deadline, Filmweb moved there, switched off.
- Decided: priority topics merged into Watchlist (done). Open: foreign-language display/translation; Polish AI quality (fallback: English).
- GitHub: private repo JeremiWaw/brief, `main` pushed 2026-12-16. Vercel import in progress by the owner.

## Production deployment (2026-12-16/17)
- Live at https://brief-eight.vercel.app (Vercel Hobby, functions in `dub1`; Supabase Free, eu-west-1). Owner signs in with the
  address in `BRIEF_OWNER_EMAIL`; changing it keeps the owner's data.
- Incident 1: requests hung until Vercel's 300 s limit. Cause: Supabase's *transaction* pooler (port 6543) split postgres.js's pipelined
  queries across server connections (`pg_stat_activity` showed queries `active` / `ClientRead`). Fix: *Session* pooler (port 5432);
  Brief now refuses 6543 with a clear error, every query has a 20 s ceiling, login shows a database-failure category.
- Incident 1b: with the session pooler, pages failed with `EMAXCONNSESSION` (15 clients max on the free plan; paused serverless
  instances keep connections open). Final setup: transaction pooler (6543) again, with Brief capping in-flight statements at
  the pool size (never pipelining), no pg_type lookup on connect (`fetch_types: false`, it was pipelined with the first
  query), 5 s idle close and 60 s connection lifetime. Tests: `tests/db-config.test.ts`.
- Incident 2: AI recap never appeared. Causes found against the real Groq API: gpt-oss reasoning consumed the output budget
  (`json_validate_failed`) → `reasoning_effort: "low"` and larger budgets; occasional malformed structured output → one retry;
  strict output limits rejected usable answers → lenient parsing + clipping; refs formatted as "A1, A2" → tolerant parsing;
  model skipped categories → skipped ones keep publisher lines; translations competed for the 8K tokens/minute and ~100 requests/day
  → translation only on Today and the opened article, at most half the daily budget; failures back off 30 min (2 min after a
  per-minute rate limit); the page always settles ("preparing" is replaced by the result or a note); `[ai]` log lines in Vercel.
- Verified live against Groq locally (2026-12-17): daily recap in Polish, all categories, ~2 s, ~4.5K tokens per request; headline
  translation and article summary work. Quality: mostly accurate, with occasional mistranslations (e.g. "butterflies" → "birds",
  "tour" → "turniej") and some sub-topic mislabels — relevant to the open decision on Polish vs English AI output.

## Pre-deployment security review of sign-in (2026-12-16)
Reviewed `src/lib/auth/*`, `src/proxy.ts`, login actions, all server actions and API routes.
- OK as built: single owner allowlist from env (no sign-up surface); generic error for wrong email or password; hash always computed
  (uniform timing); 256-bit random session tokens, only SHA-256 stored; HttpOnly + SameSite=Lax + Secure cookie; every page, server
  action (14/14 checked) and API route re-checks the session; API POSTs require same Origin; server actions are Origin-checked by Next;
  no open redirect; login rate limits (8/IP, 30 global per 15 min); git history contains no secrets (placeholders only).
- Fixed: scrypt work factor raised to N=2^17 (OWASP), old hashes still verify, absurd parameters rejected; sessions are bound to a
  fingerprint of the owner email + hash, so changing the password (env) signs out every device (migration 0003 revokes old sessions);
  production cookie uses the `__Host-` prefix; HSTS header; client IP taken from `x-real-ip` (set by Vercel); passphrases up to 1024
  chars; `npm run hash-password` prompts without echo so the passphrase stays out of shell history. Tests: `tests/auth.test.ts`.
- Accepted risk: the global login limit means someone hammering the sign-in page can block *new* sign-ins for 15 minutes; existing
  sessions (30 days) keep working. No password reset by design (replace the env hash).

## Blockers / required credentials (owner action)
1. **Supabase**: create a free project; provide the *transaction pooler* connection string (port 6543) as `DATABASE_URL` in Vercel.
2. **Vercel**: create a Hobby project from this repo (requires pushing to a GitHub repo you own, or `npx vercel` CLI login) and set
   `DATABASE_URL`, `BRIEF_OWNER_EMAIL`, `BRIEF_OWNER_PASSWORD_HASH` (generate with `npm run hash-password`).
3. **Optional Groq API key** (free tier) as `GROQ_API_KEY` to enable AI digest/summaries. Without it the app is fully usable.
No push to a remote has been made (not authorized).

## Remaining tasks / exact next steps
1. Owner provides credentials → deploy → run `BASE_URL=https://<app>.vercel.app OWNER_EMAIL=… OWNER_PASSWORD=… node scripts/e2e-private.mjs out/`
   and `node scripts/e2e-demo.mjs out/` against production; sign in from a phone to confirm cross-device sync.
2. With a Groq key: open Today once (AI brief generates in the background), open an article → *Summarize*; check Settings → AI usage.
3. Optional polish (P1, not started): focus/reader mode (reader only where lawful), AI auto-categorization.
4. Deferred (P2 / unvalidated access): Reddit, Facebook, X, newsletter ingestion, website monitoring, multi-source synthesis,
   change detection, translation.

## Revision 2026-12-18: personal newsletter
Owner request: Brief becomes a personal newsletter (facts, no drama or filler, optional commentary from both sides / experts, source
links secondary), stores far fewer articles, and stays free.
- Data: migration 0005 — `editions` table (day/week, ai/extractive/failed, 60 days), sources `role` + `perspective`, `commentary`
  preference; dropped feedback, enrichments, daily_briefs, image/search/date columns; articles trimmed to 3 days. On a copy of the
  owner's DB: 1442 → 1012 articles, all 55 sources kept.
- Ingest: 48 h window, 30 items per fetch, deterministic noise filter (tests: Polish/English drops and keeps).
- Editions (`src/lib/edition/`): daily from the article pool, weekly from stored daily editions; AI via Groq `gpt-oss-120b`, batched
  ≤ ~4.5K tokens per request; uncited stories dropped; take labels from sources; follows marked deterministically; categories the
  model skips fall back to headlines with a note. Cadence (owner decision): one AI daily edition per day, one AI weekly edition per
  finished week; regenerated only when section/commentary/follow settings change; one run per edition at a time (lease).
- UI: Today, Week (running list / last week), Follows, Settings (sections, commentary, source role/perspective); feed, search,
  article, recap and watchlist pages removed; demo rebuilt on fictional editions.
- Sources: 8 commentary sources validated live (OKO.press, Do Rzeczy, Guardian Opinion, National Review, War on the Rocks,
  Foreign Policy, Weszło, Bloody Elbow).
- Verification: lint, typecheck, unit tests, `next build`; browser run on a production build (DB copy, AI off and on, 1440/375 px);
  live Groq quality run (20 requests) with prompt fixes for language, invented facts, wrong actors and filler.
- Known weaknesses: takes from short commentary snippets can overstate a position; occasional Polish grammar slips; the local
  `.env.local` sets `GROQ_MODEL=openai/gpt-oss-20b` (overrides the 120b default) — the same may be set in Vercel.

## Pre-publication pass (2026-12-18)
- Review of the main flow found one core bug: on the first visit of the day the AI edition request started together with the
  on-open source refresh, so the day's AI edition could be written from the previous day's articles and then stay fixed (the
  once-a-day cadence makes that permanent for the day). Fix: the edition loader waits until the on-open refresh has settled
  (`src/components/open-refresh.ts`, 2-minute fallback). Verified in a browser against a production build: 7 refresh steps
  finished at 10.1 s, the single edition request followed at 10.3 s.
- Test flakiness: integration tests listened on fixed ports 54377–54380, inside Linux's ephemeral range (32768–60999), so a
  database client's source port in TIME_WAIT could block the listener (`EADDRINUSE` on 3 consecutive runs). Moved to 30377–30380;
  the suite then passed 3 runs in a row.
- Secrets check: no API keys, connection strings with passwords, password hashes or `.env.local` in any commit (`git log -p`
  scanned); personal emails appear only as commit-author metadata.
- README rewritten for a public audience with screenshots of the fictional demo; unused create-next-app SVGs removed.
