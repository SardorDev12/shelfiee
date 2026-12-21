import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * Which years' "year in review" stories the reader has watched to the end. The Reading tab shows
 * the story's card until then; afterwards it stays only on the stats page.
 *
 * Kept per person: a copy on this device (so it works offline) that YearSeenSync keeps in step with
 * the database, so watching it on one device counts on every other one too. A year once seen is never
 * un-seen, which is why merging two sets is simply their union.
 */
const LEGACY_KEY = 'yearReview.seen'; // before it was per person: one list for the whole device
const keyFor = (userId: string) => `yearReview.seen.${userId}`;

let userId: string | null = null;
let seen: number[] = [];
let observer: ((year: number) => void) | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function parse(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((n): n is number => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

function persist() {
  if (userId) AsyncStorage.setItem(keyFor(userId), JSON.stringify(seen)).catch(() => {});
}

/** Switches to this person's set (or none when signed out). The old per-device list moves to whoever signs in first. */
export async function bindSeenUser(id: string | null): Promise<void> {
  if (id === userId) return;
  userId = id;
  seen = [];
  emit();
  if (!id) return;
  try {
    const [own, legacy] = await Promise.all([AsyncStorage.getItem(keyFor(id)), AsyncStorage.getItem(LEGACY_KEY)]);
    if (userId !== id) return; // signed out or switched while reading
    seen = [...new Set([...parse(own), ...parse(legacy), ...seen])];
    persist();
    if (legacy) AsyncStorage.removeItem(LEGACY_KEY).catch(() => {});
    emit();
  } catch {
    // Not readable: the set starts empty and fills from the database.
  }
}

export function getSeenYears(): number[] {
  return seen;
}

/** Adds years learned from elsewhere (the database); not reported back. */
export function mergeSeenYears(years: number[]) {
  const next = [...new Set([...seen, ...years.filter((n) => Number.isInteger(n))])];
  if (next.length === seen.length) return;
  seen = next;
  persist();
  emit();
}

/** Called with each year the reader marks as seen on this device, to send it to the database. */
export function setSeenObserver(next: ((year: number) => void) | null) {
  observer = next;
}

export function markYearSeen(year: number) {
  if (seen.includes(year)) return;
  seen = [...seen, year];
  persist();
  emit();
  try {
    observer?.(year);
  } catch {
    // Syncing never gets in the way of the story.
  }
}

export function useYearSeen(year: number | null): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (year != null ? seen.includes(year) : false),
    () => false
  );
}
