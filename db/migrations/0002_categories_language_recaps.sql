-- 2026-12-16 revision: new category set (Business replaces Startups & Business and Career; Sports and Music added),
-- language preference, watchlist de-duplication + ranking boost, source sub-topics, catalog versioning.

-- Categories ---------------------------------------------------------------------------------------------------
insert into categories(slug, name, sort_order, default_cooldown_minutes) values
  ('business', 'Business', 3, 240),
  ('sports', 'Sports', 6, 120),
  ('music', 'Music', 7, 360)
on conflict (slug) do nothing;

update sources set category_slug = 'business' where category_slug = 'startups';
update articles set category_slug = 'business' where category_slug = 'startups';

-- Career & Opportunities is retired: its catalog sources go away (articles cascade); any user-added or watchlist
-- discovery source that pointed there is kept and moved to World News instead of being deleted.
delete from sources where category_slug = 'career' and name in ('Devpost', 'Luma', 'YC Work at a Startup', 'Opportunities via Google News');
update sources set category_slug = 'world' where category_slug = 'career';
update articles set category_slug = 'world' where category_slug = 'career';
delete from categories where slug in ('startups', 'career');

update user_preferences set
  category_interest = (category_interest - 'career' - 'startups')
    || case when category_interest ? 'startups' then jsonb_build_object('business', category_interest->'startups') else '{}'::jsonb end,
  category_cooldowns = (category_cooldowns - 'career' - 'startups')
    || case when category_cooldowns ? 'startups' then jsonb_build_object('business', category_cooldowns->'startups') else '{}'::jsonb end;

-- Sources: optional sub-topic label (e.g. sports → nba) -----------------------------------------------------------
alter table sources add column subtopic text;

-- Preferences: display language (Polish default), optional same-language filter, catalog version ---------------
alter table user_preferences add column language text not null default 'pl' check (language in ('pl', 'en'));
alter table user_preferences add column only_my_language boolean not null default false;
alter table user_preferences add column catalog_version int not null default 1;

-- Watchlist: one watch per normalized name; "boost" replaces the separate priority-topics list -------------------
alter table watchlist_items add column name_key text;
alter table watchlist_items add column boost boolean not null default false;
-- Same key as the app's normalizeForSearch for typical names: lower-case, trimmed, Polish diacritics folded.
update watchlist_items set name_key = translate(lower(trim(name)), 'ąćęłńóśźż', 'acelnoszz');
delete from watchlist_items w using watchlist_items older
  where w.owner_id = older.owner_id and w.name_key = older.name_key
    and (older.created_at, older.id) < (w.created_at, w.id);
alter table watchlist_items alter column name_key set not null;
create unique index watchlist_owner_name_uidx on watchlist_items(owner_id, name_key);

-- Former priority topics become boosted watches (same matching rules), then the column is retired.
insert into watchlist_items(owner_id, name, name_key, kind, terms, boost)
  select p.owner_id, t, translate(lower(trim(t)), 'ąćęłńóśźż', 'acelnoszz'), 'topic', array[t], true
  from user_preferences p, unnest(p.priority_topics) t
on conflict (owner_id, name_key) do update set boost = true;
alter table user_preferences drop column priority_topics;

-- Recaps reuse daily_briefs as a cache; drop the old daily-brief rows (different content shape).
delete from daily_briefs;
alter table daily_briefs add column period text not null default 'day' check (period in ('day', 'week'));
alter table daily_briefs add column language text not null default 'pl';
create index daily_briefs_lookup_idx on daily_briefs(owner_id, period, language, mode, created_at desc);

-- Headline translations are cached in article_enrichments (kind = 'translation', language = target).
create index enrich_owner_kind_lang_idx on article_enrichments(owner_id, kind, language);
