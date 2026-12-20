import { useRouter } from 'expo-router';
import { useState } from 'react';

import { showDialog } from '@/features/dialog/dialog';
import { getSessionSnapshot, startLobby, startSession, SESSION_SECONDS } from '@/features/reading/readingTimer';
import { useReadingBook } from '@/features/reading/useReadingBook';
import { describeError } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import {
  useCreateCoLobby,
  useCreateCoSession,
  useJoinFriendReading,
  useRespondCoInvite,
  type CoSessionInfo,
} from '@/lib/queries/partners';

/**
 * Starting or joining a session read together. Each person reads their own
 * book: the timer runs on the book at the top of the Reading tab, and only the
 * start and length are shared (so everyone finishes at the same moment).
 */
export function useCoReading() {
  const router = useRouter();
  const { t } = useI18n();
  const book = useReadingBook();
  const create = useCreateCoSession();
  const createLobby = useCreateCoLobby();
  const join = useJoinFriendReading();
  const respond = useRespondCoInvite();
  const [busy, setBusy] = useState(false);

  function complain(message: string) {
    void showDialog({ message, cancelLabel: t('common.close'), actions: [] });
  }

  /** False (after telling the reader why) when a shared session cannot start now. */
  function ready(): boolean {
    if (getSessionSnapshot()) {
      // Already reading: just go back to that timer.
      router.push('/reading/timer');
      return false;
    }
    if (!book) {
      complain(t('readers.needBook'));
      return false;
    }
    return true;
  }

  function run(info: CoSessionInfo) {
    if (!book) return;
    startSession(book.id, info.duration_sec, Date.parse(info.started_at), info.session_id);
    router.push('/reading/timer');
  }

  async function guarded(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      complain(describeError(cause, t));
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    /** Starts a session now and invites these friends. */
    startWith: (friendIds: string[]) =>
      guarded(async () => {
        if (!ready()) return;
        // Invited friends get a minute to join first; the timer starts when one does, when the
        // reader presses start, or after they choose to start alone.
        const lobby = friendIds.length > 0 && book ? await createLobby.mutateAsync({ invitees: friendIds, duration: SESSION_SECONDS }) : null;
        if (lobby && book) {
          startLobby(book.id, lobby.duration_sec, Date.parse(lobby.started_at), lobby.session_id);
          router.push('/reading/timer');
          return;
        }
        run(await create.mutateAsync({ invitees: friendIds, duration: SESSION_SECONDS }));
      }),
    /** Joins a friend who is reading right now. */
    joinFriend: (friendId: string) =>
      guarded(async () => {
        if (!ready()) return;
        run(await join.mutateAsync(friendId));
      }),
    /** Accepts an invitation and starts the shared countdown. */
    acceptInvite: (sessionId: string) =>
      guarded(async () => {
        if (!ready()) return;
        const info = await respond.mutateAsync({ sessionId, accept: true });
        if (info) run(info);
      }),
    declineInvite: (sessionId: string) =>
      guarded(async () => {
        await respond.mutateAsync({ sessionId, accept: false });
      }),
  };
}
