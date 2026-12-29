-- =============================================================================
-- The daily reading goal is counted in pages. A new column, so that a goal saved
-- in minutes is never read as pages; daily_goal stays for older app versions.
-- Safe to run again.
-- =============================================================================

alter table public.reading_prefs
  add column if not exists daily_pages int check (daily_pages between 1 and 999);
