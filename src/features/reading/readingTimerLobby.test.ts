import { describe, expect, it } from 'vitest';

import { elapsedSeconds, remainingSeconds, sessionNotStarted, type ReadingSession } from './readingTimer';

const base: ReadingSession = { entryId: 'e', durationSec: 1800, startedAt: 10_000, pausedAt: null, pausedMs: 0, coSessionId: 'c' };

describe('sessionNotStarted', () => {
  it('is true while waiting in the lobby, even after the deadline', () => {
    expect(sessionNotStarted({ ...base, lobby: true }, 5_000)).toBe(true);
    expect(sessionNotStarted({ ...base, lobby: true }, 99_000)).toBe(true);
  });
  it('is true in the seconds before a shared start, false once it began', () => {
    expect(sessionNotStarted(base, 9_000)).toBe(true);
    expect(sessionNotStarted(base, 10_000)).toBe(false);
    expect(sessionNotStarted({ ...base, startedAt: 1 }, 50_000)).toBe(false);
  });
  it('counts nothing as read before the start', () => {
    expect(elapsedSeconds(base, 9_000)).toBe(0);
    expect(remainingSeconds(base, 9_000)).toBe(1800);
  });
});
