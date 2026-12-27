import { Pressable, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import Ionicons from '@/components/Ionicons';
import { Button, Skeleton, Text } from '@/components/ui';
import { askNextRead, useNextRead } from '@/features/ai/nextRead';
import { openAddBook } from '@/features/add/addFlow';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatAuthors } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLibrary, useUpdateReadingProgress } from '@/lib/queries/library';
import { useTheme } from '@/theme';
import type { LibraryEntry } from '@/types/database';

const PLANK = 12;
const SPINES = ['#8A4B1F', '#2F5D62'];

function Shelf({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.shelf, { backgroundColor: theme.scheme === 'dark' ? '#1B3F33' : '#DDE9E2' }]}>
      <View style={styles.stand}>{children}</View>
      <View style={styles.plank} />
    </View>
  );
}

/** An alternative, standing on the shelf as a book spine. */
function Spine({ entry, index, onPress }: { entry: LibraryEntry; index: number; onPress: () => void }) {
  const height = 128 + index * 16;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={entry.title} style={[styles.spine, { height, backgroundColor: SPINES[index % SPINES.length] }]}>
      <View style={[styles.spineText, { width: height - 16 }]}>
        <Text variant="micro" numberOfLines={1} style={{ color: '#FCFAF5', textAlign: 'center' }}>
          {entry.title}
        </Text>
      </View>
    </Pressable>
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

  const title = (
    <Text variant="heading" style={{ marginBottom: theme.spacing.md }}>
      {t('ai.next.title')}
    </Text>
  );

  if (next.status === 'loading') {
    return (
      <View>
        {title}
        <Skeleton height={192} radius={16} />
        <Skeleton height={20} width="60%" style={{ marginTop: 16 }} />
        <Skeleton height={16} width="90%" style={{ marginTop: 12 }} />
      </View>
    );
  }

  if (next.status === 'empty') {
    return (
      <View>
        {title}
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
  const alternatives = next.alternativeIds
    .map((id) => library.find((book) => book.id === id))
    .filter((book): book is LibraryEntry => Boolean(book));

  return (
    <View>
      {title}
      <Shelf>
        <Pressable onPress={() => onOpen(entry)} accessibilityRole="button" accessibilityLabel={entry.title}>
          <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={112} />
          <View pointerEvents="none" style={styles.ribbon}>
            <Ionicons name="bookmark" size={36} color="#E0C179" />
          </View>
        </Pressable>
        <View style={{ flex: 1 }} />
        {alternatives.map((book, index) => (
          <Spine key={book.id} entry={book} index={index} onPress={() => onOpen(book)} />
        ))}
      </Shelf>
      <Text variant="title" style={{ marginTop: theme.spacing.lg, fontWeight: '600' }}>
        {entry.title}
      </Text>
      <Text variant="caption" color="textMuted">
        {[formatAuthors(entry.authors), entry.page_count ? t('reading.statsPagesCount', { count: entry.page_count }) : null].filter(Boolean).join(' · ')}
      </Text>
      {next.reason ? (
        <Text variant="body" style={{ marginTop: theme.spacing.md }}>
          {next.reason}
        </Text>
      ) : null}
      <Button
        title={t('ai.next.start')}
        block
        loading={updateProgress.isPending}
        onPress={() => updateProgress.mutate({ userBookId: entry.id, patch: { reading_status: 'reading', date_started: new Date().toISOString().slice(0, 10) } })}
        style={{ marginTop: theme.spacing.lg }}
      />
      <Button title={t('ai.next.another')} variant="ghost" block onPress={() => void askNextRead(user.id, library, locale)} style={{ marginTop: 4 }} />
      <Text variant="caption" color="textMuted" align="center">
        {next.note === 'limit'
          ? t('ai.next.limit')
          : next.note === 'unavailable'
            ? t('ai.next.unavailable')
            : next.remaining === null
              ? t('ai.next.pickedByAiOnly')
              : t('ai.next.pickedByAi', { count: next.remaining })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: { borderRadius: 16, overflow: 'hidden' },
  stand: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 20, paddingTop: 24 },
  plank: { height: PLANK, backgroundColor: '#B88C52', borderTopWidth: 2, borderTopColor: '#D3AA6F' },
  ribbon: { position: 'absolute', top: -6, right: 10 },
  spine: { width: 34, borderTopLeftRadius: 3, borderTopRightRadius: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  spineText: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  slot: { width: 112, height: 168, borderWidth: 2, borderStyle: 'dashed', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
