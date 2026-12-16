-- Brief initial schema. Applied automatically by src/lib/db/migrate.ts (advisory-locked) or `npm run db:migrate`.
-- Access model: only the server connects (table owner). RLS is enabled with NO policies on every table, so
-- Supabase's PostgREST roles (anon/authenticated) cannot read or write anything even with the public anon key.
-- Every private row carries owner_id and all server queries are scoped by it.

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  user_agent text
);
create index sessions_user_idx on sessions(user_id);

create table rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count int not null
);

create table categories (
  slug text primary key,
  name text not null,
  sort_order int not null,
  default_cooldown_minutes int not null
);

create table sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  name text not null,
  category_slug text not null references categories(slug),
  adapter text not null,                     -- rss | google_news | youtube | github_releases | steam_news | unsupported
  config jsonb not null default '{}'::jsonb,
  feed_url text,                             -- resolved fetch URL (null for unsupported)
  site_url text,
  language text,
  status text not null default 'active',     -- active | unsupported | needs_config
  status_note text,
  is_discovery boolean not null default false, -- aggregator/discovery source (e.g. Google News query), not a publisher feed
  enabled boolean not null default true,
  priority smallint not null default 3 check (priority between 1 and 5),
  cooldown_minutes int check (cooldown_minutes is null or cooldown_minutes >= 15),
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  consecutive_failures int not null default 0,
  last_item_count int,
  etag text,
  last_modified text,
  lease_until timestamptz,
  lease_token text,
  created_at timestamptz not null default now()
);
create unique index sources_owner_feed_uidx on sources(owner_id, feed_url) where feed_url is not null;
create index sources_owner_idx on sources(owner_id);

create table articles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  source_id uuid not null references sources(id) on delete cascade,
  external_id text not null,
  url text not null,
  canonical_url text not null,
  title text not null,
  snippet text not null default '',
  image_url text,
  author text,
  language text,
  category_slug text not null references categories(slug),
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  sort_at timestamptz not null,              -- coalesce(published_at, fetched_at)
  story_key uuid not null,                   -- near-duplicate cluster id
  search_text text not null
);
create unique index articles_source_ext_uidx on articles(source_id, external_id);
create unique index articles_owner_canon_uidx on articles(owner_id, canonical_url);
create index articles_owner_sort_idx on articles(owner_id, sort_at desc);
create index articles_owner_cat_sort_idx on articles(owner_id, category_slug, sort_at desc);
create index articles_owner_fetched_idx on articles(owner_id, fetched_at desc);
create index articles_story_idx on articles(story_key);

create table watchlist_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('topic','company','product','event')),
  terms text[] not null,
  exclusions text[] not null default '{}',
  discovery_source_id uuid references sources(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index watchlist_owner_idx on watchlist_items(owner_id);

create table article_feedback (
  owner_id uuid not null references users(id) on delete cascade,
  article_id uuid not null references articles(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (owner_id, article_id)
);

create table article_enrichments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  article_id uuid not null references articles(id) on delete cascade,
  kind text not null,
  model text not null,
  content_hash text not null,
  language text,
  output jsonb not null,
  created_at timestamptz not null default now()
);
create unique index enrich_uidx on article_enrichments(article_id, kind, content_hash);

create table daily_briefs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  brief_date date not null,
  input_hash text not null,
  mode text not null check (mode in ('ai','extractive')),
  model text,
  content jsonb not null,
  created_at timestamptz not null default now()
);
create unique index daily_briefs_uidx on daily_briefs(owner_id, input_hash, mode);

create table user_preferences (
  owner_id uuid primary key references users(id) on delete cascade,
  last_seen_at timestamptz,
  visit_baseline_at timestamptz,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  view_mode text not null default 'grid' check (view_mode in ('grid','list')),
  category_interest jsonb not null default '{}'::jsonb,   -- slug -> 0 (hidden) | 1 (normal) | 2 (more)
  category_cooldowns jsonb not null default '{}'::jsonb,  -- slug -> minutes
  priority_topics text[] not null default '{}',
  last_cleanup_at timestamptz,
  updated_at timestamptz not null default now()
);

create table ai_usage (
  owner_id uuid not null references users(id) on delete cascade,
  day date not null,
  requests int not null default 0,
  tokens int not null default 0,
  primary key (owner_id, day)
);

alter table users enable row level security;
alter table sessions enable row level security;
alter table rate_limits enable row level security;
alter table categories enable row level security;
alter table sources enable row level security;
alter table articles enable row level security;
alter table watchlist_items enable row level security;
alter table article_feedback enable row level security;
alter table article_enrichments enable row level security;
alter table daily_briefs enable row level security;
alter table user_preferences enable row level security;
alter table ai_usage enable row level security;

-- On Supabase, also strip default grants from the API roles (defense in depth on top of RLS).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon';
    execute 'revoke all on all sequences in schema public from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on all tables in schema public from authenticated';
    execute 'revoke all on all sequences in schema public from authenticated';
  end if;
end $$;
