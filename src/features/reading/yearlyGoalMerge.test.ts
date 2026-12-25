import { describe, expect, it } from 'vitest';

import { mergeGoals } from './yearlyGoalMerge';

const at = (iso: string) => Date.parse(iso);

describe('mergeGoals', () => {
  it('takes a goal the device does not have', () => {
    const { state, toPush } = mergeGoals({ goals: {}, times: {} }, [{ year: 2026, books: 24, updated_at: '2026-01-02T00:00:00Z' }]);
    expect(state.goals).toEqual({ '2026': 24 });
    expect(toPush).toEqual([]);
  });

  it('sends up a goal the database does not have', () => {
    const { state, toPush } = mergeGoals({ goals: { '2026': 30 }, times: { '2026': at('2026-02-01T00:00:00Z') } }, []);
    expect(state.goals['2026']).toBe(30);
    expect(toPush).toEqual([{ year: 2026, books: 30, updated_at: '2026-02-01T00:00:00.000Z' }]);
  });

  it('keeps the newer change when both have the year', () => {
    const local = { goals: { '2026': 40 }, times: { '2026': at('2026-03-01T00:00:00Z') } };
    const older = mergeGoals(local, [{ year: 2026, books: 24, updated_at: '2026-02-01T00:00:00Z' }]);
    expect(older.state.goals['2026']).toBe(40);
    expect(older.toPush).toHaveLength(1);

    const newer = mergeGoals(local, [{ year: 2026, books: 12, updated_at: '2026-04-01T00:00:00Z' }]);
    expect(newer.state.goals['2026']).toBe(12);
    expect(newer.toPush).toEqual([]);
  });

  it('sends a goal from before times were kept once, and then takes the database copy as equal', () => {
    const first = mergeGoals({ goals: { '2026': 24 }, times: {} }, []);
    expect(first.toPush).toHaveLength(1);
    const again = mergeGoals({ goals: { '2026': 24 }, times: {} }, [{ year: 2026, books: 24, updated_at: '2026-05-01T00:00:00Z' }]);
    expect(again.state.times['2026']).toBe(at('2026-05-01T00:00:00Z'));
    expect(again.toPush).toEqual([]);
  });

  it('ignores a row with an unreadable time', () => {
    const { state } = mergeGoals({ goals: {}, times: {} }, [{ year: 2026, books: 10, updated_at: 'never' }]);
    expect(state.goals).toEqual({});
  });
});
