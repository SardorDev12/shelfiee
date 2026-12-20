import type { AdminAction } from './adminApi';

export const ACTION_LABELS: Record<string, string> = {
  promote_admin: 'Promoted to admin',
  demote_admin: 'Removed admin access',
  ban_user: 'Banned',
  unban_user: 'Unbanned',
  delete_user: 'Deleted account',
  create_admin: 'Created admin account',
  unlist_listing: 'Unlisted',
  update_book: 'Edited catalog entry',
  delete_book: 'Deleted catalog entry',
  resolve_report: 'Resolved report',
};

/** The dot colour on the timeline: red for removals, amber for access changes, green for resolutions. */
export function actionTone(action: string): 'd' | 'w' | 'o' | undefined {
  if (['ban_user', 'delete_user', 'delete_book'].includes(action)) return 'd';
  if (['unlist_listing', 'promote_admin', 'demote_admin', 'create_admin'].includes(action)) return 'w';
  if (['resolve_report', 'unban_user'].includes(action)) return 'o';
  return undefined;
}

export function describeAction(row: AdminAction): string {
  return ACTION_LABELS[row.action] ?? row.action;
}
