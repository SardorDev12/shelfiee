import Ionicons from '@/components/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import { YearGoalSheet } from '@/components/YearGoalSheet';
import { BackHeader, Button, Card, EmptyState, LoadingState, Screen, Text } from '@/components/ui';
import { useYearlyGoal } from '@/features/reading/yearlyGoal';
import { goToTab } from '@/features/tabs/activeTab';
import { readingPercent } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { fitPlanned, plannedForYear } from '@/lib/plannedYear';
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
  const gap = theme.spacing.md;
  const slotWidth = gridWidth > 0 ? Math.floor((gridWidth - gap * (columns - 1)) / columns) : 0;
  const done = finished.length;
  // Past the goal every finished book still gets a slot.
  const slots = Math.max(goal ?? 0, done);
  const reached = goal != null && done >= goal;
  // Planned books take the free slots as dimmed covers; any that do not fit are counted below the grid.
  const { shown: plannedShown, hidden: plannedHidden } = fitPlanned(planned.length, Math.max(0, slots - done));

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <BackHeader size="page" label={t('reading.tabLabel')} />
      <Screen size="page" scroll>
        <View style={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md }}>
            <Text variant="display" style={{ flex: 1 }}>
              {t('reading.yearGoal.title', { year })}
            </Text>
            {goal != null ? (
              <Pressable
                onPress={() => setEditing(true)}
                accessibilityRole="button"
                accessibilityLabel={t('reading.yearGoal.edit')}
                hitSlop={8}
                style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="create-outline" size={20} color={theme.colors.text} />
              </Pressable>
            ) : null}
          </View>

          {isPending ? (
            <LoadingState />
          ) : goal == null ? (
            <>
              <EmptyState icon="flag-outline" title={t('reading.yearGoal.setPrompt')} body={t('reading.yearGoal.empty')} />
              <Button title={t('reading.yearGoal.setAction')} onPress={() => setEditing(true)} />
            </>
          ) : (
            <>
              <View style={{ backgroundColor: theme.colors.accentSoft, borderRadius: theme.radius.xl, padding: theme.spacing.lg, gap: 6 }}>
                <Text style={{ fontSize: 40, lineHeight: 46, fontWeight: '800', color: theme.colors.accentOnSoft }}>
                  {done}
                  <Text style={{ fontSize: 18, fontWeight: '700', color: theme.colors.accentOnSoft, opacity: 0.7 }}>{` / ${goal}`}</Text>
                </Text>
                <Text variant="body" style={{ color: theme.colors.accentOnSoft, opacity: 0.9 }}>
                  {reached ? t('reading.yearGoal.reached') : t('reading.yearGoal.left', { count: goal - done })}
                  {planned.length > 0 ? ` · ${t('reading.yearGoal.planned', { count: planned.length })}` : ''}
                </Text>
                <View style={{ height: 12, borderRadius: 6, backgroundColor: theme.scheme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.7)', overflow: 'hidden', marginTop: 4 }}>
                  <View style={{ height: '100%', width: `${Math.min(100, (done / goal) * 100)}%`, borderRadius: 6, backgroundColor: theme.colors.accent }} />
                  {/* The planned books: a faint stretch after the finished ones. */}
                  {plannedShown > 0 && done < goal ? (
                    <View style={{ position: 'absolute', top: 0, bottom: 0, left: `${Math.min(100, (done / goal) * 100)}%`, width: `${Math.min(100 - (done / goal) * 100, (plannedShown / goal) * 100)}%`, backgroundColor: theme.colors.accent, opacity: 0.3 }} />
                  ) : null}
                </View>
              </View>

              {planned.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md, alignItems: 'center' }}>
                  <LegendItem kind="read" label={t('reading.yearGoal.legendRead')} />
                  <LegendItem kind="planned" label={t('reading.yearGoal.legendPlanned', { year })} />
                  <LegendItem kind="free" label={t('reading.yearGoal.legendFree')} />
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }} onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
                {slotWidth > 0
                  ? Array.from({ length: slots }, (_, index) => {
                      const book = finished[index];
                      const height = Math.round(slotWidth * 1.5);
                      if (book) {
                        return (
                          <Pressable key={index} onPress={() => router.push(`/book/${book.id}`)} accessibilityRole="button" accessibilityLabel={book.title} style={({ pressed }) => [{ width: slotWidth }, pressed && { opacity: 0.7 }]}>
                            <BookCover uri={book.cover_url} title={book.title} authors={book.authors} width={slotWidth} radius={theme.radius.sm} />
                            <View style={{ position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                              <Ionicons name="checkmark" size={13} color={theme.colors.textInverted} />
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
                            borderColor: next ? theme.colors.primary : theme.colors.border,
                            backgroundColor: theme.colors.surfaceSunken,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text variant="label" style={{ color: next ? theme.colors.primary : theme.colors.textSubtle, fontWeight: '700' }}>
                            {index + 1}
                          </Text>
                        </View>
                      );
                    })
                  : null}
              </View>

              {plannedHidden > 0 ? (
                <Pressable
                  onPress={() => goToTab('library')}
                  accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md, backgroundColor: theme.colors.surfaceRaised, borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.lg, paddingVertical: 12, paddingHorizontal: 14 }}
                >
                  <Text variant="body" style={{ color: theme.colors.textMuted, flex: 1 }}>
                    {t('reading.yearGoal.morePlanned', { count: plannedHidden, year })}
                  </Text>
                  <Text variant="label" style={{ color: theme.colors.primary }}>
                    {t('reading.yearGoal.seeLibrary')}
                  </Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </Screen>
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
