import Ionicons from '@/components/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/BookCover';
import { YearBanner } from '@/components/YearBanner';
import { useYearSeen } from '@/features/yearReview/seen';
import { reviewYearToOffer } from '@/lib/yearInReview';
import { PillButton, ReaderRow } from '@/components/ReaderRow';
import { Avatar } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { plannedForYear } from '@/lib/plannedYear';
import { useCoReading } from '@/features/partners/useCoReading';
import { readerIsReading, useCoInvites, useFriendRequests, useFriends, useReadersNow } from '@/lib/queries/partners';
import { ProgressRing } from '@/components/ProgressRing';
import { Button, ScreenSkeleton, Sheet, Text, TextField } from '@/components/ui';
import { goToTab } from '@/features/tabs/activeTab';
import { scrollTopReporter } from '@/features/refresh/appRefresh';
import { useMinutesLog } from '@/features/reading/readingMinutes';
import { useDailyGoal, setDailyGoal } from '@/features/reading/readingGoal';
import { minutesToday } from '@/features/reading/readingMinutesCalc';
import { useStreak } from '@/features/reading/useStreak';
import { goalRemainingSeconds, overtimeSeconds, useNow, useReadingSession } from '@/features/reading/readingTimer';
import { formatAuthors } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLibrary } from '@/lib/queries/library';
import { computeReadingStats } from '@/lib/readingStats';
import { useYearlyGoal } from '@/features/reading/yearlyGoal';
import { YearGoalSheet } from '@/components/YearGoalSheet';
import { ProgressSheet } from '@/components/ProgressSheet';
import { useLayout, useTheme } from '@/theme';
import type { LibraryEntry } from '@/types/database';

const COLUMN_MAX_WIDTH = 520;

/**
 * Books currently being read: the newest one is a large "spotlight" (cover,
 * one big percentage, one bar, one primary button), any others are compact
 * rows beneath it.
 *
 * No new query — reuses useLibrary() (already loads the whole library into
 * cache) filtered client-side, the same "small enough to hold in cache"
 * reasoning useLibrary() itself is built on.
 */
export default function ReadingTrackerScreen() {
  const theme = useTheme();
  const { maxContentWidth, pagePadding } = useLayout();
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data: library, isPending } = useLibrary();
  const [activeEntry, setActiveEntry] = useState<LibraryEntry | null>(null);

  // date_started rather than updated_at: it's always set the moment a copy
  // enters 'reading' and moves whenever a reader picks a book back up — so the
  // freshest date_started is a reliable "what am I reading right now" signal.
  const inProgress = useMemo(
    () =>
      (library ?? [])
        .filter((entry) => entry.reading_status === 'reading')
        .sort((a, b) => (b.date_started ?? '').localeCompare(a.date_started ?? '')),
    [library]
  );
  const finished = useMemo(
    () =>
      (library ?? [])
        .filter((entry) => entry.reading_status === 'finished')
        .sort((a, b) => (b.date_finished ?? '').localeCompare(a.date_finished ?? '')),
    [library]
  );
  const finishedThisYear = useMemo(() => computeReadingStats(library ?? []).finished.year, [library]);
  // The covers on the yearly-goal tile: what was finished this year (oldest first), then the books planned for it.
  const finishedYearEntries = useMemo(
    () => [...finished].filter((entry) => entry.date_finished && new Date(entry.date_finished).getFullYear() === new Date().getFullYear()).reverse(),
    [finished]
  );
  const plannedEntries = useMemo(() => plannedForYear(library ?? [], new Date().getFullYear()), [library]);
  const reportScrollTop = useMemo(() => scrollTopReporter('index'), []);
  // The year-in-review card sits on top of this tab until it has been watched; after that it lives only on the stats page.
  const offerYear = useMemo(() => reviewYearToOffer(library ?? []), [library]);
  const yearSeen = useYearSeen(offerYear);
  const showYear = offerYear != null && !yearSeen;

  if (isPending) return <ScreenSkeleton />;

  const year = new Date().getFullYear();

  return (
    <View style={[styles.fill, styles.center, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      <View style={[styles.fill, { width: '100%', maxWidth: maxContentWidth }]}>
        <FlatList
          data={[]}
          showsVerticalScrollIndicator={false}
          renderItem={() => null}
          onScroll={reportScrollTop}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: pagePadding, paddingTop: theme.spacing.md, paddingBottom: theme.spacing['2xl'] }}
          ListHeaderComponent={
            <View style={[styles.column, { gap: theme.spacing.lg }]}>
              <View>
                <View style={styles.header}>
                  <Greeting />
                  <StreakPill />
                  <PeopleButton />
                  <Pressable
                    onPress={() => router.push('/reading/stats')}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t('reading.statsTitle')}
                    style={({ pressed }) => [styles.iconButton, { backgroundColor: theme.colors.surfaceRaised, borderColor: theme.colors.border }, pressed && { opacity: 0.6 }]}
                  >
                    <Ionicons name="stats-chart-outline" size={20} color={theme.colors.text} />
                  </Pressable>
                </View>
                <View style={{ alignItems: 'flex-start', marginTop: theme.spacing.sm }}>
                  <ReadersNowPill />
                </View>
              </View>

              {showYear ? <YearBanner year={offerYear} /> : null}
              <CoInviteCards />

              {inProgress.length > 0 ? <HeroCarousel entries={inProgress} onUpdate={setActiveEntry} /> : <EmptyHero onPick={() => goToTab('library')} />}

              <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
                <DailyGoalTile />
                <StreakTile />
              </View>
              <YearGoalTile done={finishedThisYear} year={year} finished={finishedYearEntries} planned={plannedEntries} />

              <FinishedShelf entries={finished} />
              <FriendsNow />
            </View>
          }
        />
      </View>

      <ProgressSheet visible={activeEntry !== null} onClose={() => setActiveEntry(null)} entry={activeEntry} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, flexGrow: 1 },
  center: { alignItems: 'center' },
  column: { width: '100%', maxWidth: COLUMN_MAX_WIDTH, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  goal: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, marginTop: 4 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 3 },
  iconButton: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});

const GOAL_PRESETS = [15, 30, 45];

/** Pick a daily goal from a few presets or type any number of minutes. */
function GoalSheet({ visible, onClose, goal }: { visible: boolean; onClose: () => void; goal: number }) {
  const theme = useTheme();
  const { t } = useI18n();
  const [text, setText] = useState(String(goal));

  useEffect(() => {
    if (visible) setText(String(goal));
  }, [visible, goal]);

  const value = Number(text);
  const valid = Number.isFinite(value) && value >= 1;

  function save() {
    if (!valid) return;
    setDailyGoal(value);
    onClose();
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('reading.goal.title')}>
      <Text variant="body" color="textMuted">
        {t('reading.goal.hint')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.md }}>
        {GOAL_PRESETS.map((minutes) => {
          const selected = Number(text) === minutes;
          return (
            <Pressable
              key={minutes}
              onPress={() => setText(String(minutes))}
              accessibilityRole="button"
              style={({ pressed }) => [
                {
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                  borderRadius: theme.radius.pill,
                  backgroundColor: selected ? theme.colors.primary : theme.colors.primarySoft,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text variant="label" style={{ color: selected ? theme.colors.textInverted : theme.colors.primaryOnSoft, fontWeight: '700' }}>
                {minutes}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TextField
        containerStyle={{ marginTop: theme.spacing.md }}
        label={t('reading.goal.custom')}
        value={text}
        onChangeText={(next) => setText(next.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={3}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <Button title={t('common.save')} block disabled={!valid} onPress={save} style={{ marginTop: theme.spacing.md }} />
    </Sheet>
  );
}

/** "● 128 kishi o‘qiyapti": the anonymous number of people with a running timer; opens Kitobxonlar. */
function ReadersNowPill() {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { data } = useReadersNow();
  if (!data) return null;
  return (
    <Pressable
      onPress={() => router.push('/readers')}
      accessibilityRole="button"
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.pill, paddingVertical: 5, paddingLeft: 10, paddingRight: 12 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.success }} />
      <Text variant="caption" style={{ color: theme.colors.primaryOnSoft, fontWeight: '700' }}>
        {t('readers.livePill', { count: data })}
      </Text>
    </Pressable>
  );
}

/** The round button to Kitobxonlar, with a dot when a friend request or invitation is waiting. */
function PeopleButton() {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { data: requests } = useFriendRequests();
  const { data: invites } = useCoInvites();
  const waiting = (requests ?? []).some((request) => request.direction === 'incoming') || (invites ?? []).length > 0;
  return (
    <Pressable
      onPress={() => router.push('/readers')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('readers.title')}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: theme.colors.surfaceRaised, borderColor: theme.colors.border, marginRight: 8 },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Ionicons name="people-outline" size={20} color={theme.colors.text} />
      {waiting ? <View style={{ position: 'absolute', right: 6, top: 6, width: 9, height: 9, borderRadius: 5, backgroundColor: theme.colors.danger }} /> : null}
    </Pressable>
  );
}

/** Invitations to read together. No book is shown: everyone reads their own. */
function CoInviteCards() {
  const theme = useTheme();
  const { t } = useI18n();
  const { data } = useCoInvites();
  const coReading = useCoReading();
  const [hidden, setHidden] = useState<string[]>([]);
  const invites = (data ?? []).filter((invite) => !hidden.includes(invite.session_id)).slice(0, 2);
  if (invites.length === 0) return null;

  return (
    <View style={{ gap: theme.spacing.sm, marginBottom: theme.spacing.sm }}>
      {invites.map((invite) => (
        <Block key={invite.session_id} bg="#2358C4" glowA="#5B8FF0" radius={theme.radius.xl} padding={theme.spacing.lg} style={{ gap: theme.spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
            <Avatar uri={invite.host_avatar} name={invite.host_name} size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 17, lineHeight: 21, fontWeight: '800', color: '#FFFFFF' }}>{t('readers.inviteCard.title', { name: invite.host_name })}</Text>
              <Text variant="caption" style={{ color: 'rgba(255,255,255,0.88)' }}>
                {t('readers.inviteCard.sub', { minutes: Math.round(invite.duration_sec / 60) })}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
            <Pressable
              disabled={coReading.busy}
              onPress={() => void coReading.acceptInvite(invite.session_id)}
              accessibilityRole="button"
              style={({ pressed }) => [{ flex: 1.3, height: 46, borderRadius: 99, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }, (pressed || coReading.busy) && { opacity: 0.7 }]}
            >
              <Text variant="bodyStrong" style={{ color: '#1B3F96', fontWeight: '800' }}>
                {t('readers.join')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setHidden((current) => [...current, invite.session_id])}
              accessibilityRole="button"
              style={({ pressed }) => [{ flex: 1, height: 46, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.7 }]}
            >
              <Text variant="bodyStrong" style={{ color: '#FFFFFF', fontWeight: '800' }}>
                {t('readers.inviteCard.later')}
              </Text>
            </Pressable>
          </View>
        </Block>
      ))}
    </View>
  );
}

/** Friends reading or online right now (up to three); "Hammasi" opens Kitobxonlar. */
function FriendsNow() {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { data } = useFriends();
  const coReading = useCoReading();
  const now = useNow(1000);
  const list = (data ?? [])
    .filter((reader) => reader.is_online)
    .sort((a, b) => Number(readerIsReading(b, now)) - Number(readerIsReading(a, now)))
    .slice(0, 3);
  if (list.length === 0) return null;

  return (
    <View style={{ marginTop: theme.spacing.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
        <Text variant="micro" color="textSubtle" style={{ letterSpacing: 0.8 }}>
          {t('readers.friendsNow').toUpperCase()}
        </Text>
        <Pressable onPress={() => router.push('/readers')} hitSlop={8} accessibilityRole="button">
          <Text variant="label" color="primary">
            {t('readers.seeAll')}
          </Text>
        </Pressable>
      </View>
      {list.map((reader) => (
        <ReaderRow
          key={reader.user_id}
          reader={reader}
          now={now}
          action={
            readerIsReading(reader, now) ? (
              <PillButton label={t('readers.join')} tone="soft" disabled={coReading.busy} onPress={() => void coReading.joinFriend(reader.user_id)} />
            ) : undefined
          }
          onPress={() => router.push('/readers')}
        />
      ))}
    </View>
  );
}

/** The copy's own page count, if known. */
function effectiveTotal(entry: LibraryEntry): number | null {
  return entry.page_count;
}

/** Progress as a 0-100 whole number, page-based when a total is known, else the legacy percent field. */
function effectivePercent(entry: LibraryEntry): number | null {
  const total = effectiveTotal(entry);
  if (total && entry.current_page) return Math.round((entry.current_page / total) * 100);
  return entry.progress_percent;
}

// ---- The look: the saturated colours of the landing page and the year story ------------------------------------------
const HERO_BG = '#17493B';
const GOLD = '#E2C37C';
const INK_ON_GOLD = '#2A2108';
const GOAL_BG = '#5A3FC4';
const STREAK_BG = '#E5602A';
const YEAR_BG = '#1B4F40';
const SPINE_COLORS = ['#2B6E58', '#D99A2B', '#33607F', '#7A3E9B', '#B5493A', '#4C8A3C', '#6F5F52', '#1F5B73'];
function hashText(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return hash;
}


/** A saturated block with two soft circles of colour behind its content, the way the landing page's tiles look. */
function Block({ bg, glowA, glowB, radius, padding, onPress, label, children, style }: {
  bg: string;
  glowA?: string;
  glowB?: string;
  radius: number;
  padding: number;
  onPress?: () => void;
  label?: string;
  children: React.ReactNode;
  style?: object;
}) {
  const body = (
    <View style={[{ backgroundColor: bg, borderRadius: radius, padding, overflow: 'hidden' }, style]}>
      {glowA ? <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -60, width: 190, height: 190, borderRadius: 95, backgroundColor: glowA, opacity: 0.4 }} /> : null}
      {glowB ? <View pointerEvents="none" style={{ position: 'absolute', left: -60, bottom: -80, width: 170, height: 170, borderRadius: 85, backgroundColor: glowB, opacity: 0.22 }} /> : null}
      {children}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.88 }]}>
      {body}
    </Pressable>
  );
}

/** "Good evening" and the reader's first name. */
function Greeting() {
  const theme = useTheme();
  const { t } = useI18n();
  const { profile, user } = useAuth();
  const hour = new Date().getHours();
  const part = hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const name = (profile?.display_name?.trim() || user?.email?.split('@')[0] || '').split(' ')[0];
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text variant="label" color="textMuted">
        {t(`reading.greeting.${part}`)}
      </Text>
      {name ? (
        <Text numberOfLines={1} style={{ fontSize: 26, lineHeight: 31, fontWeight: '800', letterSpacing: -0.5, color: theme.colors.text }}>
          {name}
        </Text>
      ) : (
        <Text variant="display" numberOfLines={1}>
          {t('reading.title')}
        </Text>
      )}
    </View>
  );
}

/** The reading streak, as an orange flame pill in the header. Hidden until there is one. */
function StreakPill() {
  const { t } = useI18n();
  const router = useRouter();
  const { current: streak } = useStreak();
  if (streak <= 0) return null;
  return (
    <Pressable
      onPress={() => router.push('/reading/stats')}
      accessibilityRole="button"
      accessibilityLabel={t('reading.streakDays', { count: streak })}
      style={({ pressed }) => [styles.streak, { backgroundColor: STREAK_BG, borderRadius: 99, paddingVertical: 8, paddingHorizontal: 13, marginRight: 8 }, pressed && { opacity: 0.8 }]}
    >
      <Ionicons name="flame" size={16} color="#FFFFFF" />
      <Text variant="label" style={{ color: '#FFFFFF', fontWeight: '800' }}>
        {streak}
      </Text>
    </Pressable>
  );
}

/**
 * The book being read, big: tilted cover, title, a gold progress bar and one gold "Read" button. With several books
 * the cards are pages you swipe through, with dots underneath.
 */
function HeroCarousel({ entries, onUpdate }: { entries: LibraryEntry[]; onUpdate: (entry: LibraryEntry) => void }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(0);
  const index = Math.min(active, entries.length - 1);

  // A book finished or removed while the row is on a later one.
  useEffect(() => {
    if (active > entries.length - 1) setActive(Math.max(0, entries.length - 1));
  }, [active, entries.length]);

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(event) => {
            const next = Math.max(0, Math.min(entries.length - 1, Math.round(event.nativeEvent.contentOffset.x / width)));
            if (next !== active) setActive(next);
          }}
        >
          {entries.map((entry) => (
            <View key={entry.id} style={{ width }}>
              <HeroCard entry={entry} onUpdate={onUpdate} />
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={{ height: 260 }} />
      )}
      {entries.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: theme.spacing.md }}>
          {entries.map((entry, i) => (
            <View key={entry.id} style={{ height: 7, width: i === index ? 20 : 7, borderRadius: 4, backgroundColor: i === index ? theme.colors.text : theme.colors.borderStrong }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function HeroCard({ entry, onUpdate }: { entry: LibraryEntry; onUpdate: (entry: LibraryEntry) => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const percent = effectivePercent(entry);
  const clamped = percent == null ? null : Math.max(0, Math.min(100, percent));
  const total = effectiveTotal(entry);

  return (
    <Block bg={HERO_BG} glowA="#5FB892" glowB={GOLD} radius={theme.radius.xl + 4} padding={theme.spacing.lg}>
      <Pressable onPress={() => router.push(`/book/${entry.id}`)} accessibilityRole="button" accessibilityLabel={entry.title} style={{ flexDirection: 'row', gap: theme.spacing.lg, alignItems: 'center' }}>
        <View style={{ width: 108, marginLeft: 4, borderRadius: theme.radius.md, transform: [{ rotate: '-3deg' }], ...theme.shadow.raised, shadowOpacity: 0.45, shadowRadius: 18 }}>
          <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={108} radius={theme.radius.md} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="micro" style={{ color: GOLD, letterSpacing: 1.6, fontWeight: '800' }}>
            {t('reading.nowReading').toUpperCase()}
          </Text>
          <Text numberOfLines={3} style={{ fontSize: 23, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4, color: '#FFFFFF', marginTop: 4 }}>
            {entry.title}
          </Text>
          {entry.authors.length > 0 ? (
            <Text variant="caption" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>
              {formatAuthors(entry.authors)}
            </Text>
          ) : null}
          {clamped != null ? (
            <View style={{ marginTop: theme.spacing.md }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: clamped }}>
              <View style={{ height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${clamped}%`, borderRadius: 5, backgroundColor: GOLD }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
                <Text variant="caption" style={{ color: 'rgba(255,255,255,0.8)', fontWeight: '700' }}>{`${clamped}%`}</Text>
                {total && entry.current_page ? (
                  <Text variant="caption" style={{ color: 'rgba(255,255,255,0.8)' }}>{`${entry.current_page} / ${total}`}</Text>
                ) : null}
              </View>
            </View>
          ) : (
            <Text variant="caption" style={{ color: 'rgba(255,255,255,0.75)', marginTop: theme.spacing.md }}>
              {t('book.progressEmpty')}
            </Text>
          )}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm + 2, marginTop: theme.spacing.lg }}>
        <ReadButton entry={entry} />
        <PillAction tone="ghost" icon="create-outline" label={t('reading.actionUpdate')} accessibilityLabel={t('reading.updateProgress')} onPress={() => onUpdate(entry)} />
      </View>
    </Block>
  );
}

/** Nothing being read: a green card with a little shelf and one way to pick a book. */
function EmptyHero({ onPick }: { onPick: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const spines = [
    { h: 58, color: '#2B6E58' },
    { h: 78, color: '#D99A2B' },
    { h: 52, color: '#33607F' },
    { h: 72, color: '#9B6FD0' },
  ];
  return (
    <Block bg={HERO_BG} glowA="#5FB892" glowB={GOLD} radius={theme.radius.xl + 4} padding={theme.spacing.xl} style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, borderBottomWidth: 7, borderBottomColor: '#B98A55', paddingHorizontal: 6, marginBottom: theme.spacing.lg }}>
        {spines.map((spine, i) => (
          <View key={i} style={{ width: 26, height: spine.h, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: spine.color }} />
        ))}
      </View>
      <Text style={{ fontSize: 27, lineHeight: 30, fontWeight: '800', letterSpacing: -0.5, color: '#FFFFFF', textAlign: 'center' }}>{t('reading.pickTitle')}</Text>
      <Text variant="body" style={{ color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginTop: 8, marginBottom: theme.spacing.lg }}>
        {t('reading.emptyBodyPick')}
      </Text>
      <Pressable onPress={onPick} accessibilityRole="button" style={({ pressed }) => [{ alignSelf: 'stretch', height: 54, borderRadius: 99, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.85 }]}>
        <Text variant="bodyStrong" style={{ color: INK_ON_GOLD, fontWeight: '800' }}>
          {t('reading.pickBook')}
        </Text>
      </Pressable>
    </Block>
  );
}

/** One of the two wide pill buttons under the active book: gold for the main action, a glassy outline for the other. */
function PillAction({ icon, label, accessibilityLabel, onPress, tone = 'gold' }: { icon: keyof typeof Ionicons.glyphMap; label: string; accessibilityLabel?: string; onPress: () => void; tone?: 'gold' | 'ghost' }) {
  const gold = tone === 'gold';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        {
          flex: gold ? 1.4 : 1,
          minWidth: 0,
          height: 54,
          borderRadius: 99,
          backgroundColor: gold ? GOLD : 'rgba(255,255,255,0.15)',
          borderWidth: gold ? 0 : 1.5,
          borderColor: 'rgba(255,255,255,0.28)',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Ionicons name={icon} size={20} color={gold ? INK_ON_GOLD : '#FFFFFF'} />
      <Text variant="bodyStrong" numberOfLines={1} style={{ color: gold ? INK_ON_GOLD : '#FFFFFF', fontWeight: '800' }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** "Mutolaa" opens the timer for 30 minutes. While a session runs it shows the time left and returns to it. */
function ReadButton({ entry }: { entry: LibraryEntry }) {
  const { t } = useI18n();
  const router = useRouter();
  const session = useReadingSession();
  const now = useNow(1000);
  const clockText = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  // Before the goal the time left; after it the extra time read, like the timer screen.
  const left = session ? goalRemainingSeconds(session, now) : 0;
  const over = session ? overtimeSeconds(session, now) : 0;
  const time = left > 0 ? clockText(left) : `+${clockText(over)}`;

  return (
    <PillAction
      icon="timer-outline"
      label={session ? `${t('reading.actionRead')} · ${time}` : t('reading.actionRead')}
      accessibilityLabel={session ? t('reading.timer.banner', { time }) : t('reading.timer.start')}
      onPress={() => router.push(session ? '/reading/timer' : { pathname: '/reading/timer', params: { entryId: entry.id } })}
    />
  );
}

/** Today's minutes against the daily goal as a ring, on a purple tile. Tapping it changes the goal. */
function DailyGoalTile() {
  const theme = useTheme();
  const { t } = useI18n();
  const log = useMinutesLog();
  const goal = useDailyGoal();
  const done = minutesToday(log);
  const [editing, setEditing] = useState(false);

  return (
    <>
      <Block bg={GOAL_BG} glowA="#8E74F0" radius={theme.radius.xl} padding={theme.spacing.lg} onPress={() => setEditing(true)} label={t('reading.dailyGoal.settings')} style={{ minHeight: 168, justifyContent: 'space-between' }}>
        <View>
          <Text style={{ fontSize: 17, lineHeight: 21, fontWeight: '800', color: '#FFFFFF' }}>{t('reading.dailyGoal.title')}</Text>
          <Text variant="caption" style={{ color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>
            {done >= goal ? t('reading.dailyGoal.done') : t('reading.dailyGoal.left', { count: goal - done })}
          </Text>
        </View>
        <View style={{ alignSelf: 'flex-start' }}>
          <ProgressRing size={76} progress={done / goal} color="#FFE08A" trackColor="rgba(255,255,255,0.25)" thickness={9} segments={36}>
            <Text style={{ fontSize: 19, lineHeight: 21, fontWeight: '800', color: '#FFFFFF' }}>{Math.min(done, 999)}</Text>
            <Text style={{ fontSize: 9, lineHeight: 11, fontWeight: '600', color: '#FFFFFF', opacity: 0.8 }}>{`/${goal}`}</Text>
          </ProgressRing>
        </View>
      </Block>
      <GoalSheet visible={editing} onClose={() => setEditing(false)} goal={goal} />
    </>
  );
}

/** The streak on an orange tile: the last two weeks as a grid of days, the days of the current streak lit. */
function StreakTile() {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { current, longest } = useStreak();
  const lit = Math.min(14, current);

  return (
    <Block bg={STREAK_BG} glowA="#FFB067" radius={theme.radius.xl} padding={theme.spacing.lg} onPress={() => router.push('/reading/stats')} label={t('reading.streakTile')} style={{ minHeight: 168, justifyContent: 'space-between' }}>
      <View>
        <Text style={{ fontSize: 17, lineHeight: 21, fontWeight: '800', color: '#FFFFFF' }}>{t('reading.streakTile')}</Text>
        <Text variant="caption" style={{ color: 'rgba(255,255,255,0.88)', marginTop: 2 }}>
          {t('reading.streakBest', { count: longest })}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        {Array.from({ length: 14 }, (_, i) => (
          <View key={i} style={{ width: 17, height: 17, borderRadius: 6, backgroundColor: i >= 14 - lit ? '#FFE08A' : 'rgba(255,255,255,0.3)' }} />
        ))}
      </View>
    </Block>
  );
}

/**
 * Books finished this year against the yearly goal, on a wide green tile: the finished covers, then the books planned for
 * the year dimmed, and the progress bar. Tapping opens the page with every slot (or asks for a goal first).
 */
function YearGoalTile({ done, year, finished, planned }: { done: number; year: number; finished: LibraryEntry[]; planned: LibraryEntry[] }) {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const goal = useYearlyGoal(year);
  const [editing, setEditing] = useState(false);
  const plannedShown = planned.slice(0, 3);
  const finishedShown = finished.slice(-(8 - plannedShown.length));
  // Small covers: the real picture when there is one, otherwise a plain coloured spine (a title would be unreadable at this size).
  const cover = (entry: LibraryEntry, dim: boolean) => (
    <View key={entry.id} style={dim ? { opacity: 0.4 } : undefined}>
      {entry.cover_url ? (
        <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={28} radius={3} />
      ) : (
        <View style={{ width: 28, height: 42, borderRadius: 3, backgroundColor: SPINE_COLORS[hashText(entry.title) % SPINE_COLORS.length] }} />
      )}
      {dim ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 3, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.8)' }} /> : null}
    </View>
  );

  return (
    <>
      <Block
        bg={YEAR_BG}
        glowA="#5FB892"
        glowB={GOLD}
        radius={theme.radius.xl}
        padding={theme.spacing.lg}
        onPress={() => (goal == null ? setEditing(true) : router.push('/reading/yearly-goal'))}
        label={t('reading.yearGoal.title', { year })}
        style={{ gap: theme.spacing.md }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
          {goal != null ? (
            <Text style={{ fontSize: 36, lineHeight: 40, fontWeight: '800', color: '#F2DFA6' }}>
              {done}
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#F2DFA6', opacity: 0.7 }}>{` / ${goal}`}</Text>
            </Text>
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 17, lineHeight: 21, fontWeight: '800', color: '#FFFFFF' }}>{t('reading.yearGoal.title', { year })}</Text>
            <Text variant="caption" style={{ color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>
              {goal == null
                ? t('reading.yearGoal.setPrompt')
                : `${done >= goal ? t('reading.yearGoal.reached') : t('reading.yearGoal.left', { count: goal - done })}${planned.length > 0 ? ` · ${t('reading.yearGoal.planned', { count: planned.length })}` : ''}`}
            </Text>
          </View>
        </View>
        {goal != null && finishedShown.length + plannedShown.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {finishedShown.map((entry) => cover(entry, false))}
            {plannedShown.map((entry) => cover(entry, true))}
          </View>
        ) : null}
        {goal != null ? (
          <View style={{ height: 8, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${Math.min(100, (done / goal) * 100)}%`, borderRadius: 5, backgroundColor: '#EBCB7F' }} />
          </View>
        ) : null}
      </Block>
      <YearGoalSheet visible={editing} onClose={() => setEditing(false)} year={year} goal={goal} />
    </>
  );
}

/** The latest finished books as a row of covers, each with a round tick. */
function FinishedShelf({ entries }: { entries: LibraryEntry[] }) {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { pagePadding } = useLayout();
  if (entries.length === 0) return null;

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: theme.spacing.sm }}>
        <Text variant="heading">{`${t('status.finished')} (${entries.length})`}</Text>
        <Pressable onPress={() => router.push('/reading/finished')} hitSlop={8} accessibilityRole="button">
          <Text variant="label" color="primary">
            {t('readers.seeAll')}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -pagePadding }}
        contentContainerStyle={{ paddingHorizontal: pagePadding, paddingVertical: 6, gap: theme.spacing.md }}
      >
        {entries.slice(0, 12).map((entry) => (
          <Pressable key={entry.id} onPress={() => router.push(`/book/${entry.id}`)} accessibilityRole="button" accessibilityLabel={entry.title} style={({ pressed }) => [{ width: 88 }, pressed && { opacity: 0.7 }]}>
            <View style={{ borderRadius: theme.radius.sm, ...theme.shadow.raised }}>
              <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={88} radius={theme.radius.sm} />
              <View style={{ position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="checkmark" size={14} color={theme.colors.textInverted} />
              </View>
            </View>
            <Text variant="caption" numberOfLines={2} style={{ fontWeight: '600', marginTop: 6 }}>
              {entry.title}
            </Text>
            {entry.authors.length > 0 ? (
              <Text variant="micro" color="textSubtle" numberOfLines={1}>
                {formatAuthors(entry.authors)}
              </Text>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
