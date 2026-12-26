-- =============================================================================
-- 0054_book_formats.sql
--
-- Reading a book that is not a paper book on your own shelf: an e-book, an
-- audiobook, a book borrowed from a friend or the library, an online read.
-- These are ordinary copies (so reading time, goals, stats and the finished
-- celebration all work) with four extra facts on the copy:
--   format           paper (the default) | ebook | audio
--   origin           mine (the default) | borrowed | library | online
--   borrowed_from    a free-text name, optional
--   duration_minutes the length of an audiobook, optional
-- library_entries gets them as its last columns; the rest of the view is exactly
-- as 0051 left it. Nothing is deleted and every existing book stays a paper
-- book of its owner ("paper", "mine").
-- =============================================================================

alter table user_books add column if not exists format text not null default 'paper'
  check (format in ('paper', 'ebook', 'audio'));
alter table user_books add column if not exists origin text not null default 'mine'
  check (origin in ('mine', 'borrowed', 'library', 'online'));
alter table user_books add column if not exists borrowed_from text
  check (borrowed_from is null or char_length(borrowed_from) <= 120);
alter table user_books add column if not exists duration_minutes int
  check (duration_minutes is null or duration_minutes between 1 and 20000);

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

  rp.planned_year,

  ub.format,
  ub.origin,
  ub.borrowed_from,
  ub.duration_minutes
from user_books ub
left join bookshelf_positions bp on bp.id = ub.bookshelf_position_id
left join bookshelves bs         on bs.id = bp.bookshelf_id
left join public_profiles pp     on pp.id = ub.user_id
left join reading_progress rp    on rp.user_book_id = ub.id and rp.user_id = auth.uid();

grant select on library_entries to authenticated;
