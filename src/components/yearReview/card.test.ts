import { describe, expect, it } from 'vitest';

import { buildSlideShare, shareLink } from './card';
import type { YearReview } from '@/lib/yearInReview';

const tr = ((key: string, params?: Record<string, unknown>) => (params ? `${key}:${Object.values(params).join(',')}` : key)) as never;
const review = {
  year: 2026,
  booksFinished: 24,
  pagesRead: 7000,
  activeDays: 90,
  longestStreak: 31,
  persona: 'steady',
  bestMonth: { month: 2, books: 4, pages: 900 },
  categories: [],
  topAuthor: null,
  longest: null,
  fastest: null,
  bestRead: null,
  first: null,
  last: null,
} as unknown as YearReview;
const input = { review, name: 'A', tr, locale: 'en' as never, categoryLabel: (id: string) => id };

describe('shareLink', () => {
  it('carries campaign tags and no reader id', () => {
    expect(shareLink(2026)).toBe('https://app.shelfiee.uz/reading/year?year=2026&utm_campaign=year_in_shelfiee_2026&utm_medium=shared_link');
  });
});

describe('buildSlideShare', () => {
  it('shows one big tile for a slide with a single number and ends with the invite link', () => {
    const { card, message } = buildSlideShare({ ...input, slideKey: 'books' });
    expect(card.tiles).toEqual([{ value: '24', label: 'yir.summary.books' }]);
    expect(card.chips).toEqual([]);
    expect(message.split('\n').at(-1)).toBe(shareLink(2026));
  });

  it('falls back to the full summary card when the slide has nothing single to show', () => {
    const { card, message } = buildSlideShare({ ...input, slideKey: 'intro' });
    expect(card.tiles.length).toBe(4);
    expect(message).toContain(shareLink(2026));
  });

  it('falls back when the slide’s data is missing (no top author)', () => {
    expect(buildSlideShare({ ...input, slideKey: 'author' }).card.tiles.length).toBe(4);
  });
});
