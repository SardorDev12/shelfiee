-- =============================================================================
-- 0051_planned_year.sql
--
-- "Plan to read in 2027": a year a person plans to read a want-to-read book.
-- Kept per person on reading_progress (a shared copy has one row per member),
-- and null means "someday". library_entries gets it as its last column; the
-- rest of the view is exactly as 0030 left it. Nothing is deleted.
-- =============================================================================

alter table reading_progress add column if not exists planned_year int
  check (planned_year is null or planned_year between 2000 and 2100);

create or replace view library_entries
with (security_invoker = true)
as
select
  ub.id,
  ub.user_id,
  coalesce(rp.reading_status, 'want_to_read') as reading_status,
  ub.condition,
  rp.rating,
  rp.review,
  rp.notes,
  ub.date_added,
  rp.date_finished,
  ub.availability_type,
  ub.listed_at,
  ub.exchange_preferences,
  ub.sale_price,
  ub.sale_currency,
  ub.price_negotiable,
  ub.sale_description,
  ub.bookshelf_position_id,
  ub.updated_at,

  ub.title,
  ub.subtitle,
  ub.authors,
  ub.cover_url,
  ub.isbn13,
  ub.publisher,
  ub.publication_year,
  ub.language,
  ub.page_count,
  ub.description,

  bs.id            as bookshelf_id,
  bs.name          as bookshelf_name,
  bs.sort_order    as bookshelf_sort_order,
  bp.shelf_number,
  bp.row_number,
  bp.label         as position_label,

  ub.household_id,
  pp.display_name  as added_by_name,
  pp.avatar_url    as added_by_avatar_url,

  rp.date_started,
  rp.current_page,
  rp.progress_percent,

  ub.shelf_note,

  rp.planned_year
from user_books ub
left join bookshelf_positions bp on bp.id = ub.bookshelf_position_id
left join bookshelves bs         on bs.id = bp.bookshelf_id
left join public_profiles pp     on pp.id = ub.user_id
left join reading_progress rp    on rp.user_book_id = ub.id and rp.user_id = auth.uid();

grant select on library_entries to authenticated;
