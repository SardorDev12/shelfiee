-- =============================================================================
-- 0049_signup_sources_untagged.sql
--
-- Replaces admin_signup_sources() from 0048 so the admin panel's "Sign-up
-- sources" page also gets the accounts that came without a tag. They come back
-- as one extra row whose ref is null. Same columns and arguments as before;
-- still admin only. Run 0048 first. Nothing is changed or deleted.
-- =============================================================================

create or replace function admin_signup_sources(p_since timestamptz default null)
returns table (ref text, signups bigint, first_at timestamptz, last_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.signup_ref, count(*), min(p.created_at), max(p.created_at)
    from profiles p
   where (p_since is null or p.created_at >= p_since)
     and exists (select 1 from profiles me where me.id = auth.uid() and me.is_admin)
   group by p.signup_ref
   order by (p.signup_ref is null), count(*) desc;
$$;

revoke all on function admin_signup_sources(timestamptz) from public, anon;
grant execute on function admin_signup_sources(timestamptz) to authenticated;
