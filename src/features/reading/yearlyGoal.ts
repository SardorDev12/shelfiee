import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { GoalState } from './yearlyGoalMerge';

/** The reader's own goal for how many books to finish in a calendar year: a copy on this device, kept in step with the database by YearGoalSync. */
const STORAGE_KEY = 'reading.yearGoals';

export const MIN_YEAR_GOAL = 1;
export const MAX_YEAR_GOAL = 1000;

/** Keeps a chosen goal within a sensible range (whole books). */
export function clampYearGoal(books: number): number {
  if (!Number.isFinite(books)) return MIN_YEAR_GOAL;
  return Math.min(MAX_YEAR_GOAL, Math.max(MIN_YEAR_GOAL, Math.round(books)));
}

let userId: string | null = null;
let goals: Record<string, number> = {};
let times: Record<string, number> = {};
let loaded = false;
let observer: ((year: number, books: number, updatedAt: string) => void) | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

const keyFor = (id: string) => `${STORAGE_KEY}.${id}`;

function persist() {
  if (userId) AsyncStorage.setItem(keyFor(userId), JSON.stringify({ goals, times })).catch(() => {});
}

function parseStored(raw: string | null): GoalState {
  if (!raw) return { goals: {}, times: {} };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && 'goals' in parsed) {
      const value = parsed as GoalState;
      return { goals: value.goals ?? {}, times: value.times ?? {} };
    }
    // The first version: just { year: books } for the whole device.
    return { goals: parsed as Record<string, number>, times: {} };
  } catch {
    return { goals: {}, times: {} };
  }
}

/**
 * Switches to this person's goals (or none when signed out). The goals kept for the whole device
 * before they belonged to a person move to whoever signs in first; YearGoalSync then keeps them in
 * step with the database.
 */
export async function bindGoalUser(id: string | null): Promise<void> {
  if (id === userId) return;
  userId = id;
  goals = {};
  times = {};
  loaded = false;
  emit();
  if (!id) return;
  try {
    const [own, legacy] = await Promise.all([AsyncStorage.getItem(keyFor(id)), AsyncStorage.getItem(STORAGE_KEY)]);
    if (userId !== id) return; // signed out or switched while reading
    const mine = parseStored(own);
    const old = parseStored(legacy);
    // What was chosen before this finished loading wins; then this person's own; then the old device-wide ones.
    goals = { ...old.goals, ...mine.goals, ...goals };
    times = { ...old.times, ...mine.times, ...times };
    persist();
    if (legacy) AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    emit();
  } catch {
    // Not readable: starts empty and fills from the database.
  } finally {
    if (userId === id) loaded = true;
  }
}

export function getGoalState(): GoalState {
  return { goals, times };
}

/** Replaces the goals with a merged state (from the database); not reported back. */
export function applyGoalState(next: GoalState) {
  if (JSON.stringify(next) === JSON.stringify({ goals, times })) return;
  goals = next.goals;
  times = next.times;
  persist();
  emit();
}

/** Called with each goal the reader sets on this device, to send it to the database. */
export function setGoalObserver(next: ((year: number, books: number, updatedAt: string) => void) | null) {
  observer = next;
}

export function setYearlyGoal(year: number, books: number) {
  const value = clampYearGoal(books);
  const now = Date.now();
  goals = { ...goals, [String(year)]: value };
  times = { ...times, [String(year)]: now };
  emit();
  persist();
  try {
    observer?.(year, value, new Date(now).toISOString());
  } catch {
    // Syncing never gets in the way of choosing a goal.
  }
}

/** The goal for a year, or null when none was chosen. */
export function useYearlyGoal(year: number): number | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => goals[String(year)] ?? null,
    () => null
  );
}

/** For tests and screens that need to know whether the stored goals have been read yet. */
export function yearlyGoalsLoaded(): boolean {
  return loaded;
}
