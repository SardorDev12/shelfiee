-- =============================================================================
-- 0052_year_story_seen.sql
--
-- Which years' "year in review" story a person has watched, kept per person
-- instead of per device. Watching it on one phone or browser now counts on every
-- other device, and stays counted. One row per person and year; only the person's
-- own rows are visible and nothing is ever updated or deleted by the app.
-- =============================================================================

create table year_story_seen (
  user_id  uuid not null references profiles (id) on delete cascade,
  year     int  not null check (year between 2000 and 2100),
  seen_at  timestamptz not null default now(),
  primary key (user_id, year)
);

alter table year_story_seen enable row level security;

create policy "own year story seen: select" on year_story_seen
  for select to authenticated using (user_id = auth.uid());
create policy "own year story seen: insert" on year_story_seen
  for insert to authenticated with check (user_id = auth.uid());

grant select, insert on year_story_seen to authenticated;
