-- =============================================================================
-- 0050_coreading_lobby.sql
--
-- A one-minute wait before a shared reading session starts. Run 0042 to 0047
-- first. Without this migration the app falls back to starting the session at
-- once, as before.
--
-- When someone starts reading together, the session is created "waiting":
--   * started_at holds the deadline of the wait (now + 60 seconds),
--   * the host can press Start at any time (co_lobby_start),
--   * a friend who accepts the invitation starts it for both, 3 seconds later
--     (co_respond below),
--   * when the minute passes with no answer nothing starts by itself: the host
--     is asked whether to start alone or wait another minute (co_lobby_wait),
--   * the host can cancel, which removes the session (co_lobby_cancel).
-- co_lobby_info is what the host's screen asks every couple of seconds.
-- Nothing existing is deleted; the only change to an existing function is that
-- co_respond starts a waiting session.
-- =============================================================================

alter table co_sessions add column if not exists waiting boolean not null default false;

create type co_lobby_info as (
  session_id   uuid,
  started_at   timestamptz,
  duration_sec int,
  waiting      boolean
);

-- Creates a waiting session and invites friends. Same rules as co_create.
create or replace function public.co_lobby_create(p_duration int, p_invitees uuid[])
returns co_lobby_info
language plpgsql
security definer
set search_path = public
as $$
declare
  v_info co_session_info;
begin
  v_info := public.co_create(now() + interval '60 seconds', p_duration, p_invitees);
  update co_sessions set waiting = true where id = v_info.session_id;
  return (v_info.session_id, v_info.started_at, v_info.duration_sec, true)::co_lobby_info;
end;
$$;

-- Where a session stands. Only for people in it.
create or replace function public.co_lobby_info(p_session uuid)
returns co_lobby_info
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.started_at, s.duration_sec, s.waiting
  from co_sessions s
  where s.id = p_session
    and exists (select 1 from co_session_members m where m.session_id = s.id and m.user_id = auth.uid());
$$;

-- Host: start now, without waiting for anyone.
create or replace function public.co_lobby_start(p_session uuid)
returns co_lobby_info
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session co_sessions%rowtype;
begin
  select * into v_session from co_sessions where id = p_session and host_id = auth.uid();
  if not found then
    raise exception 'Not available';
  end if;
  if v_session.waiting then
    update co_sessions set waiting = false, started_at = now() where id = p_session returning * into v_session;
  end if;
  return (v_session.id, v_session.started_at, v_session.duration_sec, v_session.waiting)::co_lobby_info;
end;
$$;

-- Host: wait another minute.
create or replace function public.co_lobby_wait(p_session uuid)
returns co_lobby_info
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session co_sessions%rowtype;
begin
  select * into v_session from co_sessions where id = p_session and host_id = auth.uid() and waiting;
  if not found then
    raise exception 'Not available';
  end if;
  update co_sessions set started_at = now() + interval '60 seconds' where id = p_session returning * into v_session;
  return (v_session.id, v_session.started_at, v_session.duration_sec, v_session.waiting)::co_lobby_info;
end;
$$;

-- Host: give up before it started. Removes the session and its invitations.
create or replace function public.co_lobby_cancel(p_session uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from co_sessions where id = p_session and host_id = auth.uid() and waiting;
end;
$$;

-- Answering an invitation: accepting a waiting session starts it for everyone in 3 seconds.
create or replace function public.co_respond(p_session uuid, p_accept boolean)
returns co_session_info
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session co_sessions%rowtype;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;

  select * into v_session from co_sessions where id = p_session;
  if not found or not exists (
    select 1 from co_session_members m where m.session_id = p_session and m.user_id = v_uid
  ) then
    raise exception 'Not available';
  end if;

  if not p_accept then
    update co_session_members set status = 'declined'
    where session_id = p_session and user_id = v_uid and status = 'invited';
    return null;
  end if;

  if v_session.waiting then
    update co_sessions set waiting = false, started_at = now() + interval '3 seconds'
    where id = p_session returning * into v_session;
  elsif v_session.started_at + make_interval(secs => v_session.duration_sec) <= now() then
    raise exception 'This session has ended';
  end if;

  update co_session_members set status = 'joined'
  where session_id = p_session and user_id = v_uid and status in ('invited', 'joined');

  return (v_session.id, v_session.started_at, v_session.duration_sec)::co_session_info;
end;
$$;

revoke all on function
  public.co_lobby_create(int, uuid[]), public.co_lobby_info(uuid), public.co_lobby_start(uuid),
  public.co_lobby_wait(uuid), public.co_lobby_cancel(uuid)
  from public, anon;
grant execute on function
  public.co_lobby_create(int, uuid[]), public.co_lobby_info(uuid), public.co_lobby_start(uuid),
  public.co_lobby_wait(uuid), public.co_lobby_cancel(uuid)
  to authenticated;
