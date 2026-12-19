import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase configuration. Copy .env.example to .env and fill in ' +
      'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart the dev server.'
  );
}

/**
 * Session storage backed by the device keychain.
 *
 * SecureStore rejects values over 2048 bytes, and a Supabase session carrying a
 * JWT with custom claims goes past that comfortably. So the value is split into
 * fixed-size chunks under indexed keys, with a small header recording how many
 * there are. Falls back to AsyncStorage only if the keychain is unavailable,
 * which happens on some rooted or heavily-modified Android builds.
 */
const CHUNK_SIZE = 1800;

const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const header = await SecureStore.getItemAsync(key);
      if (header === null) return null;

      const chunkCount = Number(header);
      if (!Number.isInteger(chunkCount) || chunkCount < 1) return header;

      const parts = await Promise.all(
        Array.from({ length: chunkCount }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`))
      );
      if (parts.some((part) => part === null)) return null;
      return parts.join('');
    } catch {
      return AsyncStorage.getItem(key);
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      await clearChunks(key);

      const chunkCount = Math.ceil(value.length / CHUNK_SIZE);
      await SecureStore.setItemAsync(key, String(chunkCount));
      await Promise.all(
        Array.from({ length: chunkCount }, (_, i) =>
          SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE))
        )
      );
    } catch {
      await AsyncStorage.setItem(key, value);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await clearChunks(key);
      await SecureStore.deleteItemAsync(key);
    } catch {
      await AsyncStorage.removeItem(key);
    }
  },
};

async function clearChunks(key: string) {
  const header = await SecureStore.getItemAsync(key);
  const chunkCount = Number(header);
  if (!Number.isInteger(chunkCount) || chunkCount < 1) return;
  await Promise.all(
    Array.from({ length: chunkCount }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`))
  );
}

// A request that never answers (a phone that dropped signal or was put to sleep
// mid-request leaves the socket open and silent) would otherwise leave its
// query "refetching" forever — the spinner over the library that never goes
// away. Giving up after a while turns it into an ordinary error and retry.
const READ_TIMEOUT_MS = 20_000;
const WRITE_TIMEOUT_MS = 60_000;

const fetchWithTimeout: typeof fetch = (input, init) => {
  const method = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), method === 'GET' ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS);
  if (init?.signal?.aborted) controller.abort();
  else init?.signal?.addEventListener('abort', () => controller.abort());
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: fetchWithTimeout },
  auth: {
    // On web, leaving `storage` undefined lets supabase-js use localStorage,
    // which is what makes the OAuth redirect land back in a signed-in session.
    storage: Platform.OS === 'web' ? undefined : secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Native has no URL to read the callback out of; the deep-link handler in
    // src/features/auth/session.ts feeds the tokens in explicitly instead.
    detectSessionInUrl: Platform.OS === 'web',
  },
});

/** The saved sign-in, if the stored text holds a usable one: a signed-in user and a way to renew it. */
export function parseStoredSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Session> | null;
    return parsed && parsed.user?.id && parsed.refresh_token ? (parsed as Session) : null;
  } catch {
    return null;
  }
}

/**
 * The sign-in saved on this device, read straight from storage with no network.
 * Used to open the app at once when renewing an expired token is slow; it can be
 * expired, and supabase-js renews it (and tells us) as soon as it can.
 */
export async function readStoredSession(): Promise<Session | null> {
  try {
    // The key supabase-js itself uses (it is derived from the project address).
    const key = (supabase.auth as unknown as { storageKey: string }).storageKey;
    const raw = Platform.OS === 'web' ? window.localStorage.getItem(key) : await secureStorage.getItem(key);
    return parseStoredSession(raw);
  } catch {
    return null;
  }
}
