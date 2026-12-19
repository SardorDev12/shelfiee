import { describe, expect, it } from 'vitest';

import { elapsedSeconds, goalRemainingSeconds, goalSeconds, MAX_SESSION_SECONDS, overtimeSeconds, remainingSeconds, type ReadingSession } from './readingTimer';

const base: ReadingSession = { entryId: 'b', durationSec: 1800, startedAt: 1_000_000, pausedAt: null, pausedMs: 0 };

describe('session clock', () => {
  it('counts wall-clock time', () => {
    expect(elapsedSeconds(base, 1_000_000 + 65_000)).toBe(65);
    expect(remainingSeconds(base, 1_000_000 + 65_000)).toBe(1735);
  });

  it('stops counting while paused', () => {
    const paused = { ...base, pausedAt: 1_000_000 + 60_000 };
    expect(elapsedSeconds(paused, 1_000_000 + 600_000)).toBe(60);
  });

  it('leaves out time spent paused earlier', () => {
    const resumed = { ...base, pausedMs: 120_000 };
    expect(elapsedSeconds(resumed, 1_000_000 + 300_000)).toBe(180);
  });

  it('never goes past the session length', () => {
    expect(elapsedSeconds(base, 1_000_000 + 9_999_000)).toBe(1800);
    expect(remainingSeconds(base, 1_000_000 + 9_999_000)).toBe(0);
  });
});

describe('reading past the goal', () => {
  const open: ReadingSession = { ...base, durationSec: MAX_SESSION_SECONDS };

  it('counts down to the 30-minute goal, then counts the extra time', () => {
    expect(goalSeconds(open)).toBe(1800);
    expect(goalRemainingSeconds(open, 1_000_000 + 600_000)).toBe(1200);
    expect(overtimeSeconds(open, 1_000_000 + 600_000)).toBe(0);
    expect(goalRemainingSeconds(open, 1_000_000 + 2_820_000)).toBe(0);
    expect(overtimeSeconds(open, 1_000_000 + 2_820_000)).toBe(1020);
  });

  it('is not finished at the goal, only at the cap', () => {
    expect(remainingSeconds(open, 1_000_000 + 2_820_000)).toBeGreaterThan(0);
    expect(remainingSeconds(open, 1_000_000 + (MAX_SESSION_SECONDS + 5) * 1000)).toBe(0);
    expect(elapsedSeconds(open, 1_000_000 + 99_999_000)).toBe(MAX_SESSION_SECONDS);
  });

  it('keeps the old behaviour for a fixed 30-minute session', () => {
    expect(goalSeconds(base)).toBe(1800);
    expect(remainingSeconds(base, 1_000_000 + 1_900_000)).toBe(0);
  });

  it('a finished session has no extra time left to count', () => {
    const finished: ReadingSession = { ...open, durationSec: 2820 };
    expect(goalSeconds(finished)).toBe(1800);
    expect(remainingSeconds(finished, 1_000_000 + 2_900_000)).toBe(0);
  });
});
