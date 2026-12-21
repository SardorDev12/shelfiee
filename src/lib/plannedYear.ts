/** "I plan to read this in 2027": the year chips on a want-to-read book and in the library filter. */

/** The years offered on a book: this year and the next two, plus the book's own year if it is older. */
export function planYearChoices(current: number | null | undefined, now: Date = new Date()): number[] {
  const year = now.getFullYear();
  const years = [year, year + 1, year + 2];
  if (current && !years.includes(current)) years.push(current);
  return years.sort((a, b) => a - b);
}

/** Library filter: every year, one year, or the books with no year ("someday"). */
export type PlannedYearFilter = 'all' | 'none' | number;

export function matchesPlannedYear(entry: { planned_year?: number | null }, selected: PlannedYearFilter): boolean {
  if (selected === 'all') return true;
  const year = entry.planned_year ?? null;
  return selected === 'none' ? year === null : year === selected;
}

/** The years that actually appear on these books (ascending), and whether any has none. */
export function plannedYearsOf(entries: { planned_year?: number | null }[]): { years: number[]; hasNone: boolean } {
  const years = new Set<number>();
  let hasNone = false;
  for (const entry of entries) {
    if (entry.planned_year) years.add(entry.planned_year);
    else hasNone = true;
  }
  return { years: [...years].sort((a, b) => a - b), hasNone };
}

/**
 * Books planned for a year that are not finished yet (still wanted or being read), in the order they were
 * added. They fill the free slots of that year's goal as dimmed covers.
 */
export function plannedForYear<T extends { planned_year?: number | null; reading_status: string; date_added: string }>(entries: T[], year: number): T[] {
  return entries
    .filter((entry) => entry.planned_year === year && entry.reading_status !== 'finished')
    .sort((a, b) => a.date_added.localeCompare(b.date_added));
}

/** The year typed in a text box (four digits, 2000 to 2100), or null for "someday" when it is empty or not a year. */
export function parsePlannedYear(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  const year = Number(trimmed);
  return year >= 2000 && year <= 2100 ? year : null;
}
