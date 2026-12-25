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

// ---------------------------------------------------------------------------
// The pictures themselves. A picture is 360 × 640 logical pixels and is captured (phone) or drawn (web) at
// 1080 × 1920, the same size as the year story cards.

export const CARD_W = 360;
export const CARD_H = 640;
const CARD_PAD = 22;
/** Where the shelves may stand: below the title block, above the footer. */
const GRID_TOP = 126;
const GRID_BOTTOM = 590;
const PLANK_GAP = 14;

export type CardLayout = {
  cols: number;
  rows: number;
  coverW: number;
  coverH: number;
  /** Horizontal distance between the left edges of two covers in a row. */
  stepX: number;
  /** Where the first row starts (the block of rows is centred between the title and the footer). */
  top: number;
  /** Distance between the tops of two rows (cover, gap, plank). */
  stepY: number;
  left: number;
};

/** Where every cover of a picture holding `per` books stands. The books of a picture are placed row by row. */
export function cardLayout(per: number): CardLayout {
  const { cols, rows } = shelfGrid(per);
  const coverW = cols >= 4 ? 71.5 : 92;
  const coverH = Math.round(coverW * 1.5);
  const inner = CARD_W - CARD_PAD * 2;
  const gap = cols >= 4 ? 10 : (inner - cols * coverW) / (cols - 1);
  const stepY = coverH + PLANK_GAP;
  const block = rows * stepY;
  const top = GRID_TOP + Math.max(0, (GRID_BOTTOM - GRID_TOP - block) / 2);
  const rowWidth = cols * coverW + (cols - 1) * gap;
  return { cols, rows, coverW, coverH, stepX: coverW + gap, top, stepY, left: (CARD_W - rowWidth) / 2 };
}

export type SharePalette = {
  background: string;
  text: string;
  kicker: string;
  plank: string;
  /** Two soft circles behind everything: colour and opacity. */
  circleA: { color: string; opacity: number };
  circleB: { color: string; opacity: number };
};

export const SHARE_PALETTES: Record<ShareStyle, SharePalette> = {
  shelf: { background: '#17493B', text: '#FFFFFF', kicker: '#E2C37C', plank: '#C9A36A', circleA: { color: '#5FB892', opacity: 0.45 }, circleB: { color: '#E2C37C', opacity: 0.22 } },
  sunset: { background: '#EE4B5A', text: '#FFFFFF', kicker: '#FFE08A', plank: '#C9A36A', circleA: { color: '#F4793F', opacity: 0.8 }, circleB: { color: '#6D4BD8', opacity: 0.5 } },
  paper: { background: '#F3E9D2', text: '#2B2415', kicker: '#9B6A12', plank: '#B58B4E', circleA: { color: '#E2C37C', opacity: 0.8 }, circleB: { color: '#5FB892', opacity: 0.35 } },
};

export type BooksCardBook = { id: string; title: string; authors: string[]; coverUrl: string | null };

/** Everything one picture says: the same data feeds the phone view and the web canvas. */
export type BooksCardData = {
  style: ShareStyle;
  per: number;
  kicker: string;
  title: string;
  subtitle: string;
  /** "2 / 3" */
  page: string;
  url: string;
  books: BooksCardBook[];
};
