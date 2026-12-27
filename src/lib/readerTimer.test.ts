import { describe, expect, it } from 'vitest';

import { readerTimerLabel } from './readerTimer';

const start = 1_000_000;
describe('readerTimerLabel', () => {
  it('counts up for a timer with no goal', () => {
    const until = new Date(start + 3 * 3600 * 1000).toISOString();
    expect(readerTimerLabel(until, start, start + 923_000)).toEqual({ seconds: 923, elapsed: true });
  });
  it('counts down for a timer with a goal', () => {
    const until = new Date(start + 25 * 60 * 1000).toISOString();
    expect(readerTimerLabel(until, start, start + 60_000)).toEqual({ seconds: 24 * 60, elapsed: false });
  });
  it('counts down when the start is unknown', () => {
    const until = new Date(start + 3 * 3600 * 1000).toISOString();
    expect(readerTimerLabel(until, undefined, start).elapsed).toBe(false);
  });
});
