import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'attribution.ref';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Same cleaning the database does: lower case, only a-z 0-9 _ . -, at most 40 characters. */
export function cleanRef(value: string | null | undefined): string | null {
  const cleaned = (value ?? '').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40);
  return cleaned || null;
}

/** The campaign tag in a link's query string: ?ref=yt-anna (utm_campaign is the fallback). */
export function refFromSearch(search: string | null | undefined): string | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return cleanRef(params.get('ref')) ?? cleanRef(params.get('utm_campaign'));
}

/** Keeps the tag from the first link (first touch wins) until the person signs up. */
export async function captureRef(search: string | null | undefined): Promise<void> {
  const ref = refFromSearch(search);
  if (!ref) return;
  try {
    const existing = await AsyncStorage.getItem(KEY);
    if (existing) {
      const { at } = JSON.parse(existing) as { at?: number };
      if (typeof at === 'number' && Date.now() - at < MAX_AGE_MS) return;
    }
    await AsyncStorage.setItem(KEY, JSON.stringify({ ref, at: Date.now() }));
  } catch {
    // Not saved: this one visit is simply not counted.
  }
}

/**
 * After sign-in, hands the kept tag to the database once. The server only saves
 * it for an account created in the last 3 days and never overwrites an earlier
 * tag. The stored tag is cleared after the server answers, saved or not.
 */
export async function flushRef(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return;
    const { ref, at } = JSON.parse(raw) as { ref?: string; at?: number };
    const fresh = typeof at === 'number' && Date.now() - at < MAX_AGE_MS;
    const clean = fresh ? cleanRef(ref) : null;
    if (clean) {
      // Loaded here so the tag helpers above stay testable without the app's client.
      const { supabase } = await import('@/lib/supabase');
      const { error } = await supabase.rpc('record_signup_ref', { p_ref: clean });
      if (error) return; // try again next time the app opens
    }
    await AsyncStorage.removeItem(KEY);
  } catch {
    // Offline or storage unavailable: it is tried again on the next open.
  }
}
