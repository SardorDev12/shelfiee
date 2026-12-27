import type { LibraryEntry } from '@/types/database';

/** The to-read books, newest addition first. */
export function toReadBooks(library: LibraryEntry[]): LibraryEntry[] {
  return library.filter((entry) => entry.reading_status === 'want_to_read').sort((a, b) => b.date_added.localeCompare(a.date_added));
}

/**
 * The pick shown when the AI cannot be used: the oldest wish not shown yet
 * (it has waited the longest), preferring books planned for this year.
 */
export function fallbackPick(library: LibraryEntry[], exclude: string[], year: number): LibraryEntry | null {
  const all = toReadBooks(library).reverse();
  const fresh = all.filter((entry) => !exclude.includes(entry.id));
  const pool = fresh.length > 0 ? fresh : all;
  return pool.find((entry) => entry.planned_year === year) ?? pool[0] ?? null;
}
