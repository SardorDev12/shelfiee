import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

import { bindSeenUser, getSeenYears, mergeSeenYears, setSeenObserver } from './seen';

/**
 * Keeps "I have watched this year's story" in step across a person's devices (0052_year_story_seen.sql).
 * On sign-in and whenever the app comes back to the front it reads the years saved in the database,
 * adds them here, and sends up any year only this device knows. Errors are ignored on purpose: the next
 * time it runs it catches up, and the story itself never depends on it.
 */
export function YearSeenSync() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      void bindSeenUser(null);
      return;
    }
    let stopped = false;

    async function push(years: number[]) {
      if (years.length === 0) return;
      await supabase
        .from('year_story_seen')
        .upsert(years.map((year) => ({ user_id: userId, year })) as never, { onConflict: 'user_id,year', ignoreDuplicates: true });
    }

    async function sync() {
      try {
        const { data, error } = await supabase.from('year_story_seen').select('year').eq('user_id', userId);
        if (stopped || error) return; // table not there yet (migration not run) or offline
        const remote = ((data ?? []) as { year: number }[]).map((row) => row.year);
        mergeSeenYears(remote);
        await push(getSeenYears().filter((year) => !remote.includes(year)));
      } catch {
        // Offline: tried again on the next return to the app.
      }
    }

    void bindSeenUser(userId).then(() => {
      if (stopped) return;
      setSeenObserver((year) => {
        void push([year]).catch(() => {});
      });
      void sync();
    });

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => {
      stopped = true;
      subscription.remove();
      setSeenObserver(null);
    };
  }, [userId]);

  return null;
}
