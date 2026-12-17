# Architecture
Proposed stack: Next.js App Router, TypeScript, Tailwind, shadcn/ui, Lucide, Supabase PostgreSQL/Auth, Vercel Hobby, GitHub, Zod, rss-parser, Mozilla Readability (optional), Groq optional. Verify current free quotas and runtime limits before deployment. No cron, Redis, vector DB or separate server. Use server-only secrets. Pin compatible dependencies.

## Data model
categories; sources (adapter, URL/config, enabled, priority, cooldown, last_attempt, last_success, error, lock); articles (source, canonical URL, external ID, title, snippet, image URL, publication/fetch dates, language, category); watchlist (type, terms, exclusions); article_feedback; article_enrichments (model, content hash, language, output); daily_briefs (input hash, date, content, mode); user_preferences (last visit, interests, theme, cooldown overrides). Owner ID and RLS on private data, unique indexes on source/external ID and canonical URL as appropriate. SQL migrations in repo. Disable public signup or enforce server-side allowlist. Demo static and isolated; no service role in browser. Test anonymous and cross-user denial.

## Refresh pipeline
Client requests eligible sources on app open or manual refresh. Server checks auth, cooldown and atomic per-source lease; batch bounded parallel requests with timeouts, retry/backoff, conditional HTTP requests where supported. Split work into small requests within hosting duration limits; do not rely on work after response or tab close. Resume incomplete refresh on next interaction. Normalize, sanitize, canonicalize URLs, deduplicate exact IDs/URLs and conservative near-title matches; preserve distinct source links for related coverage. Upsert transactionally. Track partial failure; release/expire leases. Clean articles older than 30 days on refresh. Keep cached UI visible. Proposed cooldown hours: AI 2, startups 6, career 12, world 2, Poland 2, geopolitics 4, gaming 6, programming 6, health 24, culture 12, watchlist 6. User configurable; enforce safe minimum and backoff. No background schedule.

## Security
Untrusted URLs and feed content: block private/loopback/link-local/metadata addresses, validate DNS and every redirect, restrict schemes to HTTPS/HTTP, cap response bytes and time, protect against XML entity expansion, sanitize HTML, never execute embedded scripts. Treat articles as untrusted data in AI prompts; no tool execution. Avoid unrestricted image proxy; safe fallback images. Respect publisher access rules and attribution; store metadata/snippets, not bulk full text. Reader mode only where lawful and accessible. Do not bypass paywalls.

## Ranking and AI
Start with deterministic recency, source priority, topic match and category diversity; avoid repeated stories. Feedback may adjust bounded weights later. Select top evidence for digest. Groq provider abstraction, server-only key, configurable model, strict token/request budgets and cache by content hash. Verify actual model availability and quotas; no paid fallback. Use structured validated outputs with article IDs; render only valid citations, label snippet-only summaries. Mixed-language digest defaults to English pending user confirmation; per-article summary uses original language. If AI fails, show extractive digest and original snippets. No claim of complete article knowledge from headline alone.

## Deployment
.env.example with placeholders, local setup README, migrations and source seed. Vercel free subdomain and Supabase free project; verify inactivity policies, runtime and storage limits. Public demo route separate from private app. Test production auth, refresh, mobile layout and quota fallback. No automatic billing.

## Revision 2026-12-18: editions
- Ingest: items published in the last 48 h, ≤30 per fetch, deterministic noise filter (`src/lib/ingest/noise.ts`), articles kept 3 days.
- Sources carry `role` (news | commentary) and a `perspective` label. Commentary never feeds factual summaries; it only produces labelled takes, whose label comes from the cited source, not the model.
- `src/lib/edition/`: candidate selection (clusters ranked by recency, priority, source count, follows, section interest), extractive builder, AI builder (Groq json_schema, cited refs only), weekly builder over stored daily editions, storage in `editions` (60 days) keyed by input hash.
- Pages render cached or extractive editions only; `POST /api/edition {period, week?}` generates the AI version after render and returns `{changed}`. Free-tier guards: <7.5K tokens per request, daily request/token caps, reuse window, failure back-off.
