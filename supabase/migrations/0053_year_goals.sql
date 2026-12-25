-- =============================================================================
-- 0053_year_goals.sql
--
-- The yearly reading goal ("how many books this year"), kept per person instead
-- of per device, so signing in again, or on another phone or browser, brings it
-- back instead of asking for it. One row per person and year; the app keeps the
-- newest change (updated_at) when two devices disagree. Only the person's own
-- rows are visible.
-- =============================================================================

create table year_goals (
  user_id    uuid not null references profiles (id) on delete cascade,
  year       int  not null check (year between 2000 and 2100),
  books      int  not null check (books between 1 and 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, year)
);

alter table year_goals enable row level security;

create policy "own year goals: select" on year_goals
  for select to authenticated using (user_id = auth.uid());
create policy "own year goals: insert" on year_goals
  for insert to authenticated with check (user_id = auth.uid());
create policy "own year goals: update" on year_goals
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on year_goals to authenticated;
