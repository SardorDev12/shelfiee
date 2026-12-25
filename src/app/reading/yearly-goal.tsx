import Ionicons from '@/components/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Block } from '@/components/Block';
import { ShareBooksSheet } from '@/components/booksShare/ShareBooksSheet';
import { ShareButton } from '@/components/booksShare/ShareButton';
import { BookCover } from '@/components/BookCover';
import { Shelf, SHELF_PADDING } from '@/components/Shelf';
import { YearGoalSheet } from '@/components/YearGoalSheet';
import { BackHeader, Button, Card, EmptyState, LoadingState, Screen, Text } from '@/components/ui';
import { useYearlyGoal } from '@/features/reading/yearlyGoal';
import { readingPercent } from '@/lib/format';
import { totalPages } from '@/lib/booksShare';
import { useI18n } from '@/lib/i18n';
import { plannedForYear } from '@/lib/plannedYear';
import { useLibrary } from '@/lib/queries/library';
import { useLayout, useTheme } from '@/theme';

/**
 * The year's book goal as a grid of slots: one per book to read, filled with
 * the cover of each book finished this year (oldest first), the next empty
 * slot outlined, the rest dashed.
 */
export default function YearlyGoalScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const { isWide } = useLayout();
  const year = new Date().getFullYear();
  const goal = useYearlyGoal(year);
  const { data: library, isPending } = useLibrary();
  const [editing, setEditing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);

  const finished = useMemo(
    () =>
      (library ?? [])
        .filter((entry) => entry.reading_status === 'finished' && entry.date_finished && new Date(entry.date_finished).getFullYear() === year)
        .sort((a, b) => (a.date_finished ?? '').localeCompare(b.date_finished ?? '')),
    [library, year]
  );

  const planned = useMemo(() => plannedForYear(library ?? [], year), [library, year]);

  const columns = isWide ? 6 : 4;
  const gap = 10;
  const slotWidth = gridWidth > 0 ? Math.floor((gridWidth - SHELF_PADDING * 2 - gap * (columns - 1)) / columns) : 0;
  const done = finished.length;
  // Past the goal every finished book still gets a slot, and so does every planned one, so they show up
  // (dimmed) even when the goal is already reached.
  const slots = Math.max(goal ?? 0, done + planned.length);
  const pagesRead = totalPages(finished);
  // Planned books follow the finished ones as dimmed covers.
  const plannedShown = planned.length;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <BackHeader size="page" label={t('reading.tabLabel')} />
      <Screen size="page" scroll>
        <View style={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.lg }}>
          {goal == null ? (
            <Text variant="display">{t('reading.yearGoal.heroTitle', { year })}</Text>
          ) : null}

          {isPending ? (
            <LoadingState />
          ) : goal == null ? (
            <>
              <EmptyState icon="flag-outline" title={t('reading.yearGoal.setPrompt')} body={t('reading.yearGoal.empty')} />
              <Button title={t('reading.yearGoal.setAction')} onPress={() => setEditing(true)} />
            </>
          ) : (
            <>
              <Block bg="#5A3FC4" glowA="#8F73F0" glowB="#E2C37C" radius={theme.radius.xl + 4} padding={theme.spacing.lg} style={{ gap: theme.spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
                  <Text style={{ flex: 1, color: '#FFFFFF', fontSize: 28, lineHeight: 32, fontWeight: '800', letterSpacing: -0.8 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {t('reading.yearGoal.heroTitle', { year })}
                  </Text>
                  {done > 0 ? <ShareButton onPress={() => setShareOpen(true)} /> : null}
                  <Pressable
                    onPress={() => setEditing(true)}
                    accessibilityRole="button"
                    accessibilityLabel={t('reading.yearGoal.edit')}
                    hitSlop={8}
                    style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}
                  >
                    <Ionicons name="create-outline" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 46, lineHeight: 50, fontWeight: '800', letterSpacing: -1.4 }}>
                    {done}
                    <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', opacity: 0.75, letterSpacing: 0 }}>{` / ${goal}`}</Text>
                  </Text>
                  {pagesRead > 0 ? (
                    <Text style={{ color: '#FFFFFF', fontSize: 46, lineHeight: 50, fontWeight: '800', letterSpacing: -1.4 }}>
                      {String(pagesRead).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}
                      <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', opacity: 0.75, letterSpacing: 0 }}>{` ${t('reading.statsPagesUnit')}`}</Text>
                    </Text>
                  ) : null}
                </View>
                <View style={{ height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
                  <View style={{ height: '100%', width: `${Math.min(100, (done / goal) * 100)}%`, borderRadius: 6, backgroundColor: '#FFE08A' }} />
                  {/* The planned books: a faint stretch after the finished ones. */}
                  {plannedShown > 0 && done < goal ? (
                    <View style={{ position: 'absolute', top: 0, bottom: 0, left: `${Math.min(100, (done / goal) * 100)}%`, width: `${Math.min(100 - (done / goal) * 100, (plannedShown / goal) * 100)}%`, backgroundColor: '#FFE08A', opacity: 0.35 }} />
                  ) : null}
                </View>
              </Block>

              {planned.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md, alignItems: 'center' }}>
                  <LegendItem kind="read" label={t('reading.yearGoal.legendRead')} />
                  <LegendItem kind="planned" label={t('reading.yearGoal.legendPlanned', { year })} />
                  <LegendItem kind="free" label={t('reading.yearGoal.legendFree')} />
                </View>
              ) : null}

              <View onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
              {slotWidth > 0 ? (
              <Shelf columns={columns} gap={gap}>
                {slotWidth > 0
                  ? Array.from({ length: slots }, (_, index) => {
                      const book = finished[index];
                      const height = Math.round(slotWidth * 1.5);
                      if (book) {
                        return (
                          <Pressable key={index} onPress={() => router.push(`/book/${book.id}`)} accessibilityRole="button" accessibilityLabel={book.title} style={({ pressed }) => [{ width: slotWidth }, pressed && { opacity: 0.7 }]}>
                            <BookCover uri={book.cover_url} title={book.title} authors={book.authors} width={slotWidth} radius={theme.radius.sm} />
                            <View style={{ position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: '#1F7A5C', alignItems: 'center', justifyContent: 'center' }}>
                              <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                            </View>
                          </Pressable>
                        );
                      }
                      const plan = index >= done && index < done + plannedShown ? planned[index - done] : null;
                      if (plan) {
                        const percent = plan.reading_status === 'reading' ? readingPercent(plan) : null;
                        return (
                          <Pressable key={index} onPress={() => router.push(`/book/${plan.id}`)} accessibilityRole="button" accessibilityLabel={`${plan.title} · ${t('reading.yearGoal.legendPlanned', { year })}`} style={({ pressed }) => [{ width: slotWidth }, pressed && { opacity: 0.7 }]}>
                            <View style={[{ opacity: 0.42 }, Platform.OS === 'web' ? ({ filter: 'saturate(0.45)' } as object) : null]}>
                              <BookCover uri={plan.cover_url} title={plan.title} authors={plan.authors} width={slotWidth} radius={theme.radius.sm} />
                            </View>
                            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: theme.radius.sm, borderWidth: 2, borderStyle: 'dashed', borderColor: theme.colors.textSubtle }} />
                            <View style={{ position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
                              <Ionicons name="time-outline" size={13} color="#FFFFFF" />
                            </View>
                            {percent != null ? (
                              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: 'rgba(0,0,0,0.4)', borderBottomLeftRadius: theme.radius.sm, borderBottomRightRadius: theme.radius.sm, overflow: 'hidden' }}>
                                <View style={{ height: '100%', width: `${percent}%`, backgroundColor: '#EBCB7F' }} />
                              </View>
                            ) : null}
                          </Pressable>
                        );
                      }
                      const next = index === done + plannedShown;
                      return (
                        <View
                          key={index}
                          style={{
                            width: slotWidth,
                            height,
                            borderRadius: theme.radius.sm,
                            borderWidth: 2,
                            borderStyle: 'dashed',
                            borderColor: next ? '#E2C37C' : theme.scheme === 'dark' ? 'rgba(255,255,255,0.35)' : 'rgba(20,65,47,0.35)',
                            backgroundColor: 'transparent',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text variant="label" style={{ color: next ? '#E2C37C' : theme.colors.textSubtle, fontWeight: '700' }}>
                            {index + 1}
                          </Text>
                        </View>
                      );
                    })
                  : null}
              </Shelf>
              ) : null}
              </View>
            </>
          )}
        </View>
      </Screen>
      <ShareBooksSheet visible={shareOpen} onClose={() => setShareOpen(false)} entries={library ?? []} initialScope="year" />
      <YearGoalSheet visible={editing} onClose={() => setEditing(false)} year={year} goal={goal} />
    </View>
  );
}

/** One entry of the legend above the grid: what a full, dimmed and empty slot mean. */
function LegendItem({ kind, label }: { kind: 'read' | 'planned' | 'free'; label: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: 12,
          height: 16,
          borderRadius: 3,
          backgroundColor: kind === 'free' ? 'transparent' : theme.colors.primary,
          opacity: kind === 'planned' ? 0.42 : 1,
          borderWidth: kind === 'read' ? 0 : 1.5,
          borderStyle: 'dashed',
          borderColor: kind === 'free' ? theme.colors.border : theme.colors.textSubtle,
        }}
      />
      <Text variant="caption" style={{ color: theme.colors.textMuted }}>
        {label}
      </Text>
    </View>
  );
}
