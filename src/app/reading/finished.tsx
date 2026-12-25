import Ionicons from '@/components/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Block } from '@/components/Block';
import { ShareBooksSheet } from '@/components/booksShare/ShareBooksSheet';
import { ShareButton } from '@/components/booksShare/ShareButton';
import { BookCover } from '@/components/BookCover';
import { Shelf, SHELF_PADDING } from '@/components/Shelf';
import { EmptyState, LoadingState, Rating, Text } from '@/components/ui';
import { BackHeader } from '@/components/ui/BackHeader';
import { formatAuthors, formatDate, formatMonthYear } from '@/lib/format';
import { groupByMonth, totalPages } from '@/lib/booksShare';
import { useI18n } from '@/lib/i18n';
import { useLibrary } from '@/lib/queries/library';
import { usePersistedState } from '@/lib/usePersistedState';
import { useLayout, useTheme } from '@/theme';
import type { LibraryEntry } from '@/types/database';

type View_ = 'grid' | 'list';

const GAP = 10;
const MAX_TILE_WIDTH = 120;

/**
 * Every finished book, newest first and grouped by month: covers standing on
 * shelves, or a list with author, pages, date and rating. The header block
 * counts the books and pages. The choice of view is remembered.
 */
export default function FinishedBooksScreen() {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, pagePadding, contentWidths } = useLayout();
  const { data: library, isPending } = useLibrary();
  const [view, setView] = usePersistedState<View_>('settings.finishedView', 'grid', (stored) =>
    stored === 'grid' || stored === 'list' ? stored : null
  );

  const [shareOpen, setShareOpen] = useState(false);
  const groups = useMemo(() => groupByMonth(library ?? []), [library]);
  const count = useMemo(() => groups.reduce((sum, group) => sum + group.books.length, 0), [groups]);
  const pages = useMemo(() => totalPages(groups.flatMap((group) => group.books)), [groups]);

  const contentWidth = Math.min(width, contentWidths.detail) - pagePadding * 2;
  // Covers stay a sensible size on big screens: more columns instead of bigger books.
  const innerWidth = contentWidth - SHELF_PADDING * 2;
  const columns = Math.max(4, Math.floor((innerWidth + GAP) / (MAX_TILE_WIDTH + GAP)));
  const tileWidth = Math.floor((innerWidth - GAP * (columns - 1)) / columns);

  const open = (id: string) => router.push(`/book/${id}`);

  const header = (
    <View style={{ paddingTop: theme.spacing.sm, gap: theme.spacing.md }}>
      <Block bg="#17493B" glowA="#5FB892" glowB="#E2C37C" radius={theme.radius.xl + 4} padding={theme.spacing.lg} style={{ gap: theme.spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.md }}>
          <Text style={{ flex: 1, color: '#FFFFFF', fontSize: 28, lineHeight: 32, fontWeight: '800', letterSpacing: -0.8 }}>{t('reading.statsFinishedBooks')}</Text>
          {count > 0 ? <ShareButton onPress={() => setShareOpen(true)} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <BigNumber value={count} unit={t('reading.statsBooksUnit')} />
          {pages > 0 ? <BigNumber value={pages} unit={t('reading.statsPagesUnit')} /> : null}
        </View>
      </Block>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: theme.spacing.xs }}>
        <ViewToggle view={view} onChange={setView} gridLabel={t('library.viewGallery')} listLabel={t('library.viewList')} />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <BackHeader size="detail" label={t('reading.statsTitle')} />

      {isPending ? (
        <LoadingState />
      ) : count === 0 ? (
        <View style={{ width: '100%', maxWidth: contentWidths.detail, alignSelf: 'center', paddingHorizontal: pagePadding }}>
          {header}
          <EmptyState icon="checkmark-done-outline" title={t('reading.finishedEmpty')} />
        </View>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(group) => group.key ?? 'none'}
          ListHeaderComponent={header}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            width: '100%',
            maxWidth: contentWidths.detail,
            alignSelf: 'center',
            paddingHorizontal: pagePadding,
            paddingBottom: insets.bottom + theme.spacing['2xl'],
          }}
          renderItem={({ item }) => (
            <View style={{ marginTop: theme.spacing.lg }}>
              <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.surfaceSunken, borderRadius: theme.radius.pill, paddingHorizontal: 12, paddingVertical: 4, marginBottom: theme.spacing.sm }}>
                <Text variant="label" style={{ fontWeight: '800' }}>
                  {item.key ? formatMonthYear(`${item.key}-01`, locale) : t('reading.finishedNoDate')}
                </Text>
                <Text variant="label" color="textMuted">
                  {item.books.length}
                </Text>
              </View>
              {view === 'grid' ? (
                <Shelf columns={columns} gap={GAP}>
                  {item.books.map((entry) => (
                    <GridTile key={entry.id} entry={entry} width={tileWidth} onPress={() => open(entry.id)} />
                  ))}
                </Shelf>
              ) : (
                item.books.map((entry, index) => <ListRow key={entry.id} entry={entry} first={index === 0} locale={locale} onPress={() => open(entry.id)} />)
              )}
            </View>
          )}
        />
      )}
      <ShareBooksSheet visible={shareOpen} onClose={() => setShareOpen(false)} entries={library ?? []} initialScope="all" />
    </View>
  );
}

/** A big number with its unit in a smaller size beside it, white on a colour block. */
function BigNumber({ value, unit }: { value: number; unit: string }) {
  return (
    <Text style={{ color: '#FFFFFF', fontSize: 46, lineHeight: 50, fontWeight: '800', letterSpacing: -1.4 }}>
      {String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}
      <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', opacity: 0.75, letterSpacing: 0 }}>{` ${unit}`}</Text>
    </Text>
  );
}

/** Two round-ended icon buttons: grid and list, the chosen one tinted. */
function ViewToggle({ view, onChange, gridLabel, listLabel }: { view: View_; onChange: (view: View_) => void; gridLabel: string; listLabel: string }) {
  const theme = useTheme();
  const option = (value: View_, icon: keyof typeof Ionicons.glyphMap, label: string) => {
    const active = view === value;
    return (
      <Pressable
        key={value}
        onPress={() => onChange(value)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          { width: 40, height: 36, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? theme.colors.primarySoft : 'transparent' },
          pressed && { opacity: 0.7 },
        ]}
      >
        <Ionicons name={icon} size={20} color={active ? theme.colors.primaryOnSoft : theme.colors.textMuted} />
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', padding: 2, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised }}>
      {option('grid', 'grid-outline', gridLabel)}
      {option('list', 'list-outline', listLabel)}
    </View>
  );
}

/** A cover with a round tick in its corner. */
function GridTile({ entry, width, onPress }: { entry: LibraryEntry; width: number; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={entry.title} style={({ pressed }) => [{ width }, pressed && { opacity: 0.7 }]}>
      <View style={{ borderRadius: theme.radius.sm, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 5 } }}>
        <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={width} radius={theme.radius.sm} />
        <View style={{ position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: '#1F7A5C', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="checkmark" size={13} color="#FFFFFF" />
        </View>
      </View>
    </Pressable>
  );
}

/** Cover, title, author, pages and finish date, and the rating. */
function ListRow({ entry, first, locale, onPress }: { entry: LibraryEntry; first: boolean; locale: ReturnType<typeof useI18n>['locale']; onPress: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingVertical: theme.spacing.md - 2 },
        !first && { borderTopWidth: 1, borderTopColor: theme.colors.border },
        pressed && { opacity: 0.7 },
      ]}
    >
      <BookCover uri={entry.cover_url} title={entry.title} authors={entry.authors} width={48} radius={theme.radius.sm} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {entry.title}
        </Text>
        {entry.authors.length > 0 ? (
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {formatAuthors(entry.authors)}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
          <Text variant="micro" color="textSubtle">
            {[entry.page_count ? t('reading.statsPagesCount', { count: entry.page_count }) : null, formatDate(entry.date_finished, locale)].filter(Boolean).join(' · ')}
          </Text>
          {entry.rating ? <Rating value={entry.rating} readOnly size={11} /> : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textSubtle} />
    </Pressable>
  );
}
