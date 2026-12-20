import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Ionicons from '@/components/Ionicons';
import { BookCover } from '@/components/BookCover';
import { ProgressRing } from '@/components/ProgressRing';
import { Avatar, Sheet, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { confirmDialog } from '@/features/dialog/dialog';
import { clearSession, updateLobby, type ReadingSession } from '@/features/reading/readingTimer';
import { describeError } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { coLobby, useCoMembers } from '@/lib/queries/partners';
import { useLayout, useTheme } from '@/theme';
import type { LibraryEntry } from '@/types/database';

const POLL_MS = 2000;
const WAIT_SECONDS = 60;

function clock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * The wait before a shared session starts. Three looks of one screen:
 *   waiting   (lobby, before the deadline): a minute's ring, the friend dimmed; "Start now" starts at once.
 *   no answer (lobby, past the deadline): a sheet asks to start alone, wait another minute, or cancel.
 *   starting  (not lobby, start still ahead): the last seconds before everyone starts together.
 * It never starts a timer by itself. The server decides (a friend joining, or the host pressing start) and
 * this screen follows it every two seconds.
 */
export function CoLobby({ session, entry, now }: { session: ReadingSession; entry: LibraryEntry | null; now: number }) {
  const { colors: C } = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useLayout();
  const sessionId = session.coSessionId ?? '';
  const { data: members } = useCoMembers(sessionId || undefined);
  const others = (members ?? []).filter((member) => member.user_id !== user?.id);
  const friend = others.find((member) => member.status === 'joined') ?? others[0] ?? null;
  const name = friend?.display_name ?? t('lobby.friend');

  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const toStart = Math.max(0, Math.ceil((session.startedAt - now) / 1000));
  const lobby = Boolean(session.lobby);
  const late = lobby && toStart === 0;
  const starting = !lobby;

  // Follow the server while waiting: a friend joining turns the wait into a short countdown.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!lobby || !sessionId) return;
    let stop = false;
    const poll = async () => {
      try {
        const info = await coLobby.info(sessionId);
        if (stop || !alive.current) return;
        if (!info) {
          // The session is gone (cancelled): leave.
          clearSession();
          return;
        }
        if (!info.waiting) updateLobby(Date.parse(info.started_at), false);
      } catch {
        // Offline for a moment: the next poll tries again.
      }
    };
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [lobby, sessionId]);

  async function act(run: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await run();
    } catch (cause) {
      setProblem(describeError(cause, t));
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  const startNow = () =>
    act(async () => {
      const info = await coLobby.start(sessionId);
      updateLobby(Date.parse(info.started_at), false);
    });
  const waitMore = () =>
    act(async () => {
      const info = await coLobby.wait(sessionId);
      updateLobby(Date.parse(info.started_at), true);
    });
  const cancel = async () => {
    const ok = await confirmDialog({
      icon: 'timer-outline',
      tone: 'danger',
      message: t('lobby.cancelConfirm'),
      confirmLabel: t('lobby.cancelInvite'),
      cancelLabel: t('reading.timer.keepReading'),
    });
    if (!ok) return;
    await act(async () => {
      if (lobby) await coLobby.cancel(sessionId);
      clearSession();
    });
  };

  const ringSize = Math.min(width - 72, 320);
  const label = starting ? t('lobby.joined') : late ? t('lobby.noAnswer') : t('lobby.waiting');
  const big = starting ? String(Math.max(1, toStart)) : late ? clock(0) : clock(toStart);
  const sub = starting ? t('lobby.togetherStart') : late ? t('lobby.noAnswerSub') : t('lobby.waitingSub');
  const hint = starting ? t('reading.timer.hint') : late ? t('lobby.noAnswerHint', { name }) : t('lobby.waitingHint', { name });
  const progress = starting ? 1 : late ? 0 : Math.min(1, toStart / WAIT_SECONDS);

  return (
    <View style={[styles.fill, { backgroundColor: C.background, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.top}>
        <Pressable
          onPress={() => void cancel()}
          accessibilityRole="button"
          accessibilityLabel={t('lobby.cancel')}
          hitSlop={6}
          style={({ pressed }) => [styles.closeButton, { backgroundColor: C.surfaceRaised, borderColor: C.border, borderWidth: 1 }, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="close" size={22} color={C.text} />
        </Pressable>
        <View style={styles.pillWrap}>
          <View style={[styles.pill, { backgroundColor: C.surfaceRaised, borderColor: C.border }]}>
            {entry ? <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={20} radius={3} /> : null}
            <Text variant="label" numberOfLines={1} style={{ color: C.text, maxWidth: Math.min(width, 460) - 200 }}>
              {entry?.title ?? ''}
            </Text>
          </View>
        </View>
        <View style={styles.closeButton} />
      </View>

      <View style={styles.middle}>
        <View style={{ alignItems: 'center', gap: 6, marginBottom: 20 }}>
          <Text variant="caption" style={{ color: C.textMuted, fontWeight: '700', letterSpacing: 1.4 }}>
            {label}
          </Text>
          <View style={{ opacity: starting ? 1 : 0.6 }}>
            <Avatar uri={friend?.avatar_url ?? null} name={name} size={46} />
          </View>
          <Text variant="bodyStrong" style={{ color: C.text, opacity: starting ? 1 : 0.8 }}>
            {name}
          </Text>
        </View>

        <ProgressRing size={ringSize} progress={progress} color={C.primary} trackColor={C.borderStrong} thickness={14} segments={120}>
          <Text style={{ fontSize: Math.round(ringSize * (starting ? 0.33 : 0.23)), lineHeight: Math.round(ringSize * (starting ? 0.37 : 0.27)), fontWeight: '800', letterSpacing: -1, color: C.text, fontVariant: ['tabular-nums'] }}>
            {big}
          </Text>
          <Text variant="body" style={{ color: C.textMuted }}>
            {sub}
          </Text>
        </ProgressRing>

        <Text variant="body" style={{ color: C.textMuted, textAlign: 'center', marginTop: 28, paddingHorizontal: 32 }}>
          {hint}
        </Text>
        {problem ? (
          <Text variant="caption" style={{ color: C.danger, marginTop: 8, textAlign: 'center' }}>
            {problem}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <LobbyButton label={t('lobby.cancel')} tone="tonal" onPress={() => void cancel()} />
        {lobby ? <LobbyButton label={t('lobby.startNow')} tone="primary" grow onPress={() => void startNow()} disabled={busy} /> : null}
      </View>

      <Sheet visible={late} onClose={() => {}} title={t('lobby.sheetTitle')}>
        <Text variant="body" style={{ color: C.textMuted, marginBottom: 14 }}>
          {t('lobby.sheetBody', { name })}
        </Text>
        <View style={{ gap: 10 }}>
          <LobbyButton label={t('lobby.startAlone')} tone="primary" onPress={() => void startNow()} disabled={busy} />
          <LobbyButton label={t('lobby.waitMore')} tone="tonal" onPress={() => void waitMore()} disabled={busy} />
          <Pressable onPress={() => void cancel()} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Text variant="body" style={{ color: C.textMuted }}>
              {t('lobby.cancelInvite')}
            </Text>
          </Pressable>
        </View>
      </Sheet>
    </View>
  );
}

function LobbyButton({ label, tone, grow = false, onPress, disabled = false }: { label: string; tone: 'primary' | 'tonal'; grow?: boolean; onPress: () => void; disabled?: boolean }) {
  const { colors: C } = useTheme();
  const primary = tone === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, { backgroundColor: primary ? C.primary : C.primarySoft, flexGrow: grow ? 1.3 : 1, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }]}
    >
      <Text variant="bodyStrong" numberOfLines={1} style={{ color: primary ? C.textInverted : C.primaryOnSoft }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, width: '100%', maxWidth: 500, alignSelf: 'center' },
  pillWrap: { flex: 1, alignItems: 'center', minWidth: 0 },
  closeButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 99, paddingVertical: 6, paddingLeft: 8, paddingRight: 14 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, width: '100%', maxWidth: 500, alignSelf: 'center' },
  action: { flexBasis: 0, minWidth: 0, height: 56, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
