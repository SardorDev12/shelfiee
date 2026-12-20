import { describe, expect, it, vi } from 'vitest';

// partners.ts builds a Supabase client on import; only the pure date helper is tested here.
vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', 'anon');
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() } }));
vi.mock('expo-secure-store', () => ({ getItemAsync: vi.fn(), setItemAsync: vi.fn(), deleteItemAsync: vi.fn() }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ user: null }) }));

describe('rankingSince', () => {
  it('starts the month on the 1st and the week on Monday, in local dates', async () => {
    const { rankingSince } = await import('./partners');
    const sunday = new Date(2026, 11, 20, 9, 0); // Sunday 20 Dec 2026
    expect(rankingSince('month', sunday)).toBe('2026-12-01');
    expect(rankingSince('week', sunday)).toBe('2026-12-14');
    const monday = new Date(2026, 11, 14, 0, 30);
    expect(rankingSince('week', monday)).toBe('2026-12-14');
  });

  it('counts everything for all time', async () => {
    const { rankingSince } = await import('./partners');
    expect(rankingSince('all')).toBeNull();
  });
});
