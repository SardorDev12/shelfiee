import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import Ionicons from '@/components/Ionicons';
import { Chip, Sheet, Text } from '@/components/ui';
import { addDays, clampToToday, dateKey, monthCells, parseKey, quickChoice } from '@/lib/finishDate';
import { formatDate, formatMonthYear, formatWeekdayShort } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/theme';

import { Button } from './ui/Button';

/**
 * "When did you finish?": today, yesterday, or any earlier day from a calendar (also from past years).
 * Future days cannot be chosen. Opens on today (or on the date already saved), so one tap on Save keeps the
 * old behaviour of finishing today.
 */
export function FinishDateSheet({
  visible,
  initial,
  changing = false,
  busy = false,
  onClose,
  onSave,
}: {
  visible: boolean;
  /** The date already saved (YYYY-MM-DD), when changing one. */
  initial: string | null;
  changing?: boolean;
  busy?: boolean;
  onClose: () => void;
  onSave: (date: string) => void;
}) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const today = dateKey(new Date());
  const [picked, setPicked] = useState(initial ?? today);
  const [calendar, setCalendar] = useState(false);
  const [month, setMonth] = useState(() => parseKey(initial ?? today));

  // Each time it opens: back to the saved date (or today), calendar open only when changing an older date.
  useEffect(() => {
    if (!visible) return;
    const start = clampToToday(initial ?? today, today);
    setPicked(start);
    setMonth(parseKey(start));
    setCalendar(changing && quickChoice(start, today) === 'other');
    // today only changes at midnight; the sheet reopens by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initial, changing]);

  const choice = quickChoice(picked, today);
  const cells = useMemo(() => monthCells(month.getFullYear(), month.getMonth()), [month]);
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => formatWeekdayShort(new Date(2024, 0, 1 + i), locale)), [locale]);
  const nextDisabled = month.getFullYear() === new Date().getFullYear() && month.getMonth() >= new Date().getMonth();

  function shiftMonth(by: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + by, 1));
  }

  function choose(key: string) {
    setPicked(clampToToday(key, today));
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={changing ? t('finish.changeTitle') : t('finish.title')}>
      <View style={{ gap: theme.spacing.md }}>
        <View style={styles.chips}>
          <Chip
            label={t('finish.today')}
            selected={choice === 'today' && !calendar}
            onPress={() => {
              setCalendar(false);
              choose(today);
            }}
          />
          <Chip
            label={t('finish.yesterday')}
            selected={choice === 'yesterday' && !calendar}
            onPress={() => {
              setCalendar(false);
              choose(addDays(today, -1));
            }}
          />
          <Chip label={t('finish.pick')} selected={calendar} onPress={() => setCalendar(true)} />
        </View>

        {calendar ? (
          <View style={[styles.calendar, { backgroundColor: theme.colors.surfaceSunken, borderRadius: theme.radius.lg }]}>
            <View style={styles.monthRow}>
              <Pressable onPress={() => shiftMonth(-1)} accessibilityRole="button" accessibilityLabel={t('finish.prevMonth')} hitSlop={8} style={styles.arrow}>
                <Ionicons name="chevron-back" size={20} color={theme.colors.text} />
              </Pressable>
              <Text variant="bodyStrong" style={{ textTransform: 'capitalize' }}>
                {formatMonthYear(month, locale)}
              </Text>
              <Pressable
                onPress={() => shiftMonth(1)}
                disabled={nextDisabled}
                accessibilityRole="button"
                accessibilityLabel={t('finish.nextMonth')}
                hitSlop={8}
                style={[styles.arrow, nextDisabled && { opacity: 0.3 }]}
              >
                <Ionicons name="chevron-forward" size={20} color={theme.colors.text} />
              </Pressable>
            </View>
            <View style={styles.week}>
              {weekdays.map((name, i) => (
                <Text key={i} variant="micro" style={[styles.cell, { color: theme.colors.textMuted }]}>
                  {name}
                </Text>
              ))}
            </View>
            <View style={styles.grid}>
              {cells.map((key, i) => {
                if (!key) return <View key={i} style={styles.day} />;
                const future = key > today;
                const selected = key === picked;
                return (
                  <Pressable
                    key={key}
                    disabled={future}
                    onPress={() => choose(key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: future }}
                    accessibilityLabel={formatDate(key, locale)}
                    style={styles.day}
                  >
                    <View style={[styles.dayInner, selected && { backgroundColor: theme.colors.primary }]}>
                      <Text
                        variant="label"
                        style={{ color: selected ? theme.colors.textInverted : future ? theme.colors.textSubtle : theme.colors.text, opacity: future ? 0.5 : 1 }}
                      >
                        {Number(key.slice(8))}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={[styles.summary, { backgroundColor: theme.colors.surfaceSunken, borderRadius: theme.radius.md }]}>
          <Text variant="caption" color="textMuted">
            {t('finish.date')}
          </Text>
          <Text variant="bodyStrong">{formatDate(picked, locale)}</Text>
        </View>

        <Button title={t('finish.save')} block loading={busy} onPress={() => onSave(picked)} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  calendar: { padding: 10, gap: 6 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  cell: { flexBasis: `${100 / 7}%`, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { flexBasis: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' },
  dayInner: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 14 },
});
