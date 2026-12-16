# Brief

A calm, private morning news hub: one place to read the stories that matter to you without visiting dozens of sites or using
social media. Apple News–inspired layout — a compact recap first, an editorial magazine below — built for one private owner, plus an
isolated public demo with fictional stories.

- **Today**: date and greeting, refresh status, *N new since your last visit* (links to them), a compact daily recap, Top Stories
  and one line per watch with new matches.
- **Recap**: daily and weekly recaps per category in a scannable format (Sports: results, transfers, standings; Music: releases,
  videos, promotion; Business: deals, companies, markets…), AI-written when available, otherwise a clearly labeled headline list.
- **Polish / English**: Polish by default; applies to the interface, recaps and AI summaries. Other-language headlines are
  AI-translated (marked) when AI is available, otherwise badged; optionally hidden.
- **Feed**: unified or per-category, source filter, newest/most-relevant sort, grid/list view, near-duplicate stories grouped with
  “also covered by” links.
- **Watchlist**: topics, companies, products and events matched on whole words (diacritic-insensitive) across all stored stories,
  optional “boost in rankings”, and optional discovery via a Google News query.
- **Search**: over stored stories only (last 30 days); it never claims to search the web.
- **Sources**: 49 validated feeds out of the box, across 11 categories incl. Sports and Music (see [SOURCE_STATUS.md](SOURCE_STATUS.md)), add any site/feed/YouTube channel/
  GitHub repo/Steam game by URL, per-source health, priority, category, enable/disable.
- **Refresh on demand only**: when you open Brief or press Refresh. The server enforces per-category cooldowns (configurable)
  identically across devices. No cron, no background polling.
- **AI (optional, free tier)**: Groq with strict JSON-schema output, daily request/token caps, cached by content hash, citations
  validated against real article IDs. Without a key everything still works with the extractive digest.
- Light/dark/system theme, responsive from 375 px phones to desktop, keyboard accessible, reduced-motion aware.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Lucide · Zod · rss-parser · undici · `postgres` (Postgres.js)
· Postgres on Supabase Free (production) or PGlite (local) · Vitest · Playwright. No paid services.

## Run locally

Requirements: Node.js ≥ 22 (tested with 24.24 LTS). No Docker or system Postgres needed.

```bash
npm install
cp .env.example .env.local
npm run hash-password -- 'choose a long passphrase'   # paste the output into BRIEF_OWNER_PASSWORD_HASH
# set BRIEF_OWNER_EMAIL in .env.local

npm run db:local     # terminal 1: embedded Postgres (PGlite) on 127.0.0.1:54329, data in .data/pglite
npm run dev          # terminal 2: http://localhost:3000
```

Sign in with the owner email and passphrase. On first sign-in Brief creates the schema (migrations run automatically, guarded by an
advisory lock), seeds the source catalog, and the first refresh starts immediately. The public demo is at `/demo`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm run db:local` | Local single-connection Postgres (PGlite socket server) |
| `npm run lint` · `npm run typecheck` · `npm test` | ESLint · route typegen + `tsc` · Vitest (unit + Postgres integration) |
| `npm run hash-password -- '<pw>'` | Generates `BRIEF_OWNER_PASSWORD_HASH` (scrypt, no `$` characters) |
| `npm run validate-sources` | Re-probes the SOURCES.md candidates through the production fetcher/parser (JSON to stdout) |
| `node scripts/e2e-private.mjs <dir>` | Browser e2e of the private app (needs `OWNER_EMAIL`, `OWNER_PASSWORD`, `BASE_URL`) |
| `node scripts/e2e-demo.mjs <dir>` | Browser e2e of the demo + anonymous/forged-session denial checks |

## Deploy (free tier)

Verified 2026-12-16: Vercel Hobby functions run up to 300 s (Brief needs < 60 s per refresh step) and the Hobby plan stops at its
limits instead of billing; Supabase Free gives 500 MB database per project and 2 free projects; the Supabase *transaction pooler* is IPv4
(the direct connection is IPv6-only, which Vercel cannot reach). Brief sets `prepare: false` and keeps at most 3 connections per instance.

1. **Supabase** → New project (Free). In *Connect* → *Transaction pooler*, copy the URI (port **6543**), e.g.
   `postgres://postgres.<ref>:<db-password>@aws-0-<region>.pooler.supabase.com:6543/postgres`.
   Brief runs at most one statement per connection (no pipelining), which the transaction pooler requires. Do not use the
   session pooler (5432): the free plan allows it 15 clients, and paused Vercel instances keep theirs open (both found in
   production on 2026-12-16/17).
   Brief only uses Supabase as Postgres: no Supabase Auth, and the migration revokes `anon`/`authenticated` grants and enables
   RLS with no policies, so the public anon key cannot read anything.
2. **Vercel** → New project from this repository (Hobby). Framework preset: Next.js. Environment variables:
   - `DATABASE_URL` – the pooler URI from step 1
   - `BRIEF_OWNER_EMAIL` – your email
   - `BRIEF_OWNER_PASSWORD_HASH` – output of `npm run hash-password`
   - optional `GROQ_API_KEY`, `GROQ_MODEL` (default `openai/gpt-oss-20b`), `AI_DAILY_REQUEST_LIMIT` (default 80), `AI_DAILY_TOKEN_LIMIT` (default 150000)
   Region: `vercel.json` runs functions in Dublin (`dub1`); create the Supabase project in **West EU (Ireland)** to match, or change both together.
3. Deploy, open `https://<project>.vercel.app`, sign in. The schema is created on first request.
   Do **not** enable paid add-ons or Pro trials; Brief needs none.

Note: Supabase may pause inactive free projects (the exact period was not confirmed in the docs checked; see the dashboard).
Stored articles are a 30-day cache by design, so a paused or reset database loses nothing that a refresh cannot rebuild,
except watchlist items and preferences.

## Architecture

```
Browser ──(open app / Refresh)──▶ POST /api/refresh  ── auth + rate limit
                                       │ refreshStep(): eligible = enabled ∧ cooldown elapsed ∧ not leased
                                       │ atomic UPDATE … RETURNING lease (≤ 8 sources/step, 4 in parallel)
                                       │ safeFetch (SSRF-safe, conditional GET, 3 MB/12 s caps) → parseFeed → sanitize
                                       │ canonical URL + guid dedup, near-title clustering, upsert in a transaction
                                       └▶ client repeats while remaining > 0, then router.refresh()
Server components ──▶ repo.ts (owner-scoped SQL) ──▶ rank.ts (recency × priority × interests × coverage) ──▶ views
```

- `src/lib/net/safe-fetch.ts` – http(s) only, no credentials/odd ports, literal-IP checks, **connect-time DNS validation**
  (blocks private, loopback, link-local/metadata, CGNAT, IPv4-mapped), per-hop redirect validation, byte/time caps.
- `src/lib/feeds/` – RSS/Atom parsing (entity declarations refused), adapters (RSS, Google News query, YouTube, GitHub releases,
  Steam), feed autodiscovery for *Add source*.
- `src/lib/ingest/` – cooldown/backoff policy (pure), leases, clustering, retention cleanup (30 days, run during refresh, at most hourly).
- `src/lib/recap.ts`, `src/lib/topics.ts`, `src/lib/ai/` – daily/weekly recaps (extractive or AI), category line types and sub-topics, headline translation, per-article summary in the reader's language.
- `src/lib/i18n.ts` – all interface strings in Polish and English.
- `src/lib/auth/` – single-owner allowlist from env, scrypt, DB sessions (SHA-256 of a random token in an HttpOnly cookie), login rate
  limiting, same-origin checks on API POSTs; server actions and pages re-check the session.
- `src/demo/` + `src/app/demo/` – static fictional fixtures; imports no database, auth, refresh or AI code.
- `db/migrations/` – SQL migrations, applied automatically.

## Limitations (honest list)

- Coverage is limited to the feeds in Settings; Brief never claims comprehensive coverage. 6 catalog candidates are unsupported
  (no public feed, login or bot blocking) and are shown as such. Google News query sources are unofficial and may break.
- Brief stores headlines, publisher snippets and image links only. There is no reader mode: full text is read on the publisher's site.
  AI summaries are explicitly based on headline + snippet only.
- AI is optional and limited by the Groq free tier (`openai/gpt-oss-20b`: about 100 requests and 200K tokens per day at the time of
  checking); Brief caps its own usage below that and falls back to the extractive digest.
- Without AI, recaps list publisher headlines (typed by keyword rules) and other-language headlines keep their language with a badge.
- Sports standings/scores appear only when a headline states them; there is no sports data API.
- Single owner by design. There is no sign-up, password reset or multi-user support; change the password by replacing the env hash.
- Not implemented (P1/P2): reader/focus mode, adaptive recommendations beyond simple feedback weighting, automatic AI
  categorization, website monitoring, Reddit/Facebook/X/newsletter ingestion, multi-source synthesis, change detection, translation.

See [PROGRESS.md](PROGRESS.md) for detailed status and next steps.
