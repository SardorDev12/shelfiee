-- =============================================================================
-- Daily limit for the AI book suggestions (Edge Function `suggest-book`).
-- Only the function (service role) can read or change the counter, so a
-- reader cannot reset their own limit. Run once in the Supabase SQL Editor.
-- =============================================================================

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  used    int  not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Counts one suggestion. Returns how many are left today, or -1 if the limit was already reached.
create or replace function public.ai_take_suggestion(p_user uuid, p_limit int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used int;
begin
  insert into ai_usage (user_id, day, used)
  values (p_user, (now() at time zone 'Asia/Tashkent')::date, 1)
  on conflict (user_id, day) do update set used = ai_usage.used + 1
    where ai_usage.used < p_limit
  returning used into v_used;
  if v_used is null then
    return -1;
  end if;
  return p_limit - v_used;
end;
$$;

-- Gives the suggestion back when the AI service failed.
create or replace function public.ai_return_suggestion(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update ai_usage set used = greatest(used - 1, 0)
  where user_id = p_user and day = (now() at time zone 'Asia/Tashkent')::date;
$$;

revoke execute on function public.ai_take_suggestion(uuid, int) from public, anon, authenticated;
revoke execute on function public.ai_return_suggestion(uuid) from public, anon, authenticated;
grant execute on function public.ai_take_suggestion(uuid, int) to service_role;
grant execute on function public.ai_return_suggestion(uuid) to service_role;
