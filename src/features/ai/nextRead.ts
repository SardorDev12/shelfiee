import { useSyncExternalStore } from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { smartPick, stillShown, type PickReason } from '@/features/ai/pick';
import { supabase } from '@/lib/supabase';
import type { LibraryEntry } from '@/types/database';

export type NextRead =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'ready'; userId: string; entryId: string; reason: string | null; local: PickReason | null; remaining: number | null; note: 'limit' | 'unavailable' | null };

/**
 * The current suggestion, shared by the AI button (on any tab) and the card on
 * the Reading tab. Kept in memory only: a fresh app start shows no card until
 * the reader asks again, so no quota is spent without a tap.
 */
let state: NextRead = { status: 'idle' };
/** Goes up on every request, so the Reading tab knows to scroll to the card. */
let asked = 0;
/** The request the card is waiting for. */
let turn = 0;
const listeners = new Set<() => void>();

function set(next: NextRead) {
  state = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useNextRead = () => useSyncExternalStore(subscribe, () => state, () => state);
export const useNextReadAsked = () => useSyncExternalStore(subscribe, () => asked, () => asked);

/** Closes the card. An answer still on its way is ignored. */
export function dismissNextRead() {
  turn += 1;
  set({ status: 'idle' });
}

/** Books already suggested, kept on the device so a restart does not bring the same one back. */
const shownKey = (userId: string) => `ai.nextRead.shown.${userId}`;

async function readShown(userId: string): Promise<string[]> {
  try {
    const list: unknown = JSON.parse((await AsyncStorage.getItem(shownKey(userId))) ?? '[]');
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

const saveShown = (userId: string, shown: string[]) => AsyncStorage.setItem(shownKey(userId), JSON.stringify(shown)).catch(() => {});

export async function askNextRead(userId: string, library: LibraryEntry[], locale: string) {
  if (state.status === 'loading') return;
  asked += 1;
  const mine = (turn += 1);
  if (!library.some((entry) => entry.reading_status === 'want_to_read')) return set({ status: 'empty' });
  set({ status: 'loading' });
  const toRead = library.filter((entry) => entry.reading_status === 'want_to_read').map((entry) => entry.id);
  let shown = stillShown(await readShown(userId), toRead);

  let data: { entryId?: string; reason?: string; remaining?: number; error?: string } | null = null;
  try {
    const result = await supabase.functions.invoke('suggest-book', { body: { locale, exclude: shown } });
    data = result.error ? null : result.data;
  } catch {
    data = null;
  }

  if (mine !== turn) return;

  if (data?.entryId && library.some((entry) => entry.id === data!.entryId)) {
    shown = [...shown, data.entryId];
    void saveShown(userId, shown);
    return set({ status: 'ready', userId, entryId: data.entryId, reason: data.reason ?? null, local: null, remaining: data.remaining ?? null, note: null });
  }
  if (data?.error === 'no_candidates') return set({ status: 'empty' });

  // No AI (limit reached, not set up, offline): the app chooses from their own list and says why.
  const pick = smartPick(library, shown, new Date().getFullYear());
  if (!pick) return set({ status: 'empty' });
  shown = [...shown, pick.entry.id];
  void saveShown(userId, shown);
  set({ status: 'ready', userId, entryId: pick.entry.id, reason: null, local: pick.reason, remaining: null, note: data?.error === 'limit' ? 'limit' : 'unavailable' });
}
