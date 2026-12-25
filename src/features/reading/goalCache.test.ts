import { describe, expect, it } from 'vitest';

import { GOAL_CACHE_MS, isGoalCacheFresh } from './goalCache';

describe('isGoalCacheFresh', () => {
  const now = 1_000_000_000_000;
  it('is stale when it was never confirmed', () => {
    expect(isGoalCacheFresh(0, now)).toBe(false);
  });
  it('is fresh within the time limit', () => {
    expect(isGoalCacheFresh(now - 1000, now)).toBe(true);
    expect(isGoalCacheFresh(now - GOAL_CACHE_MS + 1, now)).toBe(true);
  });
  it('is stale after the time limit', () => {
    expect(isGoalCacheFresh(now - GOAL_CACHE_MS, now)).toBe(false);
  });
  it('is stale when the stored time is in the future (clock changed)', () => {
    expect(isGoalCacheFresh(now + 5000, now)).toBe(false);
  });
});
