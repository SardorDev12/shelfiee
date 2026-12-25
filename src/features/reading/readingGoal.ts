import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { isGoalCacheFresh } from './goalCache';
import { clampGoal, DAILY_GOAL_MINUTES } from './readingMinutesCalc';

/** The reader's own daily reading goal in minutes, kept on this device. */
const STORAGE_KEY = 'reading.goal';
/** When the database last confirmed this device's copy (ms since epoch). */
const CHECKED_KEY = 'reading.goal.checkedAt';

let goal = DAILY_GOAL_MINUTES;
let touched = false;
// Whether it is known yet if a goal was chosen: this device's copy has been read, and either it holds one
// or the database has been asked (or the answer is taking too long, e.g. offline).
let localLoaded = false;
let remoteChecked = false;
let checkedAt = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

AsyncStorage.getItem(CHECKED_KEY)
  .then((raw) => {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) checkedAt = Math.max(checkedAt, parsed);
  })
  .catch(() => {})
  .then(() => AsyncStorage.getItem(STORAGE_KEY))
  .then((raw) => {
    if (touched || !raw) return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      touched = true;
      goal = clampGoal(parsed);
      emit();
    }
  })
  .catch(() => {})
  .finally(() => {
    localLoaded = true;
    emit();
    // Without an answer from the database soon (offline, or signed out) the card stops waiting.
    setTimeout(() => markRemoteChecked(), 2500);
  });

/** The database was asked about the goal (whatever the answer), so the card can decide what to show. */
export function markRemoteChecked() {
  if (remoteChecked) return;
  remoteChecked = true;
  emit();
}

let observer: ((minutes: number) => void) | null = null;

/** Told when this device's person changes the goal, so the sync can send it on. */
export function setGoalObserver(next: ((minutes: number) => void) | null) {
  observer = next;
}

/** Marks the goal as chosen when the database already has one (even if it equals the default). */
export function markGoalChosen() {
  if (touched) return;
  touched = true;
  emit();
}

export function getDailyGoal(): number {
  return goal;
}

/** Whether the goal was ever chosen on this device (an untouched default is not worth sending). */
export function hasChosenGoal(): boolean {
  return touched;
}

/** Takes the goal from another device without reporting it back. */
export function applyRemoteGoal(minutes: number) {
  touched = true;
  goal = clampGoal(minutes);
  emit();
  writeLocal();
}

/** Replaces this device's copy: the old one is removed first, then the new value and the time are stored. */
function writeLocal() {
  checkedAt = Date.now();
  AsyncStorage.multiRemove([STORAGE_KEY, CHECKED_KEY])
    .then(() =>
      AsyncStorage.multiSet([
        [STORAGE_KEY, String(goal)],
        [CHECKED_KEY, String(checkedAt)],
      ])
    )
    .catch(() => {});
}

/** The database confirmed (or just received) this device's copy: it is good for another day. */
export function markGoalConfirmed() {
  checkedAt = Date.now();
  AsyncStorage.setItem(CHECKED_KEY, String(checkedAt)).catch(() => {});
}

/** Whether the device's copy is recent enough to skip asking the database. */
export function isGoalCacheUsable(): boolean {
  return touched && isGoalCacheFresh(checkedAt, Date.now());
}

export function setDailyGoal(minutes: number) {
  touched = true;
  goal = clampGoal(minutes);
  emit();
  // Memory, this device and the database are all updated together; the old copy on the device is cleared first.
  writeLocal();
  try {
    observer?.(goal);
  } catch {
    // Sync problems never reach the goal.
  }
}

export function useDailyGoal(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => goal,
    () => DAILY_GOAL_MINUTES
  );
}

/** Whether the reader has ever chosen a daily goal (on this device or another). Until then the home card asks for one. */
export function useHasChosenGoal(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => touched,
    () => true
  );
}

/** False while it is still unclear whether a goal was chosen; the home card shows a blank card until then instead of flashing "set a goal". */
export function useGoalSettled(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => touched || (localLoaded && remoteChecked),
    () => true
  );
}
