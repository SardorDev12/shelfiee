import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_RATING } from '@/components/ui/Rating';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dismissCelebration, useCelebratedBook } from '@/features/reading/celebration';
import { useYearlyGoal } from '@/features/reading/yearlyGoal';
import { useI18n } from '@/lib/i18n';
import { useLibrary, useUpdateReadingProgress } from '@/lib/queries/library';
import { USE_NATIVE_DRIVER } from '@/lib/nativeDriver';

import { BookCover } from './BookCover';
import Ionicons from './Ionicons';
import { Text } from './ui';

/** The whole moment is one clock of this many seconds; every part is a slice of it. */
const TOTAL = 3.2;
const CONFETTI_COUNT = 46;
const CONFETTI_COLORS = ['#E2C37C', '#5FB892', '#FFE08A', '#F4793F', '#9FC0FF', '#EE4B5A', '#FFFFFF'];
const GOLD = '#E2C37C';
const COVER_WIDTH = 150;

/** Days between start and finish, at least 1, or null when the start is not known. */
function daysTaken(started: string | null, finished: string | null): number | null {
  if (!started || !finished) return null;
  const days = Math.round((new Date(finished).getTime() - new Date(started).getTime()) / 86_400_000);
  return Number.isFinite(days) && days >= 0 ? Math.max(1, days) : null;
}

/** 4210 → "4 210". */
const spaced = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/**
 * "You finished a book": a short full-screen moment, not a popup. The cover lands on a shelf with a burst of
 * confetti, what it took and where the year stands count in, then a star rating and Done. One clock drives it
 * all (about 3 seconds); a tap anywhere skips to the end, nothing closes by itself, and with reduced motion
 * everything simply appears. Mounted once in the root layout and driven by features/reading/celebration.ts.
 */
export function FinishCelebration() {
  const book = useCelebratedBook();
  if (!book) return null;
  return <Celebration key={book.id} book={book} />;
}

function Celebration({ book }: { book: { id: string; title: string; authors: string[] } }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const updateProgress = useUpdateReadingProgress();
  const { data: library } = useLibrary();
  const year = new Date().getFullYear();
  const goal = useYearlyGoal(year);

  const entry = library?.find((candidate) => candidate.id === book.id) ?? null;
  const finishedThisYear = (library ?? []).filter((candidate) => candidate.reading_status === 'finished' && candidate.date_finished?.startsWith(`${year}-`));
  const done = finishedThisYear.length;
  const days = entry ? daysTaken(entry.date_started, entry.date_finished) : null;
  const pages = entry?.page_count ?? null;
  const reached = goal != null && done >= goal && done - 1 < goal;

  const clock = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const [rating, setRating] = useState(DEFAULT_RATING);
  const [finished, setFinished] = useState(false);

  // Confetti: fixed angles, distances and spins per piece, so the burst is even and the same every time.
  const pieces = useMemo(
    () =>
      Array.from({ length: CONFETTI_COUNT }, (_, i) => {
        const angle = ((i * 137.5) % 360) * (Math.PI / 180);
        const spread = 110 + ((i * 53) % 190);
        return {
          dx: Math.cos(angle) * spread,
          dy: Math.sin(angle) * spread * 0.8 - 40,
          fall: 240 + ((i * 71) % 260),
          spin: ((i % 7) - 3) * 300,
          delay: 0.35 + ((i * 29) % 25) / 100,
          size: 6 + (i % 4) * 2,
          tall: i % 3 === 0,
          round: i % 2 === 0,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        };
      }),
    []
  );

  useEffect(() => {
    let cancelled = false;
    const finishNow = () => {
      clock.setValue(1);
      bar.setValue(1);
      setFinished(true);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          finishNow();
          return;
        }
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        Animated.timing(clock, { toValue: 1, duration: TOTAL * 1000, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start(({ finished: ok }) => ok && setFinished(true));
        Animated.timing(bar, { toValue: 1, duration: 1000, delay: 2100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      })
      .catch(() => finishNow());
    return () => {
      cancelled = true;
      clock.stopAnimation();
      bar.stopAnimation();
    };
  }, [clock, bar]);

  /** Jumps to the end state (tap anywhere while it plays). */
  function skip() {
    if (finished) return;
    clock.stopAnimation();
    bar.stopAnimation();
    clock.setValue(1);
    bar.setValue(1);
    setFinished(true);
  }

  // A slice of the clock: from `start` to `start + length` seconds.
  const at = (start: number, length: number) => ({ inputRange: [start / TOTAL, (start + length) / TOTAL], outputRange: [0, 1] as [number, number], extrapolate: 'clamp' as const });
  const rise = (start: number) => ({
    opacity: clock.interpolate(at(start, 0.5)),
    transform: [{ translateY: clock.interpolate({ inputRange: [start / TOTAL, (start + 0.5) / TOTAL], outputRange: [14, 0], extrapolate: 'clamp' }) }],
  });
  const norm = (s: number) => s / TOTAL;

  function rate(stars: number) {
    setRating(stars);
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    updateProgress.mutate({ userBookId: book.id, patch: { rating: stars } });
  }

  async function share() {
    try {
      await Share.share({ message: t('celebration.shareMessage', { title: book.title }) });
    } catch {
      // Sharing is optional.
    }
  }

  const stats: { value: string; label: string }[] = [];
  if (days != null) stats.push({ value: String(days), label: t('celebration.statDays') });
  if (pages != null) stats.push({ value: spaced(pages), label: t('celebration.statPages') });
  if (done > 0) stats.push({ value: `#${done}`, label: t('celebration.statBookOfYear', { year }) });

  const goalFrom = goal ? Math.max(0, (done - 1) / goal) : 0;
  const goalTo = goal ? Math.min(1, done / goal) : 0;
  const barWidth = bar.interpolate({ inputRange: [0, 1], outputRange: [`${goalFrom * 100}%`, `${goalTo * 100}%`] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismissCelebration} statusBarTranslucent>
      <Pressable style={styles.screen} onPress={skip} accessibilityLabel={t('celebration.title')}>
        <View pointerEvents="none" style={[styles.circle, { width: 420, height: 420, borderRadius: 210, right: -160, top: -170, backgroundColor: '#5FB892', opacity: 0.28 }]} />
        <View pointerEvents="none" style={[styles.circle, { width: 380, height: 380, borderRadius: 190, left: -170, bottom: -150, backgroundColor: GOLD, opacity: 0.18 }]} />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            { opacity: clock.interpolate({ inputRange: [norm(0.25), norm(1), 1], outputRange: [0, 1, 0.6], extrapolate: 'clamp' }), transform: [{ scale: clock.interpolate(at(0.25, 1)) }] },
          ]}
        />

        <ScrollView
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingTop: insets.top + 40, paddingBottom: insets.bottom + 20, paddingHorizontal: 22 }}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.Text style={{ color: GOLD, fontSize: 11, fontWeight: '800', letterSpacing: 2.4, opacity: clock.interpolate(at(0.1, 0.5)) }}>{t('celebration.kicker')}</Animated.Text>

          <View style={{ marginTop: 22, alignItems: 'center' }}>
            <Animated.View
              style={{
                opacity: clock.interpolate({ inputRange: [norm(0.25), norm(0.5)], outputRange: [0, 1], extrapolate: 'clamp' }),
                transform: [
                  { translateY: clock.interpolate({ inputRange: [norm(0.25), norm(0.8), norm(1.05)], outputRange: [-120, 14, 0], extrapolate: 'clamp' }) },
                  { scale: clock.interpolate({ inputRange: [norm(0.25), norm(0.8), norm(1.05)], outputRange: [1.25, 0.97, 1], extrapolate: 'clamp' }) },
                  { rotate: clock.interpolate({ inputRange: [norm(0.25), norm(0.8), norm(1.05)], outputRange: ['-8deg', '1.5deg', '0deg'], extrapolate: 'clamp' }) },
                ],
              }}
            >
              <View style={styles.coverShadow}>
                <BookCover uri={entry?.cover_url ?? null} title={book.title} authors={book.authors} width={COVER_WIDTH} radius={8} />
              </View>
              <Animated.View
                style={[styles.tick, { transform: [{ scale: clock.interpolate({ inputRange: [norm(1.0), norm(1.3), norm(1.5)], outputRange: [0, 1.2, 1], extrapolate: 'clamp' }) }] }]}
              >
                <Ionicons name="checkmark" size={24} color="#FFFFFF" />
              </Animated.View>
            </Animated.View>
            <Animated.View style={[styles.plank, { opacity: clock.interpolate(at(0.75, 0.4)) }]} />
          </View>

          <Animated.View style={[{ alignItems: 'center', marginTop: 22 }, rise(1.05)]}>
            <Text style={{ color: '#FFFFFF', fontSize: 30, lineHeight: 34, fontWeight: '800', letterSpacing: -0.9, textAlign: 'center' }}>{t('celebration.title')}</Text>
          </Animated.View>
          <Animated.View style={[{ marginTop: 4 }, rise(1.2)]}>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 300 }} numberOfLines={3}>
              {t('celebration.body', { title: book.title })}
            </Text>
          </Animated.View>

          {stats.length > 0 ? (
            <View style={{ flexDirection: 'row', gap: 8, width: '100%', marginTop: 18 }}>
              {stats.map((stat, index) => (
                <Animated.View key={stat.label} style={[styles.stat, rise(1.45 + index * 0.1)]}>
                  <Text style={{ color: '#FFFFFF', fontSize: 22, lineHeight: 26, fontWeight: '800' }}>{stat.value}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }} numberOfLines={1}>
                    {stat.label}
                  </Text>
                </Animated.View>
              ))}
            </View>
          ) : null}

          {goal != null ? (
            <Animated.View style={[styles.goal, rise(1.9)]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>{t('reading.yearGoal.heroTitle', { year })}</Text>
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>{reached ? `${done} / ${goal} · ${t('celebration.goalReached')}` : `${done} / ${goal}`}</Text>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
                <Animated.View style={{ height: '100%', borderRadius: 5, backgroundColor: '#FFE08A', width: barWidth }} />
              </View>
            </Animated.View>
          ) : null}

          <Animated.View style={[{ alignItems: 'center', marginTop: 16 }, rise(2.4)]}>
            <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12, marginBottom: 2 }}>{t('celebration.ratePrompt')}</Text>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} onPress={() => rate(star)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${star}`} style={{ padding: 2 }}>
                  <Ionicons name={star <= rating ? 'star' : 'star-outline'} size={34} color={star <= rating ? '#FFE08A' : 'rgba(255,255,255,0.45)'} />
                </Pressable>
              ))}
            </View>
          </Animated.View>

          <Animated.View style={[{ width: '100%', marginTop: 'auto', paddingTop: 18, gap: 4 }, rise(2.6)]}>
            <Pressable onPress={dismissCelebration} accessibilityRole="button" style={({ pressed }) => [styles.done, pressed && { opacity: 0.85 }]}>
              <Text style={{ color: '#2A2108', fontSize: 16, fontWeight: '800' }}>{t('common.done')}</Text>
            </Pressable>
            <Pressable onPress={share} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 10 }}>
              <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '700' }}>{t('celebration.share')}</Text>
            </Pressable>
          </Animated.View>
        </ScrollView>

        {/* Confetti: drawn over everything, out of the way of touches. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {pieces.map((piece, i) => {
            const start = piece.delay / TOTAL;
            const end = Math.min(1, start + 2.4 / TOTAL);
            const mid = start + (end - start) * 0.25;
            return (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 250,
                  width: piece.size,
                  height: piece.tall ? piece.size * 2.2 : piece.size,
                  borderRadius: piece.round ? piece.size / 2 : 2,
                  backgroundColor: piece.color,
                  opacity: clock.interpolate({ inputRange: [start, start + 0.02, mid, end], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                  transform: [
                    { translateX: clock.interpolate({ inputRange: [start, mid, end], outputRange: [0, piece.dx * 0.5, piece.dx], extrapolate: 'clamp' }) },
                    { translateY: clock.interpolate({ inputRange: [start, mid, end], outputRange: [0, piece.dy * 0.5, piece.dy + piece.fall], extrapolate: 'clamp' }) },
                    { rotate: clock.interpolate({ inputRange: [start, end], outputRange: ['0deg', `${piece.spin}deg`], extrapolate: 'clamp' }) },
                  ],
                }}
              />
            );
          })}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0F2F26' },
  circle: { position: 'absolute' },
  glow: { position: 'absolute', left: '50%', top: 150, width: 240, height: 240, marginLeft: -120, borderRadius: 120, backgroundColor: 'rgba(226,195,124,0.16)' },
  coverShadow: { shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 14 }, elevation: 12, borderRadius: 8 },
  tick: { position: 'absolute', right: -12, top: -12, width: 42, height: 42, borderRadius: 21, backgroundColor: '#1F7A5C', borderWidth: 3, borderColor: '#0F2F26', alignItems: 'center', justifyContent: 'center' },
  plank: { width: 210, height: 9, borderRadius: 3, backgroundColor: '#B88C52', borderTopWidth: 2, borderTopColor: '#D3AA6F', marginTop: -2 },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center' },
  goal: { width: '100%', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14 },
  done: { height: 52, borderRadius: 26, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
});
