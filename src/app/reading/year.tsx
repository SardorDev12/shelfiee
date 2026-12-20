import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Ionicons from '@/components/Ionicons';
import { buildSlides } from '@/components/yearReview/Slides';
import { buildSlideShare } from '@/components/yearReview/card';
import { ShareCard } from '@/components/yearReview/ShareCard';
import { VideoExportSheet } from '@/components/yearReview/VideoExportSheet';
import { VideoStage, type VideoStageHandle } from '@/components/yearReview/VideoStage';
import { shareYearImage } from '@/components/yearReview/shareImage';
import { Button, LoadingState, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMinutesLog } from '@/features/reading/readingMinutes';
import { markYearSeen } from '@/features/yearReview/seen';
import { useStoryMusic } from '@/features/yearReview/useStoryMusic';
import { useI18n } from '@/lib/i18n';
import { useLibrary } from '@/lib/queries/library';
import { useLibraryCategoryCounts } from '@/lib/queries/categories';
import { useReadingActivity, useReadingPagesLog } from '@/lib/queries/readingActivity';
import { useCategoryOptions } from '@/lib/queries/reference';
import { computeYearReview, defaultReviewYear } from '@/lib/yearInReview';
import { useLayout, useTheme } from '@/theme';

/**
 * "Your year in Shelfiee": a tappable story of the reader's year — books,
 * pages, time, busiest month, streaks, genres, author, records, best read and
 * a reader type — ending on a summary that can be shared. Tap the right side
 * for next, the left for back, hold to pause. It is all worked out on the phone
 * from data the app already has.
 */
export default function YearReviewScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { width, height, isWide } = useLayout();
  const { profile, user } = useAuth();
  const params = useLocalSearchParams<{ year?: string }>();
  const year = Number(params.year) || defaultReviewYear();

  const { data: library, isPending } = useLibrary();
  const { data: activityDates } = useReadingActivity();
  const { data: pagesLog } = useReadingPagesLog();
  const minutesLog = useMinutesLog();
  const categoryOptions = useCategoryOptions();

  const finishedIds = useMemo(
    () =>
      (library ?? [])
        .filter((entry) => entry.reading_status === 'finished' && entry.date_finished?.startsWith(`${year}-`))
        .map((entry) => entry.id),
    [library, year]
  );
  const { data: categoryCounts } = useLibraryCategoryCounts(finishedIds);

  const review = useMemo(
    () =>
      computeYearReview({
        library: library ?? [],
        year,
        pagesLog: pagesLog ?? [],
        activityDates: activityDates ?? [],
        minutesLog,
        categoryCounts: categoryCounts ?? {},
      }),
    [library, year, pagesLog, activityDates, minutesLog, categoryCounts]
  );
  const slides = useMemo(() => buildSlides(review), [review]);

  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const cardRef = useRef<View>(null);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const hasStory = !isPending && review.booksFinished > 0;
  // The music stays on through card changes and presses, but stops while the share sheet is up.
  const [sharing, setSharing] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const stageRef = useRef<VideoStageHandle>(null);
  const [copied, setCopied] = useState(false);
  const music = useStoryMusic({ enabled: hasStory, playing: !sharing && !videoOpen });

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/reading/stats');
  }, [router]);

  // One clock for the whole story: seconds since the current slide appeared.
  useEffect(() => {
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const dt = (now - last) / 1000;
      last = now;
      if (!pausedRef.current) setElapsed((value) => value + dt);
    }, 33);
    return () => clearInterval(timer);
  }, []);

  const slide = slides[Math.min(index, slides.length - 1)];

  // Reaching the summary counts as watched: the Reading tab stops showing the card.
  const atSummary = index >= slides.length - 1 && review.booksFinished > 0;
  useEffect(() => {
    if (atSummary) markYearSeen(year);
  }, [atSummary, year]);

  const goNext = useCallback(() => {
    setIndex((current) => Math.min(slides.length - 1, current + 1));
    setElapsed(0);
  }, [slides.length]);

  const goBack = useCallback(() => {
    if (elapsed > 1.2) setElapsed(0);
    else {
      setIndex((current) => Math.max(0, current - 1));
      setElapsed(0);
    }
  }, [elapsed]);

  // Moves on by itself when the slide's time is up (the summary stays).
  useEffect(() => {
    if (slide.duration != null && elapsed >= slide.duration && index < slides.length - 1) goNext();
  }, [elapsed, slide, index, slides.length, goNext]);


  // Desktop: arrow keys and Esc.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') goNext();
      else if (event.key === 'ArrowLeft') goBack();
      else if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goBack, close]);

  function replay() {
    setIndex(0);
    setElapsed(0);
  }

  // The current slide as a picture, together with the invite text. The story waits while the share sheet is open.
  function share() {
    setSharing(true);
    setPaused(true);
    void shareYearImage({ cardRef, card: slideCard, message: slideMessage, dialogTitle: t('yir.summary.title', { year: review.year }),
      onCopied: () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      },
    }).finally(() => {
      setSharing(false);
      setPaused(false);
    });
  }

  const storyWidth = Math.min(width, 440);
  const storyHeight = isWide ? Math.min(height - 32, 860) : height;
  const s = storyWidth / 390;
  const name = profile?.display_name?.trim() || user?.email?.split('@')[0] || 'Kitobxon';

  if (isPending) {
    return (
      <View style={[styles.fill, { backgroundColor: theme.colors.background }]}>
        <LoadingState />
      </View>
    );
  }

  if (review.booksFinished === 0) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: theme.colors.background, padding: 32, gap: 20 }]}>
        <Text variant="body" color="textMuted" style={{ textAlign: 'center' }}>
          {t('yir.empty')}
        </Text>
        <Button title={t('yir.close')} onPress={close} />
      </View>
    );
  }

  const categoryLabel = (id: string) => categoryOptions.find((option) => option.value === id)?.label ?? id;
  const isLast = index === slides.length - 1;
  const { card: slideCard, message: slideMessage } = buildSlideShare({ slideKey: slide.key, review, name, tr: t, locale, categoryLabel });

  return (
    <View style={[styles.fill, styles.center, { backgroundColor: '#000' }]}>
      <View style={{ width: storyWidth, height: storyHeight, borderRadius: isWide ? 28 : 0, overflow: 'hidden', backgroundColor: '#000' }}>
        {slide.render({
          review,
          t: elapsed,
          s,
          width: storyWidth,
          name,
          avatarUrl: profile?.avatar_url ?? null,
          locale,
          tr: t,
          categoryLabel,
          onShare: share,
          onReplay: replay,
          onClose: close,
          onVideo: () => {
            setPaused(true);
            setVideoOpen(true);
          },
        })}

        {/* Tap zones: the right side goes forward, the left side back; holding pauses.
            On the last slide they stop above the buttons. */}
        <View style={[StyleSheet.absoluteFill, { bottom: isLast ? 390 * s : 0, top: insets.top + 50 }]} pointerEvents="box-none">
          <View style={styles.zones}>
            <Pressable
              style={{ flex: 1 }}
              onPressIn={() => setPaused(true)}
              onPressOut={() => setPaused(false)}
              onLongPress={() => {}}
              delayLongPress={250}
              onPress={goBack}
              accessibilityLabel="‹"
            />
            <Pressable
              style={{ flex: 2.2 }}
              onPressIn={() => setPaused(true)}
              onPressOut={() => setPaused(false)}
              onLongPress={() => {}}
              delayLongPress={250}
              onPress={isLast ? undefined : goNext}
              accessibilityLabel="›"
            />
          </View>
        </View>

        {/* Progress segments and the close button. */}
        <View style={[styles.top, { paddingTop: insets.top + 10, paddingHorizontal: 14 * s }]} pointerEvents="box-none">
          <View style={styles.bars} pointerEvents="none">
            {slides.map((item, i) => {
              const fill = i < index ? 1 : i === index ? (item.duration ? Math.min(1, elapsed / item.duration) : 1) : 0;
              return (
                <View key={item.key} style={styles.bar}>
                  <View style={{ height: '100%', width: `${fill * 100}%`, backgroundColor: '#fff', borderRadius: 2 }} />
                </View>
              );
            })}
          </View>
          <View style={styles.closeRow}>
            {music.available ? (
              <Pressable onPress={music.toggleMuted} hitSlop={14} accessibilityRole="button" accessibilityLabel={t('yir.music')} accessibilityState={{ selected: !music.muted }} style={[styles.close, { marginRight: 10 }]}>
                <Ionicons name={music.muted ? 'volume-mute' : 'volume-high'} size={20} color="#fff" />
              </Pressable>
            ) : null}
            <Pressable onPress={close} hitSlop={14} accessibilityRole="button" accessibilityLabel={t('yir.close')} style={styles.close}>
              <Ionicons name="close" size={22} color="#fff" />
            </Pressable>
          </View>
        </View>

        {copied ? (
          <View style={[styles.shareRow, { top: insets.top + 64 }]} pointerEvents="none">
            <View style={styles.copiedTag}>
              <Text variant="caption" style={{ color: '#fff', fontWeight: '700' }}>
                {t('yir.share.copied')}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Share this slide: a pill at the bottom. The last slide has its own buttons. */}
        {isLast ? null : (
          <View style={[styles.shareRow, { bottom: insets.bottom + 22 }]} pointerEvents="box-none">
            <Pressable
              onPress={share}
              disabled={sharing}
              accessibilityRole="button"
              accessibilityLabel={t('yir.share')}
              style={({ pressed }) => [styles.sharePill, (pressed || sharing) && { opacity: 0.8 }]}
            >
              <Ionicons name="share-outline" size={18} color="#111" />
              <Text variant="label" style={{ color: '#111', fontWeight: '700' }}>
                {t('yir.share')}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
      {Platform.OS === 'web' ? null : <ShareCard ref={cardRef} card={slideCard} />}
      {videoOpen ? (
        <VideoStage ref={stageRef} slides={slides} review={review} name={name} avatarUrl={profile?.avatar_url ?? null} locale={locale} tr={t} categoryLabel={categoryLabel} />
      ) : null}
      <VideoExportSheet
        visible={videoOpen}
        onClose={() => {
          setVideoOpen(false);
          setPaused(false);
        }}
        stageRef={stageRef}
        review={review}
        avatarUrl={profile?.avatar_url ?? null}
        slideKeys={slides.map((item) => item.key)}
        shareMessage={slideMessage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  zones: { flex: 1, flexDirection: 'row' },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  closeRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  shareRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  sharePill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 26, paddingVertical: 12, borderRadius: 99, backgroundColor: '#fff' },
  copiedTag: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.6)' },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.28)', alignItems: 'center', justifyContent: 'center' },
});
