# Brief

**A private, AI-written personal newsletter built from your own news sources.**

Brief reads the RSS feeds you choose and writes you an edition: what actually happened in each field you care about, as short
factual summaries, without drama, filler or clickbait. Stories about the teams, people and companies you follow come first, optional
commentary shows how different sides read a story, and every story links to its sources for when you want the full article.

Public demo with fictional sample editions: **https://brief-eight.vercel.app/demo**

| Today (desktop) | Today (mobile) |
|---|---|
| ![Daily edition on desktop](docs/screenshots/today-desktop.png) | ![Daily edition on a phone](docs/screenshots/today-mobile.png) |

| Commentary takes and sources | Weekly edition (dark mode) |
|---|---|
| ![A story with left and right takes and its source link](docs/screenshots/takes.png) | ![Weekly edition in dark mode](docs/screenshots/week-desktop.png) |

## The problem

Staying informed usually means visiting many sites or scrolling social feeds: a lot of repetition, outrage framing and filler for a
small amount of new information. An RSS reader removes the site-hopping but still leaves you with hundreds of headlines a day.
Brief is meant to replace both with one short, calm daily read and a weekly summary of what changed, written only from sources the
owner picked, with every claim traceable to a source link.

## Features

- **Daily edition** (last 24 h): one section per category (World, Poland, Geopolitics, Business, AI & Technology, Programming,
  Sports, Music, Gaming, Health & Fitness). Each story has a neutral headline, a short factual summary, an importance level and
  collapsed source links. An overview line summarises the day.
- **Weekly edition**: built from the week's daily editions. The running week is a list of daily stories; once the week is over, the
  AI writes a summary of what changed in each field (*Last week* tab).
- **Follows**: teams, people or companies, matched on whole words (diacritic-insensitive). Matching stories are prioritised and
  marked, while at least half of each section stays reserved for the wider field. A follow can also add a Google News query source.
- **Commentary (optional, per section)**: sources can be marked as *commentary* with a perspective label (for example left, right,
  expert). Commentary never feeds the factual summary; it only produces labelled takes, and the label comes from the source's
  setting, never from the model.
- **Sources**: a validated catalog of 54 active feeds, 8 of them commentary sources (see [SOURCE_STATUS.md](SOURCE_STATUS.md)).
  Add a site, feed, YouTube channel, GitHub repository or Steam game by URL; set role, perspective, priority; see per-source health.
- **Noise reduction**: items older than 48 h, live blogs, quizzes, horoscopes, galleries, sponsored posts, podcasts, stock-quote
  pages and betting tips are dropped by a deterministic filter before anything is stored or summarised.
- **Works without AI**: with no API key, over budget or on failure, a clearly labelled edition of publisher headlines and opening
  sentences is shown instead.
- **Refresh on demand only**: sources are fetched when the app is opened or on *Refresh*, with per-category cooldowns enforced by
  the server across devices. There are no cron jobs or background polling.
- **Interface**: Polish (default) or English for interface and editions, light/dark/system theme, responsive from 375 px phones to
  desktop, keyboard accessible.
- **Public demo** at `/demo`: static fictional editions, isolated from the database, authentication and AI.

## How it works

```
Browser ──(open app / Refresh)──▶ POST /api/refresh ── auth, same-origin, rate limit
                                     │ lease ≤ 8 eligible sources per step (atomic UPDATE … RETURNING), 4 fetched in parallel
                                     │ SSRF-safe fetch (DNS checked at connect time, redirects re-validated, size/time caps)
                                     │ parse RSS/Atom → sanitise → noise filter → 48 h window → dedupe and cluster → upsert
                                     └▶ client repeats while sources remain, then re-renders
Server component ──▶ getEdition(): cached AI edition, or an extractive edition built on the fly (never calls the AI)
Browser ──(after refresh, if an AI edition is due)──▶ POST /api/edition ──▶ generateEdition()
                                     │ one run per edition at a time (lease), small batches within free-tier token limits
                                     │ model output validated: only cited items, links taken from stored articles, take labels
                                     │ from source settings; categories the model skips fall back to headlines with a note
                                     └▶ stored in `editions`; the page re-renders
```

- **AI cadence**: one AI daily edition per day and one AI weekly edition per finished week (about 5–7 requests a day). An edition is
  regenerated only when the owner changes section, commentary or follow settings.
- **Storage**: articles are an input pool kept for 3 days; editions embed their own source links and are kept for 60 days.

| Path | Responsibility |
|---|---|
| `src/lib/net/` | SSRF-safe fetcher: http(s) only, private/loopback/link-local/metadata addresses blocked at connect time, per-hop redirect checks, byte and time caps |
| `src/lib/feeds/` | RSS/Atom parsing (entity declarations refused), adapters (RSS, Google News query, YouTube, GitHub releases, Steam), feed autodiscovery |
| `src/lib/ingest/` | Refresh steps, cooldown/back-off policy, leases, clustering, noise filter, retention |
| `src/lib/edition/` | Candidate selection, extractive and AI builders (daily from articles, weekly from daily editions), caching and storage |
| `src/lib/ai/provider.ts` | Groq client: strict JSON-schema output, daily request/token caps in Postgres, retry rules |
| `src/lib/auth/` | Single-owner allowlist from env, scrypt password hash, DB sessions, login rate limiting |
| `src/app/` | Pages (Today, Week, Follows, Settings, login, demo), server actions, API routes |
| `db/migrations/` | SQL migrations, applied automatically under an advisory lock |

## Tech stack

Next.js 16 (App Router, server components, server actions) · React 19 · TypeScript · Tailwind CSS 4 · Zod · Postgres via
`postgres` (Postgres.js): Supabase Free in production, PGlite locally and in tests · Groq API free tier (`openai/gpt-oss-120b`) ·
Vitest · Playwright · Vercel Hobby. No paid services.

## Run locally

Requirements: Node.js ≥ 22 (tested with 24.24 LTS). No Docker or system Postgres needed.

```bash
npm install
cp .env.example .env.local
npm run hash-password -- 'choose a long passphrase'   # paste the output into BRIEF_OWNER_PASSWORD_HASH
# set BRIEF_OWNER_EMAIL in .env.local; optionally GROQ_API_KEY (free at console.groq.com)

npm run db:local     # terminal 1: embedded Postgres (PGlite) on 127.0.0.1:54329, data in .data/pglite
npm run dev          # terminal 2: http://localhost:3000
```

Sign in with the owner email and passphrase. On first sign-in Brief creates the schema, seeds the source catalog and starts the
first refresh. The public demo is at `/demo`.

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Development server, production build, production server |
| `npm run db:local` | Local single-connection Postgres (PGlite socket server) |
| `npm run lint` · `npm run typecheck` · `npm test` | ESLint · route type generation + `tsc` · Vitest (unit and Postgres integration tests) |
| `npm run hash-password -- '<pw>'` | Generates `BRIEF_OWNER_PASSWORD_HASH` (scrypt) |
| `npm run validate-sources` | Fetches and parses every catalog feed through the production code path (`--only "A,B"`, `--url "Name=https://…"`) |
| `node scripts/e2e-demo.mjs <dir>` | Browser test of the demo, plus anonymous and forged-session denial checks (`BASE_URL`) |
| `node scripts/e2e-private.mjs <dir>` | Browser test of the private app (`BASE_URL`, `OWNER_EMAIL`, `OWNER_PASSWORD`); use a throwaway database |

## Deploy (free tier)

1. **Supabase** (Free): create a project and copy the *Transaction pooler* connection string (port 6543). Brief sends one statement
   per connection at a time, which the transaction pooler requires. Brief uses Supabase only as Postgres; migrations enable row-level
   security with no policies and revoke the `anon`/`authenticated` grants, so the public API key cannot read anything.
2. **Vercel** (Hobby): import the repository and set `DATABASE_URL`, `BRIEF_OWNER_EMAIL`, `BRIEF_OWNER_PASSWORD_HASH`, and optionally
   `GROQ_API_KEY`, `GROQ_MODEL` (default `openai/gpt-oss-120b`), `AI_DAILY_REQUEST_LIMIT` (default 80), `AI_DAILY_TOKEN_LIMIT`
   (default 150000). `vercel.json` runs functions in Dublin (`dub1`); create the Supabase project in the same region or change both.
3. Deploy and sign in; the schema is created on first use. No paid add-ons are needed.

## Testing

- **Unit and integration tests** (Vitest, 167 tests): ingestion security (SSRF, XML entities, sanitising), noise filter (Polish and
  English positives and negatives), cooldown policy, edition selection, extractive and AI builders with a stubbed Groq API (citation
  filtering, take labels, follows, fallbacks, back-off, budget, one run at a time), weekly editions, daylight-saving week boundaries,
  migrations on pre-existing data, auth and sessions, row-level-security denial for Supabase API roles, catalog invariants, i18n parity.
  Database tests run against in-process PGlite, so `npm test` needs no running services.
- **Browser tests** (Playwright scripts): demo pages on desktop and 375 px, no horizontal overflow, no console errors, no private API
  calls from the demo, anonymous and forged-session requests rejected; private app flows against a throwaway database.
- **Live checks**: every catalog feed validated through the production fetch/parse path; AI output reviewed against real articles
  and real Groq responses during development.

## Known limitations

- Coverage is limited to the configured feeds; Brief never claims comprehensive coverage. Google News query sources are unofficial
  and may break.
- Brief stores headlines and publisher snippets only, never full text, so summaries can be thin.
- AI output is constrained and validated but can still misstate details. Takes written from short commentary snippets are the least
  reliable part, and Polish phrasing is occasionally unnatural.
- Groq free tier (checked 2026-12-18): 10 requests/min, 100/day, 8K tokens/min, 200K tokens/day. A busy minute can return a
  rate-limit error; Brief then shows the headline edition and retries a few minutes later.
- The weekly summary only covers days on which the app was opened, because fetching happens only on demand. Missing days are listed.
- No sports data API: scores appear only when a source states them; standings are links to official tables.
- Single owner by design: there is no sign-up or password reset; the password is changed by replacing the hash in the environment.

## Project notes

Brief was built in December 2026 by its owner together with AI coding agents (Claude Code). [SPEC.md](SPEC.md), [ARCHITECTURE.md](ARCHITECTURE.md),
[TASKS.md](TASKS.md) and [PROGRESS.md](PROGRESS.md) record the requirements, the decisions and the verification log as the project evolved.
