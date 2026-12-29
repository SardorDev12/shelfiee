/**
 * The columns to upsert for a reading-progress change. Postgres checks the row
 * it would insert before it notices one already exists, and that row's status
 * defaults to "want to read", which may not carry a rating, review or finish
 * date. So a change that sets one of those has to say the book is finished.
 */
export function progressRow<T extends { reading_status?: string; rating?: number | null; review?: string | null; date_finished?: string | null }>(patch: T) {
  const needsFinished = patch.rating != null || patch.review != null || patch.date_finished != null;
  return needsFinished && !patch.reading_status ? { ...patch, reading_status: 'finished' as const } : patch;
}
