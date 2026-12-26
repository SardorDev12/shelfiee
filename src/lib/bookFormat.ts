/**
 * Books that are not paper books of the reader's own: e-books, audiobooks, borrowed and online reads.
 * Pure helpers (no React Native imports) so they can be tested on their own.
 */

export type BookFormat = 'paper' | 'ebook' | 'audio';
export type BookOrigin = 'mine' | 'borrowed' | 'library' | 'online';

export const BOOK_FORMATS: BookFormat[] = ['paper', 'ebook', 'audio'];
export const BOOK_ORIGINS: BookOrigin[] = ['mine', 'borrowed', 'library', 'online'];

type Shaped = { format?: BookFormat | null; origin?: BookOrigin | null; duration_minutes?: number | null; progress_percent?: number | null };

export function isAudio(entry: Pick<Shaped, 'format'>): boolean {
  return entry.format === 'audio';
}

/** Anything but a paper book of the reader's own gets a small mark. */
export function hasFormatMark(entry: Pick<Shaped, 'format' | 'origin'>): boolean {
  return (entry.format ?? 'paper') !== 'paper' || (entry.origin ?? 'mine') !== 'mine';
}

/** Hours and minutes of a number of minutes: 400 → { hours: 6, minutes: 40 }. */
export function hoursAndMinutes(total: number): { hours: number; minutes: number } {
  const whole = Math.max(0, Math.round(total));
  return { hours: Math.floor(whole / 60), minutes: whole % 60 };
}

/** Hours and minutes typed in two boxes → minutes (anything that is not a number counts as 0). */
export function toMinutes(hours: string, minutes: string): number {
  const h = Math.max(0, Math.floor(Number(hours) || 0));
  const m = Math.max(0, Math.floor(Number(minutes) || 0));
  return h * 60 + m;
}

/** The minutes listened to, from the saved percent and the length of the audiobook; null when the length is unknown. */
export function listenedMinutes(entry: Shaped): number | null {
  const total = entry.duration_minutes;
  if (!total || total <= 0) return null;
  const percent = Math.min(100, Math.max(0, entry.progress_percent ?? 0));
  return Math.round((total * percent) / 100);
}

/** The percent for a number of minutes listened out of the length (0 to 100); null when the length is unknown. */
export function percentFromListened(listened: number, durationMinutes: number | null | undefined): number | null {
  if (!durationMinutes || durationMinutes <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((listened / durationMinutes) * 100)));
}
