import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import Ionicons from '@/components/Ionicons';
import { Avatar, Text } from '@/components/ui';
import { formatHours } from '@/lib/format';
import { readerIsReading, type Reader } from '@/lib/queries/partners';
import { readerTimerLabel } from '@/lib/readerTimer';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/theme';

function clock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * One reader: an avatar with a dot (green online, grey offline), the name and a line of numbers
 * ("3.1 soat - 5 ta kitob oʻqigan" in the top readers list, the book count elsewhere), plus a
 * small "time left" tag while a timer runs and the action on the right. In the ranking it also
 * carries the position, and the signed-in person's own row is highlighted with "Siz".
 * `now` is passed in so a whole list ticks off one clock.
 */
export function ReaderRow({
  reader,
  now,
  action,
  onPress,
  subtitle,
  rank,
  highlight = false,
  startedAt,
}: {
  reader: Reader;
  now: number;
  action?: ReactNode;
  onPress?: () => void;
  /** Replaces the line of numbers (e.g. in the requests tab). */
  subtitle?: string;
  /** Position in the ranking. */
  rank?: number;
  /** The signed-in person's own row. */
  highlight?: boolean;
  /** When this reader's timer started (epoch ms), if known: a timer with no goal then shows time read. */
  startedAt?: number;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const reading = readerIsReading(reader, now);

  let numbers = '';
  if (reader.minutes_read != null) {
    numbers = t('readers.hoursBooks', { hours: formatHours(reader.minutes_read), count: reader.finished_count ?? 0 });
  } else if (reader.finished_count != null) {
    numbers = t('readers.booksRead', { count: reader.finished_count });
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.row,
        { paddingVertical: theme.spacing.sm, gap: theme.spacing.sm + 2 },
        highlight && { backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.lg, paddingHorizontal: 6, marginVertical: 2 },
        pressed && { opacity: 0.7 },
      ]}
    >
      {rank != null ? (
        <Text
          style={{
            width: 22,
            textAlign: 'center',
            fontSize: 15,
            fontWeight: '800',
            fontVariant: ['tabular-nums'],
            color: highlight ? theme.colors.primaryOnSoft : rank <= 3 ? theme.colors.accent : theme.colors.textSubtle,
          }}
        >
          {rank}
        </Text>
      ) : null}
      <View accessibilityLabel={reader.is_online ? t('readers.statusOnline') : t('readers.statusOffline')}>
        <Avatar uri={reader.avatar_url} name={reader.display_name} size={rank != null ? 42 : 44} />
        <View
          style={[
            styles.dot,
            {
              backgroundColor: reader.is_online ? theme.colors.success : theme.colors.borderStrong,
              borderColor: highlight ? theme.colors.primarySoft : theme.colors.background,
            },
          ]}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {reader.display_name}
          </Text>
          {reader.is_self ? (
            <View style={{ backgroundColor: theme.colors.primary, borderRadius: theme.radius.pill, paddingHorizontal: 7, paddingVertical: 1 }}>
              <Text style={{ fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 0.6, color: theme.colors.textInverted }}>{t('readers.you').toUpperCase()}</Text>
            </View>
          ) : null}
        </View>
        {subtitle || numbers ? (
          <Text variant="caption" color="textMuted" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
            {subtitle ?? numbers}
          </Text>
        ) : null}
        {reading ? (
          <View style={{ alignSelf: 'flex-start', backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.pill, paddingHorizontal: 8, paddingVertical: 1, marginTop: 3 }}>
            <Text variant="micro" style={{ color: theme.colors.primaryOnSoft, fontWeight: '700' }}>
              {t('readers.readingTag', { time: clock(readerTimerLabel(reader.reading_until!, startedAt, now).seconds) })}
            </Text>
          </View>
        ) : null}
      </View>
      {action}
    </Pressable>
  );
}

/** A round icon button on the right of a ranking row (add a friend, invite, join, accept). */
export function IconAction({
  icon,
  label,
  onPress,
  tone = 'solid',
  disabled = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  tone?: 'solid' | 'soft' | 'quiet';
  disabled?: boolean;
}) {
  const theme = useTheme();
  const background = tone === 'solid' ? theme.colors.primary : tone === 'soft' ? theme.colors.primarySoft : theme.colors.surfaceSunken;
  const color = tone === 'solid' ? theme.colors.textInverted : tone === 'soft' ? theme.colors.primaryOnSoft : theme.colors.textMuted;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [{ width: 36, height: 36, borderRadius: 18, backgroundColor: background, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={20} color={color} />
    </Pressable>
  );
}

/** The small rounded button on the right of a reader row. */
export function PillButton({
  label,
  onPress,
  tone = 'solid',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  tone?: 'solid' | 'soft' | 'quiet';
  disabled?: boolean;
}) {
  const theme = useTheme();
  const background = tone === 'solid' ? theme.colors.primary : tone === 'soft' ? theme.colors.primarySoft : theme.colors.surfaceSunken;
  const color = tone === 'solid' ? theme.colors.textInverted : tone === 'soft' ? theme.colors.primaryOnSoft : theme.colors.textMuted;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.pill, { backgroundColor: background, borderRadius: theme.radius.pill }, pressed && { opacity: 0.7 }]}
    >
      <Text variant="label" numberOfLines={1} style={{ color, fontWeight: '700' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  dot: { position: 'absolute', right: -1, bottom: -1, width: 13, height: 13, borderRadius: 7, borderWidth: 2 },
});
