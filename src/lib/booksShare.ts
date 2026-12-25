/**
 * Pure helpers for the finished-books pages and the "share as images" feature:
 * which books go into a set of pictures, how they are split over the pictures,
 * and how finished books are grouped by month. No React Native imports, so
 * these can be tested on their own.
 */

export type ShareScope = 'year' | 'all' | 'month';
export type ShareStyle = 'shelf' | 'sunset' | 'paper';

export const SHARE_PER_IMAGE = [6, 9, 12] as const;
export type SharePerImage = (typeof SHARE_PER_IMAGE)[number];

type Shelved = {
  id: string;
  title: string;
  authors: string[];
  cover_url: string | null;
  page_count: number | null;
  date_finished: string | null;
  reading_status: string;
};

/** "2026-12-04" → "2026-12"; anything else → null. */
export function monthKey(date: string | null | undefined): string | null {
  const match = /^(\d{4})-(\d{2})/.exec(date ?? '');
  return match ? `${match[1]}-${match[2]}` : null;
}

/** Finished books, newest first (books without a date last). */
export function finishedNewestFirst<T extends Shelved>(entries: T[]): T[] {
  return entries.filter((entry) => entry.reading_status === 'finished').sort((a, b) => (b.date_finished ?? '').localeCompare(a.date_finished ?? ''));
}

/** Finished books grouped by the month they were finished in, newest month first; undated books come last. */
export function groupByMonth<T extends Shelved>(entries: T[]): { key: string | null; books: T[] }[] {
  const groups = new Map<string | null, T[]>();
  for (const entry of finishedNewestFirst(entries)) {
    const key = monthKey(entry.date_finished);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups.entries()].map(([key, books]) => ({ key, books }));
}

/** The months (newest first) that have at least one finished book. */
export function monthsWithBooks(entries: Shelved[]): string[] {
  return groupByMonth(entries)
    .map((group) => group.key)
    .filter((key): key is string => key != null);
}

/** The books a set of pictures is made of, in the order they were finished (oldest first). */
export function booksForScope<T extends Shelved>(entries: T[], scope: ShareScope, options: { year: number; month?: string | null }): T[] {
  const finished = finishedNewestFirst(entries).reverse();
  if (scope === 'all') return finished;
  if (scope === 'year') return finished.filter((entry) => entry.date_finished?.startsWith(`${options.year}-`));
  return finished.filter((entry) => options.month != null && monthKey(entry.date_finished) === options.month);
}

/** Splits the books into pictures of `size` each (the last one may have fewer). */
export function chunkBooks<T>(books: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < books.length; i += size) pages.push(books.slice(i, i + size));
  return pages;
}

/** Columns and rows of the shelf for a picture holding `per` books. */
export function shelfGrid(per: number): { cols: number; rows: number } {
  const cols = per >= 12 ? 4 : 3;
  return { cols, rows: Math.ceil(per / cols) };
}

export function totalPages(books: { page_count: number | null }[]): number {
  return books.reduce((sum, book) => sum + (book.page_count ?? 0), 0);
}
