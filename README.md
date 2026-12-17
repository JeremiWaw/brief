# Brief

A private, personal newsletter. Brief reads your sources and writes you an edition: what actually happened in each field, as
plain facts, without drama, filler or clickbait. Source links sit under every story for when you want the full article.

- **Today**: the daily edition (last 24 h), one section per category, a few stories each: neutral headline, short factual summary,
  importance, a marker for stories about the teams, people and companies you follow, and collapsed source links.
- **Commentary (optional, per section)**: labelled takes from sources you mark as commentary, e.g. left and right for politics,
  expert for sports and geopolitics. The label comes from the source, never from the AI.
- **Week**: the weekly newsletter, built from the week's daily editions. The running week is a list; after Sunday the AI writes the
  full summary of what changed (under *Last week*).
- **Follows**: teams, people, companies; matched on whole words (diacritic-insensitive), prioritised and marked, optionally also
  searched via a Google News query.
- **Sources**: 54 validated feeds incl. 8 commentary sources ([SOURCE_STATUS.md](SOURCE_STATUS.md)); add any site/feed/YouTube
  channel/GitHub repo/Steam game by URL; per-source role (news/commentary), perspective label, priority, health.
- **Less noise**: items older than 48 h, live blogs, quizzes, horoscopes, galleries, sponsored posts, podcasts and betting tips are
  dropped at ingest; articles are kept only 3 days as input, editions (with their links) 60 days.
- **AI (free tier)**: Groq `openai/gpt-oss-120b`, one daily edition per day and one weekly edition per finished week (about
  5–7 requests a day of the 100 allowed). Without a key, or if it fails, a clearly labelled headline edition is shown.
- **Polish / English** interface and editions (Polish default); light/dark theme; responsive from 375 px phones to desktop.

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
Server components ──▶ getEdition (cached AI or extractive edition, never calls AI)
Browser ──(edition pending)──▶ POST /api/edition ──▶ generateEdition (one run per edition, Groq, cited refs only) ──▶ editions
```

- `src/lib/net/safe-fetch.ts` – http(s) only, no credentials/odd ports, literal-IP checks, **connect-time DNS validation**
  (blocks private, loopback, link-local/metadata, CGNAT, IPv4-mapped), per-hop redirect validation, byte/time caps.
- `src/lib/feeds/` – RSS/Atom parsing (entity declarations refused), adapters (RSS, Google News query, YouTube, GitHub releases,
  Steam), feed autodiscovery for *Add source*.
- `src/lib/ingest/` – cooldown/backoff policy (pure), leases, clustering, noise filter, retention cleanup (articles 3 days, editions 60 days; run during refresh, at most hourly).
- `src/lib/edition/` – candidate selection, extractive and AI builders (daily from articles, weekly from daily editions), storage and caching; `src/lib/ai/provider.ts` – Groq client with daily caps.
- `src/lib/i18n.ts` – all interface strings in Polish and English.
- `src/lib/auth/` – single-owner allowlist from env, scrypt, DB sessions (SHA-256 of a random token in an HttpOnly cookie), login rate
  limiting, same-origin checks on API POSTs; server actions and pages re-check the session.
- `src/demo/` + `src/app/demo/` – static fictional fixtures; imports no database, auth, refresh or AI code.
- `db/migrations/` – SQL migrations, applied automatically.

## Limitations (honest list)

- Coverage is limited to the feeds in Settings; Brief never claims comprehensive coverage. Google News query sources are unofficial
  and may break. Some candidates are unsupported (no public feed, login or bot blocking) and are listed as such.
- Brief stores headlines and publisher snippets only, never full text; AI summaries are based on those, so details can be thin.
- AI output is checked (only cited items, links from stored articles, take labels from sources) but can still misstate details, and
  takes from short commentary snippets are the least reliable part. Polish grammar is occasionally off.
- Groq free tier (checked 2026-12-18): 10 requests/min, 100/day, 8K tokens/min, 200K tokens/day. Production and local runs share it.
- No sports data API: scores appear only when a source states them; standings are links to official tables.
- Single owner by design: no sign-up or password reset; change the password by replacing the env hash.

See [PROGRESS.md](PROGRESS.md) for detailed status and next steps.
