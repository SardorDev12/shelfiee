import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Ionicons from '@/components/Ionicons';
import { BookCover } from '@/components/BookCover';
import { CoMembersRow } from '@/components/CoMembersRow';
import { CoLobby } from '@/features/partners/CoLobby';
import { ProgressRing } from '@/components/ProgressRing';
import { Button, Text, TextField } from '@/components/ui';
import { confirmDialog } from '@/features/dialog/dialog';
import { useTodayPages } from '@/features/reading/useTodayPages';
import { useDailyGoal } from '@/features/reading/readingGoal';
import { recordReadingMinutes, useMinutesLog } from '@/features/reading/readingMinutes';
import { minutesToday } from '@/features/reading/readingMinutesCalc';
import { useStreak } from '@/features/reading/useStreak';
import {
  clearSession,
  elapsedSeconds,
  finishEarly,
  goalRemainingSeconds,
  goalSeconds,
  markLogged,
  overtimeSeconds,
  pauseSession,
  remainingSeconds,
  resumeSession,
  SESSION_SECONDS,
  sessionNotStarted,
  startSession,
  useNow,
  useReadingSession,
} from '@/features/reading/readingTimer';
import { describeError } from '@/lib/errors';
import { celebrateFinish } from '@/features/reading/celebration';
import { hoursAndMinutes, isAudio, listenedMinutes, percentFromListened, toMinutes } from '@/lib/bookFormat';
import { useI18n } from '@/lib/i18n';
import { useLibrary, useUpdateReadingProgress } from '@/lib/queries/library';
import { useLayout, useTheme } from '@/theme';

function clock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function keepScreenOn(on: boolean) {
  try {
    const KeepAwake = await import('expo-keep-awake');
    if (on) await KeepAwake.activateKeepAwakeAsync('reading-timer');
    else await KeepAwake.deactivateKeepAwake('reading-timer');
  } catch {
    // Not available in this build: the phone's own screen timeout applies.
  }
}

/**
 * A timed reading session: a countdown ring while reading, then — when the time
 * is up or "Tugatish" is pressed — a question for the page reached.
 * The clock is wall-clock (see features/reading/readingTimer.ts), so locking the
 * phone or switching apps never stops it.
 */
export default function ReadingTimerScreen() {
  const { colors: C } = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width } = useLayout();
  const session = useReadingSession();
  const now = useNow(250);
  const { data: library } = useLibrary();

  // Opened from a book (entryId) the screen first waits for the reader to press start.
  const { entryId } = useLocalSearchParams<{ entryId?: string }>();
  const shownEntryId = session?.entryId ?? entryId;
  const entry = useMemo(() => library?.find((book) => book.id === shownEntryId) ?? null, [library, shownEntryId]);

  const remaining = session ? remainingSeconds(session, now) : 0;
  const elapsed = session ? elapsedSeconds(session, now) : 0;
  const notStarted = Boolean(session) && sessionNotStarted(session!, now);
  const done = Boolean(session) && !notStarted && remaining === 0;
  // The ring is the 30-minute goal. Past it the session keeps counting up until the reader finishes it.
  const goal = session ? goalSeconds(session) : SESSION_SECONDS;
  const goalLeft = session ? goalRemainingSeconds(session, now) : 0;
  const over = session ? overtimeSeconds(session, now) : 0;
  const inOvertime = Boolean(session) && !done && elapsed >= goal;

  const hadSession = useRef(false);

  // The session ended (saved, quit) or there never was one: leave.
  useEffect(() => {
    if (session) {
      hadSession.current = true;
      return;
    }
    if (hadSession.current || !entryId) {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }
  }, [session, router, entryId]);

  // The screen stays on while reading.
  useEffect(() => {
    if (!session || done) return;
    void keepScreenOn(true);
    return () => void keepScreenOn(false);
  }, [session, done]);

  // Time is up: log the minutes once and let the person feel it.
  const logged = useRef(false);
  useEffect(() => {
    if (!session || !done || session.logged || logged.current) return;
    logged.current = true;
    recordReadingMinutes(Math.max(1, Math.round(session.durationSec / 60)), session.entryId);
    markLogged();
    try {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // No haptics on this device.
    }
  }, [session, done]);

  // The moment the goal is reached: a short buzz and a note. Only when it happens in front of the
  // reader (not when the screen is opened long after), and never in a session read with friends.
  const [goalNote, setGoalNote] = useState(false);
  const goalBuzzed = useRef(false);
  useEffect(() => {
    if (!session || done || session.coSessionId || goalBuzzed.current) return;
    if (session.pausedAt !== null || elapsed < goal || elapsed - goal > 10) return;
    goalBuzzed.current = true;
    setGoalNote(true);
    try {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // No haptics on this device.
    }
  }, [session, done, elapsed, goal]);
  useEffect(() => {
    if (!goalNote) return;
    const timer = setTimeout(() => setGoalNote(false), 4000);
    return () => clearTimeout(timer);
  }, [goalNote]);

  function confirmQuit() {
    void confirmDialog({
      icon: 'timer-outline',
      tone: 'danger',
      message: t('reading.timer.quitConfirm'),
      confirmLabel: t('reading.timer.quitYes'),
      cancelLabel: t('reading.timer.keepReading'),
    }).then((ok) => {
      if (ok) clearSession();
    });
  }

  /** Leaves the screen and keeps the session running: the Reading tab shows the time and brings it back. */
  function minimize() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // Desktop: Esc leaves the screen; the timer keeps running.
  useEffect(() => {
    if (Platform.OS !== 'web' || !session || done) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') minimize();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // minimize only reads the router.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, done]);

  // Android back: leaves the screen and the timer keeps running; once done it just closes after saving the minutes.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!session) return false;
      if (done) {
        clearSession();
        return true;
      }
      minimize();
      return true;
    });
    return () => subscription.remove();
    // confirmQuit only reads t and clearSession.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, done]);

  if (!session) {
    if (!entryId) return <View style={[styles.fill, { backgroundColor: C.background }]} />;
    return (
      <ReadyView
        entry={entry}
        onStart={() => startSession(entryId)}
        onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    );
  }

  // A shared session still waiting for its start: the one-minute wait, then the 3-2-1.
  if (notStarted && session.coSessionId) return <CoLobby session={session} entry={entry} now={now} />;

  if (done) {
    return <DoneView minutes={Math.max(1, Math.round(session.durationSec / 60))} entry={entry} />;
  }

  const ringSize = Math.min(width - 72, 320);
  const paused = session.pausedAt !== null;
  const gold = paused || inOvertime;
  const clockSize = Math.round(ringSize * 0.23);

  return (
    <View style={[styles.fill, { backgroundColor: C.background, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
      <TimerTop entry={entry} onClose={minimize} minimizes />

      {goalNote ? (
        <View pointerEvents="none" style={[styles.goalNote, { top: insets.top + 76, backgroundColor: C.primary }]}>
          <Text variant="label" style={{ color: C.textInverted, fontWeight: '700' }}>
            {t('reading.timer.goalReached')}
          </Text>
        </View>
      ) : null}

      <View style={styles.middle}>
        <ProgressRing size={ringSize} progress={Math.min(1, elapsed / goal)} color={gold ? C.accent : C.primary} trackColor={C.borderStrong} thickness={14} segments={120}>
          <Text style={{ fontSize: clockSize, lineHeight: Math.round(ringSize * 0.27), fontWeight: '800', letterSpacing: -1, color: C.text, fontVariant: ['tabular-nums'] }}>
            {clock(inOvertime ? goal : goalLeft)}
          </Text>
          {inOvertime ? (
            <Text style={{ fontSize: Math.round(ringSize * 0.11), lineHeight: Math.round(ringSize * 0.14), fontWeight: '800', color: C.accent, fontVariant: ['tabular-nums'], marginTop: 4 }}>
              {`+${clock(over)}`}
            </Text>
          ) : (
            <Text variant="body" style={{ color: C.textMuted }}>
              {paused ? t('reading.timer.paused') : t('reading.timer.remaining')}
            </Text>
          )}
        </ProgressRing>

        {paused ? (
          <View style={[styles.pausedBadge, { backgroundColor: C.accentSoft }]}>
            <Ionicons name="pause" size={14} color={C.accentOnSoft} />
            <Text variant="label" style={{ color: C.accentOnSoft, fontWeight: '700' }}>
              {t('reading.timer.pause')}
            </Text>
          </View>
        ) : null}

        {inOvertime ? null : (
          <Text variant="body" style={{ color: C.textMuted, textAlign: 'center', marginTop: paused ? 16 : 28, paddingHorizontal: 32 }}>
            {t('reading.timer.hint')}
          </Text>
        )}
        <Text variant="caption" style={{ color: C.textSubtle, textAlign: 'center', marginTop: 8, paddingHorizontal: 32 }}>
          {t('reading.timer.background')}
        </Text>
        {session.coSessionId ? <CoMembersRow sessionId={session.coSessionId} /> : null}
      </View>

      <View style={styles.actions}>
        <TimerAction icon="checkmark" label={t('reading.timer.finish')} tone="tonal" onPress={() => finishEarly()} />
        <TimerAction
          icon={paused ? 'play' : 'pause'}
          label={paused ? t('reading.timer.resume') : t('reading.timer.pause')}
          tone="primary"
          grow
          onPress={paused ? () => resumeSession() : () => pauseSession()}
        />
      </View>
      <Pressable onPress={confirmQuit} accessibilityRole="button" hitSlop={8} style={{ alignItems: 'center', paddingTop: 14 }}>
        <Text variant="caption" style={{ color: C.textSubtle }}>
          {t('reading.timer.stop')}
        </Text>
      </Pressable>
    </View>
  );
}

/** Opened from a book: the full 30:00 and a start button — nothing runs until the reader presses it. */
function ReadyView({ entry, onStart, onClose }: { entry: import('@/types/database').LibraryEntry | null; onStart: () => void; onClose: () => void }) {
  const { colors: C } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width } = useLayout();
  const ringSize = Math.min(width - 72, 320);

  return (
    <View style={[styles.fill, { backgroundColor: C.background, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
      <TimerTop entry={entry} onClose={onClose} />
      <View style={styles.middle}>
        <ProgressRing size={ringSize} progress={0} color={C.primary} trackColor={C.borderStrong} thickness={14} segments={120}>
          <Text style={{ fontSize: Math.round(ringSize * 0.23), lineHeight: Math.round(ringSize * 0.27), fontWeight: '800', letterSpacing: -1, color: C.text, fontVariant: ['tabular-nums'] }}>
            {clock(SESSION_SECONDS)}
          </Text>
        </ProgressRing>
        <Text variant="body" style={{ color: C.textMuted, textAlign: 'center', marginTop: 28, paddingHorizontal: 32 }}>
          {t('reading.timer.hint')}
        </Text>
      </View>
      <View style={styles.actions}>
        <TimerAction icon="play" label={t('reading.timer.begin')} tone="primary" grow onPress={onStart} />
      </View>
    </View>
  );
}

/** Top row: a close X on the left (where thumbs and habit expect it), the book in the middle. */
function TimerTop({ entry, onClose, minimizes = false }: { entry: import('@/types/database').LibraryEntry | null; onClose: () => void; minimizes?: boolean }) {
  const { colors: C } = useTheme();
  const { t } = useI18n();
  const { width } = useLayout();
  return (
    <View style={styles.top}>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={minimizes ? t('reading.timer.minimize') : t('reading.timer.close')}
        hitSlop={6}
        style={({ pressed }) => [styles.closeButton, { backgroundColor: C.surfaceRaised, borderColor: C.border, borderWidth: 1 }, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name={minimizes ? 'chevron-down' : 'close'} size={22} color={C.text} />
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
  );
}

/** The bottom buttons: one big solid main action, optionally with a tonal one beside it. */
function TimerAction({
  icon,
  label,
  tone,
  grow = false,
  onPress,
}: {
  icon: 'play' | 'pause' | 'checkmark';
  label: string;
  tone: 'primary' | 'tonal';
  grow?: boolean;
  onPress: () => void;
}) {
  const { colors: C } = useTheme();
  const primary = tone === 'primary';
  const ink = primary ? C.textInverted : C.primaryOnSoft;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: primary ? C.primary : C.primarySoft, flexGrow: grow ? 1.15 : 1 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Ionicons name={icon} size={22} color={ink} />
      <Text variant="bodyStrong" numberOfLines={1} style={{ color: ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** The session is over: the first thing is the page the reader reached, with the keyboard already open. */
function DoneView({ entry, minutes }: { entry: import('@/types/database').LibraryEntry | null; minutes: number }) {
  const { t } = useI18n();
  const { colors: C } = useTheme();
  const insets = useSafeAreaInsets();
  const log = useMinutesLog();
  const todayPages = useTodayPages();
  const updateProgress = useUpdateReadingProgress();

  const total = entry?.page_count ?? null;
  const startPage = entry?.current_page ?? 0;
  const [pageText, setPageText] = useState(String(startPage || ''));
  const [error, setError] = useState<string | null>(null);

  const page = Math.max(0, Math.floor(Number(pageText) || 0));
  const clamped = total ? Math.min(page, total) : page;

  // An audiobook is followed in time, not pages: what was listened to before, plus this session.
  const audio = entry ? isAudio(entry) : false;
  const duration = entry?.duration_minutes ?? null;
  const [listenedParts] = useState(() => {
    const before = entry ? (listenedMinutes(entry) ?? 0) : 0;
    const now = duration ? Math.min(duration, before + Math.round(minutes)) : before + Math.round(minutes);
    return hoursAndMinutes(now);
  });
  const [hoursText, setHoursText] = useState(String(listenedParts.hours));
  const [minutesText, setMinutesText] = useState(String(listenedParts.minutes));
  const audioPercent = duration ? percentFromListened(toMinutes(hoursText, minutesText), duration) : null;

  async function save() {
    setError(null);
    try {
      if (entry && audio) {
        if (audioPercent !== null && audioPercent !== (entry.progress_percent ?? null)) {
          await updateProgress.mutateAsync({ userBookId: entry.id, patch: { progress_percent: audioPercent, current_page: null } });
        }
      } else if (entry && clamped !== startPage) {
        await updateProgress.mutateAsync({
          userBookId: entry.id,
          patch: { current_page: clamped > 0 ? clamped : null, progress_percent: null },
        });
      }
      clearSession();
    } catch (cause) {
      setError(describeError(cause, t));
    }
  }

  /** Only an explicit tap finishes the book: it is dated today and the finished celebration plays. */
  async function finish() {
    if (!entry) return;
    setError(null);
    try {
      await updateProgress.mutateAsync({
        userBookId: entry.id,
        patch: {
          ...(audio ? { current_page: null, progress_percent: 100 } : { current_page: total ? total : clamped > 0 ? clamped : null, progress_percent: null }),
          reading_status: 'finished',
          date_finished: entry.date_finished ?? new Date().toISOString().slice(0, 10),
        },
      });
      celebrateFinish({ id: entry.id, title: entry.title, authors: entry.authors });
      clearSession();
    } catch (cause) {
      setError(describeError(cause, t));
    }
  }

  const { current: streak } = useStreak();
  const goal = useDailyGoal();
  const today = minutesToday(log);
  // Today's pages, counting the ones being typed now (saved with the button below).
  const pagesToday = Math.max(0, todayPages + (clamped > 0 ? clamped - startPage : 0));
  const percent = total ? Math.min(100, Math.round((clamped / total) * 100)) : null;
  const goalPercent = goal > 0 ? Math.min(100, Math.round((pagesToday / goal) * 100)) : 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.background }}
      contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingTop: insets.top + 32, paddingBottom: insets.bottom + 20, paddingHorizontal: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.doneColumn}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Text variant="label" style={{ color: C.textMuted }}>
            {t('reading.timer.doneMinutes', { minutes })}
          </Text>
          <Text variant="title" style={{ color: C.text, textAlign: 'center' }}>
            {audio ? t('audio.listened') : t('reading.timer.pageQuestion')}
          </Text>
        </View>

        {audio ? (
          <View style={[styles.pagePanel, { backgroundColor: C.surfaceRaised, borderColor: C.border }]}>
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
              <View style={{ flex: 1 }}>
                <TextField label={t('other.hours')} value={hoursText} onChangeText={(v) => setHoursText(v.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" inputMode="numeric" selectTextOnFocus />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label={t('other.minutes')} value={minutesText} onChangeText={(v) => setMinutesText(v.replace(/[^0-9]/g, '').slice(0, 2))} keyboardType="number-pad" inputMode="numeric" selectTextOnFocus />
              </View>
            </View>
            <Text variant="caption" style={{ color: C.textMuted, textAlign: 'center' }}>
              {duration ? `${t('audio.of', { total: t('reading.timer.hoursMinutes', { hours: Math.floor(duration / 60), minutes: duration % 60 }) })}${audioPercent !== null ? ` · ${audioPercent}%` : ''}` : ' '}
            </Text>
          </View>
        ) : (
        <View style={[styles.pagePanel, { backgroundColor: C.surfaceRaised, borderColor: C.border }]}>
          <View style={[styles.pageField, { borderColor: C.primary, backgroundColor: C.background }]}>
            <TextInput
              value={pageText}
              onChangeText={(value) => setPageText(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={total ? String(total).length : 5}
              returnKeyType="done"
              onSubmitEditing={() => void save()}
              autoFocus
              selectTextOnFocus
              selectionColor={C.primary}
              accessibilityLabel={t('reading.timer.pageQuestion')}
              style={[styles.pageInput, { color: C.text }]}
            />
          </View>
          <Text variant="caption" style={{ color: C.textMuted, textAlign: 'center' }}>
            {total ? `${t('book.currentPageHint', { total })}${percent !== null ? ` · ${percent}%` : ''}` : ' '}
          </Text>
          {percent !== null ? (
            <View style={[styles.track, { backgroundColor: C.surfaceSunken }]}>
              <View style={{ height: '100%', width: `${percent}%`, backgroundColor: C.primary, borderRadius: 99 }} />
            </View>
          ) : null}
        </View>
        )}

        <Text variant="caption" style={{ color: C.textMuted, textAlign: 'center' }}>
          {[t('reading.timer.todayMinutes', { count: today }), audio ? null : t('reading.timer.todayGoal', { percent: goalPercent }), streak > 0 ? t('reading.timer.streakShort', { count: streak }) : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>

        {error ? (
          <Text variant="caption" style={{ color: C.danger }}>
            {error}
          </Text>
        ) : null}

        <View style={{ gap: 4 }}>
          {entry && entry.reading_status !== 'finished' ? (
            <Button
              title={t('reading.finishBook')}
              icon="checkmark-circle-outline"
              variant={total && clamped >= total ? 'primary' : 'secondary'}
              block
              disabled={updateProgress.isPending}
              onPress={() => void finish()}
            />
          ) : null}
          <Button
            title={t('common.save')}
            variant={entry && entry.reading_status !== 'finished' && total && clamped >= total ? 'secondary' : 'primary'}
            block
            loading={updateProgress.isPending}
            onPress={() => void save()}
          />
          <Pressable onPress={() => clearSession()} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 12 }}>
            <Text variant="body" style={{ color: C.textMuted }}>
              {t('reading.timer.later')}
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, width: '100%', maxWidth: 500, alignSelf: 'center' },
  pillWrap: { flex: 1, alignItems: 'center', minWidth: 0 },
  closeButton: { width: 40, height: 40, borderRadius: 20, borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  goalNote: { position: 'absolute', alignSelf: 'center', borderRadius: 99, paddingVertical: 8, paddingHorizontal: 16, zIndex: 5 },
  pausedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 99, paddingVertical: 5, paddingHorizontal: 12, marginTop: 16 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 99, paddingVertical: 6, paddingLeft: 8, paddingRight: 14 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, width: '100%', maxWidth: 500, alignSelf: 'center' },
  action: { flexBasis: 0, minWidth: 0, height: 56, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  doneColumn: { width: '100%', maxWidth: 460, gap: 20 },
  pagePanel: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 14 },
  pageField: { borderWidth: 2, borderRadius: 16, paddingVertical: 12, alignItems: 'center' },
  // width 100% keeps the field inside its box (a web <input> is otherwise as wide as 20 characters of this size);
  // no outline, because the page field has its own green border.
  pageInput: { width: '100%', fontSize: 52, lineHeight: 58, fontWeight: '800', letterSpacing: -1, textAlign: 'center', padding: 0, fontVariant: ['tabular-nums'], outlineStyle: 'none' } as never,
  track: { height: 8, borderRadius: 99, overflow: 'hidden' },
});
