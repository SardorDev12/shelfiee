import { describe, expect, it } from 'vitest';

import { booksForScope, chunkBooks, finishedNewestFirst, groupByMonth, monthKey, monthsWithBooks, shelfGrid, totalPages } from './booksShare';

const book = (id: string, date: string | null, status = 'finished', pages: number | null = 100) => ({
  id,
  title: id,
  authors: [],
  cover_url: null,
  page_count: pages,
  date_finished: date,
  reading_status: status,
});

const library = [
  book('a', '2025-12-30'),
  book('b', '2026-01-05'),
  book('c', '2026-01-20'),
  book('d', '2026-03-02'),
  book('e', null),
  book('f', '2026-02-01', 'reading'),
];

describe('monthKey', () => {
  it('cuts the year and month from a date', () => {
    expect(monthKey('2026-03-02')).toBe('2026-03');
    expect(monthKey('2026-03-02T10:00:00Z')).toBe('2026-03');
  });
  it('is null for nothing or nonsense', () => {
    expect(monthKey(null)).toBeNull();
    expect(monthKey('soon')).toBeNull();
  });
});

describe('finishedNewestFirst', () => {
  it('keeps only finished books, newest first, undated last', () => {
    expect(finishedNewestFirst(library).map((b) => b.id)).toEqual(['d', 'c', 'b', 'a', 'e']);
  });
});

describe('groupByMonth', () => {
  it('groups by month, newest month first, undated last', () => {
    expect(groupByMonth(library).map((g) => [g.key, g.books.map((b) => b.id)])).toEqual([
      ['2026-03', ['d']],
      ['2026-01', ['c', 'b']],
      ['2025-12', ['a']],
      [null, ['e']],
    ]);
  });
});

describe('monthsWithBooks', () => {
  it('lists the months that have books, newest first', () => {
    expect(monthsWithBooks(library)).toEqual(['2026-03', '2026-01', '2025-12']);
  });
});

describe('booksForScope', () => {
  it('year: the books finished that year, oldest first', () => {
    expect(booksForScope(library, 'year', { year: 2026 }).map((b) => b.id)).toEqual(['b', 'c', 'd']);
  });
  it('all: every finished book, oldest first, undated ones last', () => {
    expect(booksForScope(library, 'all', { year: 2026 }).map((b) => b.id)).toEqual(['e', 'a', 'b', 'c', 'd']);
  });
  it('month: one month', () => {
    expect(booksForScope(library, 'month', { year: 2026, month: '2026-01' }).map((b) => b.id)).toEqual(['b', 'c']);
    expect(booksForScope(library, 'month', { year: 2026, month: null })).toEqual([]);
  });
});

describe('chunkBooks', () => {
  it('splits into pictures of the given size', () => {
    expect(chunkBooks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunkBooks([], 9)).toEqual([]);
  });
});

describe('shelfGrid', () => {
  it('uses 3 columns for 6 and 9 and 4 for 12', () => {
    expect(shelfGrid(6)).toEqual({ cols: 3, rows: 2 });
    expect(shelfGrid(9)).toEqual({ cols: 3, rows: 3 });
    expect(shelfGrid(12)).toEqual({ cols: 4, rows: 3 });
  });
});

describe('totalPages', () => {
  it('adds up the pages, ignoring books without a page count', () => {
    expect(totalPages([book('x', null, 'finished', 120), book('y', null, 'finished', null), book('z', null, 'finished', 30)])).toBe(150);
  });
});

import { CARD_H, CARD_W, cardLayout } from './booksShare';

describe('cardLayout', () => {
  it.each([6, 9, 12])('keeps %i books inside the picture', (per) => {
    const layout = cardLayout(per);
    expect(layout.left).toBeGreaterThanOrEqual(0);
    expect(layout.left + layout.cols * layout.stepX).toBeLessThanOrEqual(CARD_W);
    expect(layout.top).toBeGreaterThanOrEqual(126);
    expect(layout.top + layout.rows * layout.stepY).toBeLessThanOrEqual(CARD_H - 40);
  });
  it('gives covers a 2:3 shape', () => {
    const layout = cardLayout(9);
    expect(layout.coverH / layout.coverW).toBeCloseTo(1.5, 1);
  });
});
