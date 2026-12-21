import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
    removeItem: async (key: string) => void store.delete(key),
  },
}));

import { bindSeenUser, getSeenYears, markYearSeen, mergeSeenYears, setSeenObserver } from './seen';

describe('year story seen', () => {
  beforeEach(async () => {
    await bindSeenUser(null);
    store.clear();
    setSeenObserver(null);
  });

  it('moves the old per-device list to the first person who signs in, once', async () => {
    store.set('yearReview.seen', JSON.stringify([2025]));
    await bindSeenUser('a');
    expect(getSeenYears()).toEqual([2025]);
    expect(store.has('yearReview.seen')).toBe(false);
    await bindSeenUser('b');
    expect(getSeenYears()).toEqual([]);
  });

  it('keeps each person’s years apart', async () => {
    await bindSeenUser('a');
    markYearSeen(2026);
    await bindSeenUser('b');
    expect(getSeenYears()).toEqual([]);
    await bindSeenUser('a');
    expect(getSeenYears()).toEqual([2026]);
  });

  it('adds years from the database and reports only new local ones', async () => {
    const reported: number[] = [];
    setSeenObserver((year) => reported.push(year));
    await bindSeenUser('a');
    mergeSeenYears([2024, 2025]);
    expect(getSeenYears()).toEqual([2024, 2025]);
    markYearSeen(2025); // already known: not reported again
    markYearSeen(2026);
    expect(reported).toEqual([2026]);
    expect(getSeenYears()).toEqual([2024, 2025, 2026]);
  });
});
