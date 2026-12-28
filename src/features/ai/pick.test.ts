import { describe, expect, it } from 'vitest';

import type { LibraryEntry } from '@/types/database';
import { smartPick, stillShown, toReadBooks } from './pick';

const book = (id: string, date_added: string, extra: Partial<LibraryEntry> = {}) =>
  ({ id, date_added, reading_status: 'want_to_read', authors: [], rating: null, ...extra }) as LibraryEntry;

const wishes = [book('new', '2026-05-01', { authors: ['Jek London'] }), book('old', '2026-01-01'), book('planned', '2026-03-01', { planned_year: 2026 })];
const read = (id: string, rating: number) => book(id, '2025-01-01', { reading_status: 'finished', authors: ['jek london '], rating });

describe('smartPick', () => {
  it('lists only to-read books', () => {
    expect(toReadBooks([...wishes, read('r', 5)]).map((b) => b.id)).toEqual(['new', 'planned', 'old']);
  });
  it('puts a book planned for this year first', () => {
    expect(smartPick([...wishes, read('r', 5)], [], 2026)).toMatchObject({ entry: { id: 'planned' }, reason: { kind: 'planned', year: 2026 } });
  });
  it('then an author rated 4 or 5, ignoring lower ratings', () => {
    expect(smartPick([...wishes, read('r', 5)], ['planned'], 2026)).toMatchObject({ entry: { id: 'new' }, reason: { kind: 'author', author: 'Jek London', rating: 5 } });
    expect(smartPick([...wishes, read('r', 3)], ['planned'], 2026)).toMatchObject({ entry: { id: 'old' }, reason: { kind: 'oldest' } });
  });
  it('starts over when everything was shown', () => {
    expect(smartPick(wishes, ['new', 'old', 'planned'], 2027)?.entry.id).toBe('old');
  });
  it('is null with nothing to read', () => {
    expect(smartPick([], [], 2026)).toBeNull();
  });
});

describe('stillShown', () => {
  it('drops books that left the to-read list', () => {
    expect(stillShown(['a', 'gone'], ['a', 'b'])).toEqual(['a']);
  });
  it('starts a new round without repeating the last one', () => {
    expect(stillShown(['b', 'a'], ['a', 'b'])).toEqual(['a']);
    expect(stillShown(['a'], ['a'])).toEqual([]);
  });
});
