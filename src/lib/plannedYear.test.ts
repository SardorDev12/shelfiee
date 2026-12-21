import { describe, expect, it } from 'vitest';

import { addDays, clampToToday, monthCells, quickChoice } from './finishDate';
import { matchesPlannedYear, parsePlannedYear, planYearChoices, plannedForYear, plannedYearsOf } from './plannedYear';

describe('planYearChoices', () => {
  const now = new Date(2026, 11, 20);
  it('offers this year and the next two', () => expect(planYearChoices(null, now)).toEqual([2026, 2027, 2028]));
  it('keeps a book’s own older year', () => expect(planYearChoices(2025, now)).toEqual([2025, 2026, 2027, 2028]));
  it('does not repeat a year', () => expect(planYearChoices(2027, now)).toEqual([2026, 2027, 2028]));
});

describe('planned year filter', () => {
  const books = [{ planned_year: 2027 }, { planned_year: 2027 }, { planned_year: 2026 }, { planned_year: null }, {}];
  it('filters by year, none and all', () => {
    expect(books.filter((b) => matchesPlannedYear(b, 2027))).toHaveLength(2);
    expect(books.filter((b) => matchesPlannedYear(b, 'none'))).toHaveLength(2);
    expect(books.filter((b) => matchesPlannedYear(b, 'all'))).toHaveLength(5);
  });
  it('lists the years in use', () => expect(plannedYearsOf(books)).toEqual({ years: [2026, 2027], hasNone: true }));
});

describe('finish date helpers', () => {
  it('moves across month and year ends', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });
  it('never allows a future day', () => {
    expect(clampToToday('2026-12-25', '2026-12-20')).toBe('2026-12-20');
    expect(clampToToday('2026-12-01', '2026-12-20')).toBe('2026-12-01');
  });
  it('lays a month out in full Monday-first weeks', () => {
    const cells = monthCells(2026, 11); // December 2026 starts on a Tuesday
    expect(cells.length % 7).toBe(0);
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBe('2026-12-01');
    expect(cells.filter(Boolean)).toHaveLength(31);
  });
  it('names the quick choices', () => {
    expect(quickChoice('2026-12-20', '2026-12-20')).toBe('today');
    expect(quickChoice('2026-12-19', '2026-12-20')).toBe('yesterday');
    expect(quickChoice('2026-11-02', '2026-12-20')).toBe('other');
  });
});

describe('plannedForYear', () => {
  const books = [
    { planned_year: 2026, reading_status: 'want_to_read', date_added: '2026-03-02' },
    { planned_year: 2026, reading_status: 'reading', date_added: '2026-01-10' },
    { planned_year: 2026, reading_status: 'finished', date_added: '2026-01-01' },
    { planned_year: 2027, reading_status: 'want_to_read', date_added: '2026-01-01' },
    { reading_status: 'want_to_read', date_added: '2026-01-01' },
  ];
  it('keeps unfinished books of that year, oldest added first', () => {
    const list = plannedForYear(books, 2026);
    expect(list.map((b) => b.date_added)).toEqual(['2026-01-10', '2026-03-02']);
  });
});

describe('parsePlannedYear', () => {
  it('accepts a four-digit year in range', () => {
    expect(parsePlannedYear('2027')).toBe(2027);
    expect(parsePlannedYear(' 2031 ')).toBe(2031);
  });
  it('treats anything else as someday', () => {
    for (const bad of ['', '27', '202', '20277', 'abcd', '1999', '2101']) expect(parsePlannedYear(bad)).toBeNull();
  });
});
