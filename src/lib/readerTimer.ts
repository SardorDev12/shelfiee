/** A timer with no goal runs to the 3-hour cap; it is shown as time read, not time left. */
export function readerTimerLabel(untilIso: string, startedMs: number | undefined, now: number, openSeconds: number = 3 * 60 * 60): { seconds: number; elapsed: boolean } {
  const left = Math.round((Date.parse(untilIso) - now) / 1000);
  if (startedMs !== undefined && Date.parse(untilIso) - startedMs >= (openSeconds - 5) * 1000) {
    return { seconds: Math.max(0, Math.round((now - startedMs) / 1000)), elapsed: true };
  }
  return { seconds: Math.max(0, left), elapsed: false };
}
