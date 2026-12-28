import type { LibraryEntry } from '@/types/database';

/** The to-read books, newest addition first. */
export function toReadBooks(library: LibraryEntry[]): LibraryEntry[] {
  return library.filter((entry) => entry.reading_status === 'want_to_read').sort((a, b) => b.date_added.localeCompare(a.date_added));
}

/**
 * The books not to suggest again now, out of those suggested before: only ones
 * still on the to-read list. Once every one has been suggested a new round
 * starts, leaving out just the last so it does not come straight back.
 */
export function stillShown(shown: string[], toRead: string[]): string[] {
  const waiting = new Set(toRead);
  const kept = shown.filter((id) => waiting.has(id));
  if (toRead.length > 0 && toRead.every((id) => kept.includes(id))) return toRead.length > 1 ? kept.slice(-1) : [];
  return kept.slice(-100);
}

/** Why the app itself chose a book: always something that is true of the reader's own data. */
export type PickReason =
  | { kind: 'planned'; year: number }
  | { kind: 'author'; author: string; rating: number }
  | { kind: 'oldest' };

export type SmartPick = { entry: LibraryEntry; reason: PickReason };

/** Only stars a reader clearly liked; the default rating (1) says nothing. */
const LIKED = 4;

const key = (author: string) => author.trim().toLocaleLowerCase();

/**
 * The pick shown when the AI cannot be used, from books not shown yet: one
 * planned for this year, else one by an author the reader rated highly, else
 * the one that has waited longest.
 */
export function smartPick(library: LibraryEntry[], exclude: string[], year: number): SmartPick | null {
  const all = toReadBooks(library).reverse();
  const fresh = all.filter((entry) => !exclude.includes(entry.id));
  const pool = fresh.length > 0 ? fresh : all;
  if (pool.length === 0) return null;

  const planned = pool.find((entry) => entry.planned_year === year);
  if (planned) return { entry: planned, reason: { kind: 'planned', year } };

  const liked = new Map<string, number>();
  for (const book of library) {
    if (book.reading_status !== 'finished' || (book.rating ?? 0) < LIKED) continue;
    for (const author of book.authors) liked.set(key(author), Math.max(liked.get(key(author)) ?? 0, book.rating!));
  }
  let best: SmartPick | null = null;
  let bestRating = 0;
  for (const entry of pool) {
    for (const author of entry.authors) {
      const rating = liked.get(key(author)) ?? 0;
      if (rating > bestRating) {
        best = { entry, reason: { kind: 'author', author, rating } };
        bestRating = rating;
      }
    }
  }
  return best ?? { entry: pool[0]!, reason: { kind: 'oldest' } };
}
