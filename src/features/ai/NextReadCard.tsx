import { Pressable, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import Ionicons from '@/components/Ionicons';
import { Button, Skeleton, Text } from '@/components/ui';
import { askNextRead, dismissNextRead, useNextRead } from '@/features/ai/nextRead';
import { openAddBook } from '@/features/add/addFlow';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatAuthors } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLibrary, useUpdateReadingProgress } from '@/lib/queries/library';
import { useTheme } from '@/theme';
import type { LibraryEntry } from '@/types/database';

function Shelf({ children, below }: { children: React.ReactNode; below?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.shelf, { backgroundColor: theme.scheme === 'dark' ? '#1B3F33' : '#DDE9E2' }]}>
      <View style={styles.stand}>{children}</View>
      <View style={styles.plank} />
      {below}
    </View>
  );
}

function Header() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={styles.header}>
      <Text variant="heading" style={{ flex: 1 }}>
        {t('ai.next.title')}
      </Text>
      <Pressable onPress={dismissNextRead} accessibilityRole="button" accessibilityLabel={t('common.cancel')} hitSlop={8} style={styles.close}>
        <Ionicons name="close" size={20} color={theme.colors.textMuted} />
      </Pressable>
    </View>
  );
}

/** "What to read next" on the Reading tab. Draws nothing until a suggestion is asked for. */
export function NextReadCard({ onOpen }: { onOpen: (entry: LibraryEntry) => void }) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { data: library } = useLibrary();
  const next = useNextRead();
  const updateProgress = useUpdateReadingProgress();

  if (next.status === 'idle' || !user || !library) return null;
  if (next.status === 'ready' && next.userId !== user.id) return null;

  if (next.status === 'loading') {
    return (
      <View>
        <Header />
        <Shelf
          below={
            <Text variant="label" color="textMuted" style={styles.reason}>
              {t('ai.next.thinking')}
            </Text>
          }
        >
          <Skeleton width={96} height={144} />
          <View style={styles.facts}>
            <Skeleton height={20} width="80%" />
            <Skeleton height={14} width="55%" style={{ marginTop: theme.spacing.sm }} />
          </View>
        </Shelf>
      </View>
    );
  }

  if (next.status === 'empty') {
    return (
      <View>
        <Header />
        <Shelf>
          <View style={[styles.slot, { borderColor: theme.colors.primary }]}>
            <Ionicons name="add" size={24} color={theme.colors.primary} />
          </View>
        </Shelf>
        <Text variant="body" style={{ marginVertical: theme.spacing.md }}>
          {t('ai.next.empty')}
        </Text>
        <Button title={t('ai.next.add')} variant="secondary" block onPress={() => openAddBook()} />
      </View>
    );
  }

  const entry = library.find((book) => book.id === next.entryId);
  // Started or removed since it was suggested: nothing to offer any more.
  if (!entry || entry.reading_status !== 'want_to_read') return null;
  // A pick the app made itself gets its reason here, in the current language.
  const local = next.local;
  const reason = !local
    ? next.reason
    : local.kind === 'planned'
      ? t('ai.why.planned', { year: local.year })
      : local.kind === 'author'
        ? t('ai.why.author', { author: local.author, rating: local.rating })
        : t('ai.why.oldest');
  // No more suggestions today: no "another" button, just say so.
  const usedUp = next.note === 'limit' || next.remaining === 0;

  return (
    <View>
      <Header />
      <Shelf
        below={
          reason ? (
            <Text variant="label" style={[styles.reason, { fontWeight: '400' }]}>
              {reason}
            </Text>
          ) : null
        }
      >
        <Pressable onPress={() => onOpen(entry)} accessibilityRole="button" accessibilityLabel={entry.title}>
          <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={96} />
        </Pressable>
        <View style={styles.facts}>
          <Text variant="heading" numberOfLines={3}>
            {entry.title}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={2}>
            {formatAuthors(entry.authors)}
          </Text>
          {entry.page_count ? (
            <Text variant="caption" color="textMuted">
              {t('reading.statsPagesCount', { count: entry.page_count })}
            </Text>
          ) : null}
        </View>
      </Shelf>
      <View style={styles.actions}>
        <Button
          title={t('ai.next.start')}
          loading={updateProgress.isPending}
          onPress={() => updateProgress.mutate({ userBookId: entry.id, patch: { reading_status: 'reading', date_started: new Date().toISOString().slice(0, 10) } })}
          style={{ flex: 1 }}
        />
        {usedUp ? null : <Button title={t('ai.next.another')} variant="secondary" onPress={() => void askNextRead(user.id, library, locale)} />}
      </View>
      {usedUp ? (
        <Text variant="caption" color="textMuted" style={{ marginTop: theme.spacing.sm }}>
          {t('ai.next.limit')}
        </Text>
      ) : next.note === 'unavailable' ? (
        <Pressable onPress={() => void askNextRead(user.id, library, locale)} accessibilityRole="button" hitSlop={8} style={styles.retry}>
          <Text variant="caption" color="primary">
            {t('ai.next.retry')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  shelf: { borderRadius: 16, overflow: 'hidden' },
  stand: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, paddingHorizontal: 16, paddingTop: 16 },
  plank: { height: 12, backgroundColor: '#B88C52', borderTopWidth: 2, borderTopColor: '#D3AA6F' },
  facts: { flex: 1, paddingBottom: 12, gap: 2 },
  reason: { paddingHorizontal: 16, paddingVertical: 12 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  retry: { alignSelf: 'center', paddingVertical: 8, marginTop: 4 },
  slot: { width: 96, height: 144, borderWidth: 2, borderStyle: 'dashed', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
