import { describe, expect, it } from 'vitest';

import type { LibraryEntry } from '@/types/database';
import { fallbackPick, toReadBooks } from './pick';

const book = (id: string, date_added: string, extra: Partial<LibraryEntry> = {}) =>
  ({ id, date_added, reading_status: 'want_to_read', ...extra }) as LibraryEntry;

const library = [book('new', '2026-05-01'), book('old', '2026-01-01'), book('planned', '2026-03-01', { planned_year: 2026 }), book('done', '2025-01-01', { reading_status: 'finished' })];

describe('fallbackPick', () => {
  it('lists only to-read books', () => {
    expect(toReadBooks(library).map((b) => b.id)).toEqual(['new', 'planned', 'old']);
  });
  it('prefers a book planned for this year, then the oldest wish', () => {
    expect(fallbackPick(library, [], 2026)?.id).toBe('planned');
    expect(fallbackPick(library, ['planned'], 2026)?.id).toBe('old');
  });
  it('starts over when everything was shown', () => {
    expect(fallbackPick(library, ['new', 'old', 'planned'], 2027)?.id).toBe('old');
  });
  it('is null with nothing to read', () => {
    expect(fallbackPick([], [], 2026)).toBeNull();
  });
});
