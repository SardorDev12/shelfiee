import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

import { applyGoalState, bindGoalUser, getGoalState, setGoalObserver } from './yearlyGoal';
import { mergeGoals, type RemoteGoal } from './yearlyGoalMerge';

/**
 * Keeps the yearly reading goals in step across a person's devices (0053_year_goals.sql). On sign-in
 * and whenever the app comes back to the front it reads the goals saved in the database, keeps the
 * newer one per year, and sends up what only this device has. Errors are ignored on purpose: the next
 * run catches up, and choosing a goal never depends on it.
 */
export function YearGoalSync() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      void bindGoalUser(null);
      return;
    }
    let stopped = false;

    async function push(rows: { year: number; books: number; updated_at: string }[]) {
      if (rows.length === 0) return;
      await supabase.from('year_goals').upsert(rows.map((row) => ({ user_id: userId, ...row })) as never, { onConflict: 'user_id,year' });
    }

    async function sync() {
      try {
        const { data, error } = await supabase.from('year_goals').select('year, books, updated_at').eq('user_id', userId);
        if (stopped || error) return; // table not there yet (migration not run) or offline
        const { state, toPush } = mergeGoals(getGoalState(), (data ?? []) as RemoteGoal[]);
        applyGoalState(state);
        await push(toPush);
      } catch {
        // Offline: tried again on the next return to the app.
      }
    }

    void bindGoalUser(userId).then(() => {
      if (stopped) return;
      setGoalObserver((year, books, updatedAt) => {
        void push([{ year, books, updated_at: updatedAt }]).catch(() => {});
      });
      void sync();
    });

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => {
      stopped = true;
      subscription.remove();
      setGoalObserver(null);
    };
  }, [userId]);

  return null;
}
