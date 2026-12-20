/** Dates for the "When did you finish?" sheet. All values are local calendar days as YYYY-MM-DD. */

export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function addDays(key: string, days: number): string {
  const date = parseKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** A finish date is never in the future. */
export function clampToToday(key: string, today: string): string {
  return key > today ? today : key;
}

/**
 * The weeks of a month, Monday first: each cell is a day key or null for the blanks around it.
 * Always full weeks, so the grid keeps its shape.
 */
export function monthCells(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(dateKey(new Date(year, month, day)));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** Which quick choice a date is: today, yesterday, or a date picked from the calendar. */
export function quickChoice(key: string, today: string): 'today' | 'yesterday' | 'other' {
  if (key === today) return 'today';
  if (key === addDays(today, -1)) return 'yesterday';
  return 'other';
}
