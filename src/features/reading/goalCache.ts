/**
 * How long this device trusts its own copy of the daily goal before asking the database again.
 * The goal is read from the device (and memory) every time; the database is asked only when there is
 * no copy here or the copy was last confirmed more than this long ago.
 */
export const GOAL_CACHE_MS = 24 * 60 * 60 * 1000;

/** True while a copy confirmed at `checkedAt` (ms since epoch, 0 = never) is still good. */
export function isGoalCacheFresh(checkedAt: number, now: number, ttl: number = GOAL_CACHE_MS): boolean {
  return checkedAt > 0 && checkedAt <= now && now - checkedAt < ttl;
}
