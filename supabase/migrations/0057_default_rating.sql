-- =============================================================================
-- Every finished book has a star rating (the AI suggestions rely on it). A book
-- finished without one, by any route (status change, timer, bulk finish,
-- import), gets 3 stars, which the reader can change. Run once in the SQL Editor.
-- =============================================================================

create or replace function public.default_finished_rating()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.reading_status = 'finished' and new.rating is null then
    new.rating := 3;
  end if;
  return new;
end;
$$;

drop trigger if exists reading_progress_default_rating on public.reading_progress;
create trigger reading_progress_default_rating
  before insert or update on public.reading_progress
  for each row execute function public.default_finished_rating();

-- Books already finished without a rating get 3 too. This changes existing
-- data; leave these two lines out to keep old books unrated.
update public.reading_progress set rating = 3
  where reading_status = 'finished' and rating is null;
