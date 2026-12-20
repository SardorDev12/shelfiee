import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'auth.pendingRoute';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Only an in-app path is ever kept: it starts with one "/" and has no scheme or
 * host, so a crafted link cannot send a signed-in reader to another site.
 */
export function safeInternalPath(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
  const route = path.split('?')[0];
  if (route === '/' || route.startsWith('/sign-in') || route.startsWith('/(auth)') || route.startsWith('/auth') || route.startsWith('/onboarding')) return null;
  return path;
}

/** Remembers where a signed-out visitor was heading, so sign-in can take them there. */
export async function rememberPendingRoute(path: string | null | undefined): Promise<void> {
  const safe = safeInternalPath(path);
  if (!safe) return;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ path: safe, at: Date.now() }));
  } catch {
    // Not saved: the reader lands on the home tab instead.
  }
}

/** The remembered path, once; null when there is none or it is old. */
export async function takePendingRoute(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(KEY);
    const { path, at } = JSON.parse(raw) as { path?: string; at?: number };
    if (typeof at !== 'number' || Date.now() - at > MAX_AGE_MS) return null;
    return safeInternalPath(path);
  } catch {
    return null;
  }
}
