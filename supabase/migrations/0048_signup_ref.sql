-- =============================================================================
-- 0048_signup_ref.sql
--
-- Remembers which campaign link a new account came from (for example
-- https://app.shelfiee.uz/?ref=yt-anna gives signup_ref = 'yt-anna'), so the
-- owner can count how many sign-ups a video or post brought in.
--
-- The app keeps the tag from the first visit and, after the person signs in,
-- calls record_signup_ref once. The tag is only saved:
--   * once per account (first touch wins, never overwritten),
--   * for accounts created in the last 3 days (an old user clicking a link is
--     not a new sign-up),
--   * after cleaning: lower case letters, digits, "-", "_" and ".", max 40.
-- admin_signup_sources() gives the counts per tag, for admins only.
-- Nothing existing is changed or deleted.
-- =============================================================================

alter table profiles add column if not exists signup_ref text;

create or replace function record_signup_ref(p_ref text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref text := left(regexp_replace(lower(coalesce(p_ref, '')), '[^a-z0-9_.-]', '', 'g'), 40);
  v_rows int;
begin
  if auth.uid() is null or v_ref = '' then
    return false;
  end if;

  update profiles
     set signup_ref = v_ref
   where id = auth.uid()
     and signup_ref is null
     and created_at > now() - interval '3 days';

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke all on function record_signup_ref(text) from public, anon;
grant execute on function record_signup_ref(text) to authenticated;

create or replace function admin_signup_sources(p_since timestamptz default null)
returns table (ref text, signups bigint, first_at timestamptz, last_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.signup_ref, count(*), min(p.created_at), max(p.created_at)
    from profiles p
   where p.signup_ref is not null
     and (p_since is null or p.created_at >= p_since)
     and exists (select 1 from profiles me where me.id = auth.uid() and me.is_admin)
   group by p.signup_ref
   order by count(*) desc;
$$;

revoke all on function admin_signup_sources(timestamptz) from public, anon;
grant execute on function admin_signup_sources(timestamptz) to authenticated;
