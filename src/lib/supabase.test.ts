import { describe, expect, it, vi } from 'vitest';

// supabase.ts needs these at import time and builds a client; only the pure parser is tested here.
vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', 'anon');
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() } }));
vi.mock('expo-secure-store', () => ({ getItemAsync: vi.fn(), setItemAsync: vi.fn(), deleteItemAsync: vi.fn() }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

describe('parseStoredSession', () => {
  it('accepts a saved sign-in with a user and a refresh token, expired or not', async () => {
    const { parseStoredSession } = await import('./supabase');
    const raw = JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u1' } });
    expect(parseStoredSession(raw)?.user.id).toBe('u1');
  });

  it('rejects empty, broken or incomplete values', async () => {
    const { parseStoredSession } = await import('./supabase');
    expect(parseStoredSession(null)).toBeNull();
    expect(parseStoredSession('not json')).toBeNull();
    expect(parseStoredSession(JSON.stringify({ refresh_token: 'r' }))).toBeNull();
    expect(parseStoredSession(JSON.stringify({ user: { id: 'u1' } }))).toBeNull();
  });
});
