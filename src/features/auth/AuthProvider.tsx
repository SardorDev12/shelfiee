import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAuthRetryableFetchError, type Session, type User } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { readStoredSession, supabase } from '@/lib/supabase';
import type { Profile } from '@/types/database';

type AuthValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  /** False until the persisted session has been restored — routing waits on this. */
  initializing: boolean;
  /** A signed-in user who has not finished the onboarding form yet. */
  needsOnboarding: boolean;
  /**
   * Set when the profile could not be read at all — in practice, migrations that
   * have not been applied to the Supabase project yet.
   */
  setupError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

// The last profile read from the server, kept on the device so that opening the
// app doesn't have to wait for a network round trip before showing anything:
// the saved copy is used straight away and refreshed in the background. Per
// user, so signing in as someone else can never show the previous person's.
const PROFILE_CACHE_PREFIX = 'home-library.profile.';

// Renewing an expired sign-in token is a network request that can take a minute on a weak
// connection. After this long the app opens from the saved sign-in and profile instead of waiting.
const SLOW_START_MS = 2500;

async function readCachedProfile(userId: string): Promise<Profile | null> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_CACHE_PREFIX + userId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Profile;
    return parsed && parsed.id === userId ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(userId: string, profile: Profile | null) {
  if (profile) AsyncStorage.setItem(PROFILE_CACHE_PREFIX + userId, JSON.stringify(profile)).catch(() => {});
  else AsyncStorage.removeItem(PROFILE_CACHE_PREFIX + userId).catch(() => {});
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [setupError, setSetupError] = useState<string | null>(null);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null);
      setSetupError(null);
      return;
    }

    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();

    // PostgREST answers 404/PGRST205 when the table is not in its schema cache,
    // which almost always means the migrations have not been run. Swallowing
    // that used to leave `profile` null, which read as "onboarding finished" and
    // waved the user into a Library whose every query then failed. Surface it.
    if (error && (error.code === 'PGRST205' || error.code === '42P01')) {
      setSetupError(
        'The database tables are missing. Run the files in supabase/migrations in order, ' +
          'then reload. See docs/supabase-setup.md.'
      );
      setProfile(null);
      return;
    }

    setSetupError(null);

    // A missing profile row, by contrast, is recoverable — the
    // on_auth_user_created trigger normally creates it, but a user who signed up
    // before the trigger existed would otherwise be stuck on a blank screen.
    if (!error && !data) {
      const { data: created, error: insertError } = await supabase
        .from('profiles')
        .insert({ id: userId, display_name: '' })
        .select()
        .maybeSingle();

      // 23505 = unique_violation — something else (the on_auth_user_created
      // trigger finishing late, or another loadProfile call) already
      // created this row between the select above and this insert. Re-read
      // it instead of overwriting whatever it wrote with null.
      if (insertError?.code === '23505') {
        const { data: existing } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
        setProfile((existing as Profile) ?? null);
        if (existing) writeCachedProfile(userId, existing as Profile);
        return;
      }

      setProfile((created as Profile) ?? null);
      if (created) writeCachedProfile(userId, created as Profile);
      return;
    }

    // A failed read (offline, a timeout) must not wipe a profile we already have
    // — typically the saved copy this launch started with.
    if (error) return;

    setProfile((data as Profile) ?? null);
    if (data) writeCachedProfile(userId, data as Profile);
  }, []);

  useEffect(() => {
    let active = true;
    let settled = false;
    let openedEarly = false;

    // Slow start: nothing answered within a few seconds, so open from the saved sign-in and
    // profile. The real answer replaces them when it arrives.
    const slowTimer = setTimeout(async () => {
      const stored = await readStoredSession();
      if (!active || settled || !stored) return;
      const cached = await readCachedProfile(stored.user.id);
      if (!active || settled || !cached) return;
      openedEarly = true;
      setSession(stored);
      setProfile(cached);
      setInitializing(false);
    }, SLOW_START_MS);

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        settled = true;
        clearTimeout(slowTimer);
        if (!active) return;

        // No connection (or the request timed out) while renewing: that says nothing about being
        // signed out, so keep using the saved sign-in instead of sending the person to the login screen.
        let current = data.session;
        if (!current && isAuthRetryableFetchError(error)) {
          current = openedEarly ? null : await readStoredSession();
          if (openedEarly) return;
        }

        setSession(current);
        const userId = current?.user.id;
        const cached = userId ? await readCachedProfile(userId) : null;
        if (!active) return;
        if (cached) {
          // Open straight away on the saved profile; the server's copy replaces it
          // a moment later.
          setProfile(cached);
          void loadProfile(userId);
        } else {
          await loadProfile(userId);
        }
      })
      .finally(() => {
        settled = true;
        clearTimeout(slowTimer);
        if (active) setInitializing(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!active) return;
      // supabase-js fires this once immediately on subscribe, with the same
      // restored session getSession() above is already loading — event:
      // 'INITIAL_SESSION'. Without this check both calls raced to load the
      // same profile concurrently; harmless most of the time, but a real bug
      // in the missing-profile branch above: both could find no row and
      // both try to insert one, and whichever call's state update landed
      // second — not necessarily the one whose insert actually won — could
      // overwrite an already-correct profile with null. Only react here to
      // an actual change after mount.
      if (event === 'INITIAL_SESSION') return;
      setSession(nextSession);
      await loadProfile(nextSession?.user.id);
    });

    return () => {
      active = false;
      clearTimeout(slowTimer);
      subscription.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // A saved sign-in stays valid until its token runs out (up to an hour), even if the account was
  // deleted or its sessions were ended in the admin panel. So ask the server, now and whenever the app
  // comes back to the front, and sign out if the account or session is gone. A network error says
  // nothing about that, so only a clear 401/403/404 answer signs the person out.
  const signedInUserId = session?.user.id;
  useEffect(() => {
    if (!signedInUserId) return;
    let last = 0;

    async function check() {
      const { data, error } = await supabase.auth.getUser();
      if (data.user || !error || isAuthRetryableFetchError(error)) return;
      if (error.status === 401 || error.status === 403 || error.status === 404) {
        writeCachedProfile(signedInUserId as string, null);
        // 'local': the server already no longer knows this session, so only forget it on this device.
        await supabase.auth.signOut({ scope: 'local' });
        setProfile(null);
        setSetupError(null);
      }
    }

    function run() {
      const now = Date.now();
      if (now - last < 60_000) return;
      last = now;
      void check();
    }

    run();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onVisible);
    return () => {
      appState.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedInUserId]);

  const value = useMemo<AuthValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      initializing,
      needsOnboarding: Boolean(session) && profile !== null && profile.onboarded_at === null,
      setupError,
      refreshProfile: () => loadProfile(session?.user.id),
      signOut: async () => {
        if (session) writeCachedProfile(session.user.id, null);
        await supabase.auth.signOut();
        setProfile(null);
        setSetupError(null);
      },
    }),
    [session, profile, initializing, setupError, loadProfile]
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
