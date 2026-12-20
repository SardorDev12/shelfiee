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
