/**
 * Merging the yearly goals kept on a device with those in the database (0053_year_goals.sql).
 * Per year the newer change wins, so editing a goal on one device reaches the others and an old
 * device cannot overwrite a newer goal. Pure: no storage, no network.
 */
export type GoalState = { goals: Record<string, number>; times: Record<string, number> };
export type RemoteGoal = { year: number; books: number; updated_at: string };

export function mergeGoals(local: GoalState, remote: RemoteGoal[]): { state: GoalState; toPush: { year: number; books: number; updated_at: string }[] } {
  const goals = { ...local.goals };
  const times = { ...local.times };
  const remoteYears = new Set<string>();

  for (const row of remote) {
    const key = String(row.year);
    remoteYears.add(key);
    const remoteTime = Date.parse(row.updated_at);
    if (!Number.isFinite(remoteTime)) continue;
    // A goal this device has no record of, or an older one, is replaced by the database's.
    if (goals[key] == null || (times[key] ?? 0) < remoteTime) {
      goals[key] = row.books;
      times[key] = remoteTime;
    }
  }

  // Everything the database lacks or has an older version of goes up.
  const toPush: { year: number; books: number; updated_at: string }[] = [];
  for (const key of Object.keys(goals)) {
    const remoteRow = remote.find((row) => String(row.year) === key);
    const remoteTime = remoteRow ? Date.parse(remoteRow.updated_at) : 0;
    const localTime = times[key] ?? 1; // a goal from before times were kept is sent once
    if (!remoteYears.has(key) || localTime > remoteTime) {
      toPush.push({ year: Number(key), books: goals[key], updated_at: new Date(localTime).toISOString() });
    }
  }
  return { state: { goals, times }, toPush };
}
