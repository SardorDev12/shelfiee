import Ionicons from '@/components/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import { CategoryPicker } from '@/components/CategoryPicker';
import { FinishDateSheet } from '@/components/FinishDateSheet';
import { AuthorsField, BackHeader, Button, Chip, Screen, Text, TextField, Toggle } from '@/components/ui';
import { takePendingAddParams, type AddParams } from '@/features/add/addFlow';
import { useAuth } from '@/features/auth/AuthProvider';
import { celebrateFinish } from '@/features/reading/celebration';
import { goToTab } from '@/features/tabs/activeTab';
import { emptyCandidate } from '@/lib/books/metadata';
import { describeError } from '@/lib/errors';
import { addDays, dateKey } from '@/lib/finishDate';
import { formatDate, parseAuthors } from '@/lib/format';
import { similarBook } from '@/lib/addBookHelpers';
import { useI18n } from '@/lib/i18n';
import { pickAndUploadBookCover, uploadDroppedBookCover } from '@/lib/images';
import { planYearChoices } from '@/lib/plannedYear';
import { useSetBookCategories } from '@/lib/queries/categories';
import { useHousehold } from '@/lib/queries/household';
import { useAddBook, useLibrary, useUpdateReadingProgress } from '@/lib/queries/library';
import { findWishlistMatch, isSameWishlistBook, useAddWishlistItem, useDeleteWishlistItem, useWishlist } from '@/lib/queries/wishlist';
import { useImageDropZone } from '@/lib/useImageDropZone';
import { useTheme } from '@/theme';
import { READING_STATUSES, type ReadingStatus } from '@/types/database';

type Added = { kind: 'library' | 'wishlist'; title: string; status: ReadingStatus; userBookId: string | null };

/**
 * Adding a book: one page (not a pop-up, not two steps). Title and author first with a small cover tile, then the
 * reading status with what that status needs (a plan year, the current page, or the finish date), the rest under
 * "More details". Only the title is required. "Add to library" stays above the keyboard (Screen's footer).
 */
export function AddBookScreen() {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { data: library } = useLibrary();
  const { data: household } = useHousehold();
  const { data: wishlist } = useWishlist();
  const addBook = useAddBook();
  const updateProgress = useUpdateReadingProgress();
  const setCategories = useSetBookCategories();
  const deleteWishlistItem = useDeleteWishlistItem();
  const addToWishlist = useAddWishlistItem();

  // What the opener passed ("not found, add it", "bought it" on the wishlist), read once.
  const [start] = useState<AddParams>(() => takePendingAddParams());
  const [round, setRound] = useState(0);

  const [title, setTitle] = useState(start.title ?? '');
  const [authors, setAuthors] = useState(start.authors ?? '');
  const [pages, setPages] = useState('');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [status, setStatus] = useState<ReadingStatus>('want_to_read');
  const [planned, setPlanned] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState('');
  const [finishDate, setFinishDate] = useState(() => dateKey(new Date()));
  const [dateOpen, setDateOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [shelfNote, setShelfNote] = useState('');
  const [shareBook, setShareBook] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);

  const today = dateKey(new Date());
  const yesterday = addDays(today, -1);
  const years = useMemo(() => planYearChoices(planned), [planned]);
  const similar = useMemo(() => similarBook(library, title), [library, title]);
  const onWishlist = useMemo(() => findWishlistMatch(wishlist, title.trim(), parseAuthors(authors)), [wishlist, title, authors]);

  // Back to a clean form for "Add another".
  function reset() {
    setTitle('');
    setAuthors('');
    setPages('');
    setTitleError(null);
    setCoverUrl(null);
    setCoverError(null);
    setStatus('want_to_read');
    setPlanned(null);
    setCurrentPage('');
    setFinishDate(dateKey(new Date()));
    setMoreOpen(false);
    setCategoryIds([]);
    setShelfNote('');
    setError(null);
    setAdded(null);
    setRound((value) => value + 1);
  }

  async function pickCover() {
    if (!user || coverUploading) return;
    setCoverUploading(true);
    setCoverError(null);
    try {
      const url = await pickAndUploadBookCover(user.id, t);
      if (url) setCoverUrl(url);
    } catch (cause) {
      setCoverError(describeError(cause, t));
    } finally {
      setCoverUploading(false);
    }
  }

  async function dropCover(file: File) {
    if (!user || coverUploading) return;
    setCoverUploading(true);
    setCoverError(null);
    try {
      const url = await uploadDroppedBookCover(user.id, file);
      if (url) setCoverUrl(url);
      else setCoverError(t('manual.coverNotImage'));
    } catch (cause) {
      setCoverError(describeError(cause, t));
    } finally {
      setCoverUploading(false);
    }
  }

  const { ref: coverDropRef, isDragOver: coverDragOver } = useImageDropZone(dropCover, !coverUploading);

  function candidate() {
    const parsedPages = Number(pages);
    return {
      ...emptyCandidate(),
      title: title.trim(),
      authors: parseAuthors(authors),
      page_count: Number.isFinite(parsedPages) && parsedPages > 0 ? parsedPages : null,
      cover_url: coverUrl,
    };
  }

  async function save() {
    if (!title.trim()) {
      setTitleError(t('manual.titleRequired'));
      return;
    }
    setError(null);
    const book = candidate();
    try {
      const { userBookId } = await addBook.mutateAsync({
        candidate: book,
        shelfNote,
        readingStatus: status,
        condition: null,
        householdId: household && shareBook ? household.household.id : null,
      });

      // What the chosen status asks for. These are extras: a failure must not lose the book just added.
      const patch: Parameters<typeof updateProgress.mutateAsync>[0]['patch'] = {};
      if (status === 'want_to_read' && planned) patch.planned_year = planned;
      if (status === 'reading') {
        patch.date_started = today;
        const page = Math.floor(Number(currentPage));
        if (Number.isFinite(page) && page > 0) patch.current_page = page;
      }
      if (status === 'finished') patch.date_finished = finishDate;
      if (Object.keys(patch).length > 0) {
        try {
          await updateProgress.mutateAsync({ userBookId, patch });
        } catch {
          // Recoverable from the book's own screen.
        }
      }

      if (categoryIds.length > 0) {
        try {
          await setCategories.mutateAsync({ userBookId, categoryIds, previous: [] });
        } catch {
          // Recoverable from the book's own screen.
        }
      }

      // Adding a book someone had wished for clears the wish, whatever way they got here.
      for (const match of (wishlist ?? []).filter((item) => isSameWishlistBook(item, book.title, book.authors))) {
        try {
          await deleteWishlistItem.mutateAsync(match.id);
        } catch {
          // Recoverable from the wishlist screen.
        }
      }

      if (status === 'finished') celebrateFinish({ id: userBookId, title: book.title, authors: book.authors });
      setAdded({ kind: 'library', title: book.title, status, userBookId });
    } catch (cause) {
      setError(describeError(cause, t));
    }
  }

  async function saveToWishlist() {
    if (!title.trim()) {
      setTitleError(t('manual.titleRequired'));
      return;
    }
    setError(null);
    try {
      await addToWishlist.mutateAsync({ title: title.trim(), authors: parseAuthors(authors) });
      setAdded({ kind: 'wishlist', title: title.trim(), status: 'want_to_read', userBookId: null });
    } catch (cause) {
      setError(describeError(cause, t));
    }
  }

  function done() {
    if (added?.kind === 'library') goToTab('library');
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  // Esc leaves the page on a computer, like the other pages.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !dateOpen) done();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // done only reads the router and `added`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateOpen, added]);

  if (added) {
    return (
      <View style={styles.fill}>
        <BackHeader size="form" label={t('tabs.add')} onBack={done} />
        <Screen size="form">
          <View style={[styles.doneBox, { gap: theme.spacing.md }]}>
            <View style={[styles.okCircle, { backgroundColor: theme.colors.primary }]}>
              <Ionicons name="checkmark" size={34} color={theme.colors.textInverted} />
            </View>
            <Text variant="title" style={{ textAlign: 'center' }}>
              {added.kind === 'library' ? t('add.added') : t('add.addedWishlist')}
            </Text>
            <Text variant="body" color="textMuted" style={{ textAlign: 'center' }}>
              {added.kind === 'library' ? `${added.title} · ${t(`status.${added.status}`)}` : added.title}
            </Text>
            <View style={{ gap: theme.spacing.sm, width: '100%', marginTop: theme.spacing.md }}>
              <Button title={t('add.another')} block onPress={reset} />
              {added.userBookId ? (
                <Button title={t('add.openBook')} variant="ghost" block onPress={() => router.replace(`/book/${added.userBookId}`)} />
              ) : null}
              <Button title={t('add.done')} variant="ghost" block onPress={done} />
            </View>
          </View>
        </Screen>
      </View>
    );
  }

  const busy = addBook.isPending || addToWishlist.isPending;

  return (
    <View style={styles.fill}>
      <BackHeader size="form" label={t('tabs.add')} />
      <Screen
        size="form"
        scroll
        footer={
          <View style={{ gap: theme.spacing.xs }}>
            <Button title={t('add.addToLibrary')} fullWidth loading={addBook.isPending} disabled={busy} onPress={save} />
            <Button title={t('add.wishlistInstead')} variant="ghost" fullWidth loading={addToWishlist.isPending} disabled={busy} onPress={saveToWishlist} />
          </View>
        }
      >
        <View key={round} style={[styles.page, { gap: theme.spacing.lg, paddingTop: theme.spacing.md }]}>
          <Text variant="display">{t('add.title')}</Text>

          <View style={[styles.topRow, { gap: theme.spacing.md }]}>
            {/* The drop target is this outer View, not the Pressable inside it: react-native-web's Pressable wires its
                own pointer handling onto the same node, which stops native HTML5 drag events arriving reliably. */}
            <View
              ref={coverDropRef}
              style={[
                { width: 80, paddingRight: 8, paddingBottom: 8 },
                Platform.OS === 'web' && { borderRadius: theme.radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: coverDragOver ? theme.colors.primary : theme.colors.borderStrong, padding: 2 },
              ]}
            >
              <Pressable
                onPress={pickCover}
                disabled={coverUploading}
                accessibilityRole="button"
                accessibilityLabel={coverUrl ? t('manual.changeCover') : t('manual.addCover')}
                style={({ pressed }) => [{ opacity: pressed || coverUploading ? 0.7 : 1 }]}
              >
                <BookCover uri={coverUrl} title={title || t('manual.bookTitle')} width={72} radius={theme.radius.sm} />
                <View style={[styles.coverBadge, { backgroundColor: theme.colors.primary }]}>
                  <Ionicons name={coverUploading ? 'cloud-upload-outline' : 'camera-outline'} size={14} color={theme.colors.textInverted} />
                </View>
              </Pressable>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: theme.spacing.md }}>
              <TextField
                label={t('manual.bookTitle')}
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  if (titleError) setTitleError(null);
                }}
                error={titleError}
                autoFocus={!start.title}
              />
              <AuthorsField label={t('manual.authors')} value={authors} onChangeText={setAuthors} />
            </View>
          </View>

          {coverError ? (
            <Text variant="caption" color="danger">
              {coverError}
            </Text>
          ) : null}

          {similar ? (
            <View style={[styles.note, { backgroundColor: theme.colors.warningSoft, borderRadius: theme.radius.md }]}>
              <Text variant="caption" color="textMuted" style={{ flex: 1 }}>
                {t('add.similar', { title: similar.title })}
              </Text>
              <Pressable onPress={() => router.push(`/book/${similar.id}`)} hitSlop={8} accessibilityRole="button">
                <Text variant="label" color="primary">
                  {t('add.openIt')}
                </Text>
              </Pressable>
            </View>
          ) : null}
          {onWishlist ? (
            <Text variant="caption" color="textMuted">
              {t('add.onWishlist')}
            </Text>
          ) : null}

          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="label" color="textMuted">
              {t('book.readingStatusLabel')}
            </Text>
            <View style={[styles.statusRow, { backgroundColor: theme.colors.surfaceSunken, borderRadius: theme.radius.lg }]}>
              {READING_STATUSES.map((option) => {
                const selected = status === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setStatus(option)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.statusButton,
                      { borderRadius: theme.radius.md },
                      selected && { backgroundColor: theme.scheme === 'dark' ? theme.colors.surfaceRaised2 : theme.colors.surfaceRaised, ...theme.shadow.card },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text variant="label" numberOfLines={1} style={{ color: selected ? theme.colors.text : theme.colors.textMuted, fontWeight: selected ? '700' : '600' }}>
                      {t(`status.${option}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {status === 'want_to_read' ? (
              <View style={[styles.context, { borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.lg, gap: theme.spacing.sm }]}>
                <Text variant="label" color="textMuted">
                  {t('plan.title')}
                </Text>
                <View style={styles.chips}>
                  {years.map((year) => (
                    <Chip key={year} label={String(year)} selected={planned === year} onPress={() => setPlanned(planned === year ? null : year)} />
                  ))}
                  <Chip label={t('plan.someday')} selected={planned === null} onPress={() => setPlanned(null)} />
                </View>
              </View>
            ) : null}

            {status === 'reading' ? (
              <View style={[styles.context, { borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.lg }]}>
                <TextField label={t('add.currentPage')} value={currentPage} onChangeText={(value) => setCurrentPage(value.replace(/[^0-9]/g, ''))} keyboardType="number-pad" inputMode="numeric" maxLength={5} />
              </View>
            ) : null}

            {status === 'finished' ? (
              <View style={[styles.context, { borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.lg, gap: theme.spacing.sm }]}>
                <Text variant="label" color="textMuted">
                  {t('finish.title')}
                </Text>
                <View style={styles.chips}>
                  <Chip label={t('finish.today')} selected={finishDate === today} onPress={() => setFinishDate(today)} />
                  <Chip label={t('finish.yesterday')} selected={finishDate === yesterday} onPress={() => setFinishDate(yesterday)} />
                  <Chip
                    label={finishDate !== today && finishDate !== yesterday ? formatDate(finishDate, locale) : t('finish.pick')}
                    selected={finishDate !== today && finishDate !== yesterday}
                    onPress={() => setDateOpen(true)}
                  />
                </View>
              </View>
            ) : null}
          </View>

          <TextField label={t('add.pagesOptional')} value={pages} onChangeText={setPages} keyboardType="number-pad" inputMode="numeric" maxLength={5} />

          <Pressable onPress={() => setMoreOpen((value) => !value)} accessibilityRole="button" accessibilityState={{ expanded: moreOpen }} hitSlop={8} style={styles.moreToggle}>
            <Ionicons name={moreOpen ? 'chevron-down' : 'chevron-forward'} size={16} color={theme.colors.primary} />
            <Text variant="label" color="primary">
              {t('add.moreDetails')}
            </Text>
          </Pressable>

          {moreOpen ? (
            <View style={{ gap: theme.spacing.lg }}>
              <CategoryPicker label={t('book.categories')} selected={categoryIds} onChange={setCategoryIds} />
              <TextField label={t('book.location')} placeholder={t('book.locationPlaceholder')} value={shelfNote} onChangeText={setShelfNote} maxLength={200} />
              {household ? <Toggle label={t('household.share')} hint={household.household.name} value={shareBook} onChange={setShareBook} /> : null}
            </View>
          ) : null}

          {error ? (
            <Text variant="caption" color="danger">
              {error}
            </Text>
          ) : null}
        </View>
      </Screen>

      <FinishDateSheet visible={dateOpen} initial={finishDate} changing busy={false} onClose={() => setDateOpen(false)} onSave={(date) => {
        setFinishDate(date);
        setDateOpen(false);
      }} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'flex-start' },
  coverBadge: { position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  statusRow: { flexDirection: 'row', padding: 4, gap: 4 },
  statusButton: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 11 },
  context: { padding: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moreToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  doneBox: { alignItems: 'center', paddingTop: 80, width: '100%' },
  okCircle: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
});
