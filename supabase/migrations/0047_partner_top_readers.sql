-- =============================================================================
-- 0047_partner_top_readers.sql
--
-- The "Global" tab of Kitobxonlar becomes a ranking of top readers: everyone in
-- the app (the caller included) ordered by the minutes they read, with their
-- finished-book count next to it. Run 0042 to 0046 first (it uses
-- reading_sessions from 0046 and the partner_* helpers from 0042 and 0043).
--
-- p_since limits the minutes to sessions on or after that day (the app sends the
-- start of this week or this month, or null for all time). Books are always the
-- total finished. Only two numbers per person are exposed: minutes read and
-- books finished, never which books or when.
--
-- Same privacy rules as the other lists: online / reading status only for
-- someone allowed to see it (partner_can_see), and people who turned off friend
-- requests are left out unless they are already a friend or have a request open
-- with the caller. The caller is always in the result: when their position is
-- beyond the requested page, their row is added at the end (pos tells where it
-- really is). Nothing is changed or deleted by this migration.
-- =============================================================================

create or replace function public.partner_top_readers(
  p_since  date default null,
  p_limit  int  default 50,
  p_offset int  default 0
)
returns table (
  user_id         uuid,
  display_name    text,
  avatar_url      text,
  relation        text,
  friendship_id   uuid,
  is_online       boolean,
  reading_until   timestamptz,
  co_session_id   uuid,
  finished_count  int,
  minutes_read    int,
  pos             int,
  is_self         boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with eligible as (
    select
      pp.id                                   as uid,
      pp.display_name                         as dname,
      pp.avatar_url                           as avatar,
      (pp.id = auth.uid())                    as me,
      case
        when pp.id = auth.uid() then 'none'
        when f.status = 'accepted' then 'friend'
        when f.status = 'pending' and f.requester_id = auth.uid() then 'request_sent'
        when f.status = 'pending' then 'request_received'
        else 'none'
      end                                     as rel,
      f.id                                    as fid,
      (coalesce(vis.ok, false) or pp.id = auth.uid()) as can_see,
      rp.last_seen,
      rp.reading_until                        as r_until,
      rp.co_session_id                        as r_co,
      (select count(*)::int from reading_progress r2
        where r2.user_id = pp.id and r2.reading_status = 'finished') as finished,
      coalesce((select sum(rs.minutes) from reading_sessions rs
        where rs.user_id = pp.id and rs.status = 'done'
          and (p_since is null or rs.day >= p_since)), 0)::int as mins
    from public_profiles pp
    left join friendships f
      on least(f.requester_id, f.addressee_id) = least(auth.uid(), pp.id)
     and greatest(f.requester_id, f.addressee_id) = greatest(auth.uid(), pp.id)
    left join partner_settings ps on ps.user_id = pp.id
    left join reader_presence rp on rp.user_id = pp.id
    cross join lateral (select public.partner_can_see(pp.id, auth.uid()) as ok) vis
    where auth.uid() is not null
      and trim(pp.display_name) <> ''
      and (pp.id = auth.uid() or coalesce(ps.accept_requests, true) or f.id is not null)
  ),
  ranked as (
    select e.*,
      (row_number() over (order by e.mins desc, e.finished desc, lower(e.dname), e.uid))::int as rank_pos
    from eligible e
  )
  select
    r.uid,
    r.dname,
    r.avatar,
    r.rel,
    r.fid,
    coalesce(r.can_see and r.last_seen > now() - interval '90 seconds', false),
    case when r.can_see and r.last_seen > now() - interval '90 seconds' and r.r_until > now() then r.r_until end,
    case when r.can_see and r.last_seen > now() - interval '90 seconds' and r.r_until > now() then r.r_co end,
    r.finished,
    r.mins,
    r.rank_pos,
    r.me
  from ranked r
  where (r.rank_pos > greatest(p_offset, 0)
         and r.rank_pos <= greatest(p_offset, 0) + least(greatest(p_limit, 1), 200))
     or r.me
  order by r.rank_pos;
$$;

revoke all on function public.partner_top_readers(date, int, int) from public, anon;
grant execute on function public.partner_top_readers(date, int, int) to authenticated;
