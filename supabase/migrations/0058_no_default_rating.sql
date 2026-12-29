-- =============================================================================
-- A finished book starts unrated (0 stars) until the reader picks a rating.
-- Removes the 1-star default added in 0057. Safe to run again.
-- =============================================================================

drop trigger if exists reading_progress_default_rating on public.reading_progress;
drop function if exists public.default_finished_rating();
