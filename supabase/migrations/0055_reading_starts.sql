-- =============================================================================
-- When each visible reader's running timer started, so Kitobxonlar can show
-- "O‘qiyapti 15:23" (time read) for a timer with no goal, instead of a
-- countdown to its 3-hour cap.
--
-- Only people the caller may see (the same rule as the lists: themselves, or
-- anyone whose status is shared with them) who are online and reading now.
-- Run once in the Supabase SQL Editor.
-- =============================================================================

create or replace function public.partner_reading_starts()
returns table (user_id uuid, started_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select rp.user_id, rp.reading_started_at
  from reader_presence rp
  where rp.reading_until > now()
    and rp.reading_started_at is not null
    and rp.last_seen > now() - interval '90 seconds'
    and public.partner_visible_to_me(rp.user_id);
$$;

grant execute on function public.partner_reading_starts() to authenticated;
