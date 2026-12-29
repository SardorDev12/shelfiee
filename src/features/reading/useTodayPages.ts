import { useReadingPagesLog } from '@/lib/queries/readingActivity';

import { dayKey } from './readingMinutesCalc';

/** Pages the reader has moved forward today, across all their books (0039_reading_pages_log.sql). */
export function useTodayPages(): number {
  const { data } = useReadingPagesLog();
  const today = dayKey(new Date());
  return data?.find((entry) => entry.date.slice(0, 10) === today)?.pages ?? 0;
}
