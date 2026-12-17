alter table sources add column role text not null default 'news' check (role in ('news', 'commentary'));
alter table sources add column perspective text check (perspective is null or length(perspective) between 1 and 40);
alter table sources drop column subtopic;

alter table user_preferences add column commentary jsonb not null default '{}'::jsonb;
alter table user_preferences drop column view_mode;
alter table user_preferences drop column only_my_language;

alter table watchlist_items drop column kind;
alter table watchlist_items drop column boost;

drop table article_feedback;
drop table article_enrichments;
drop table daily_briefs;

create table editions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  period text not null check (period in ('day', 'week')),
  edition_date date not null,
  language text not null check (language in ('pl', 'en')),
  mode text not null check (mode in ('ai', 'extractive', 'failed')),
  model text,
  input_hash text not null,
  content jsonb not null,
  created_at timestamptz not null default now()
);
create unique index editions_uidx on editions(owner_id, period, edition_date, language, mode);
alter table editions enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on editions from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on editions from authenticated';
  end if;
end $$;

alter table articles rename column author to publisher;
update articles a set publisher = null from sources s where s.id = a.source_id and s.adapter <> 'google_news';
alter table articles drop column image_url;
alter table articles drop column search_text;
alter table articles drop column published_at;
alter table articles drop column fetched_at;
drop index if exists articles_owner_cat_sort_idx;
drop index if exists articles_story_idx;
delete from articles where sort_at < now() - interval '3 days';
