import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import Ionicons from '@/components/Ionicons';
import { Button, Sheet, Text, TextField } from '@/components/ui';
import { BOOK_FORMATS, BOOK_ORIGINS, toMinutes, type BookFormat, type BookOrigin } from '@/lib/bookFormat';
import { emptyCandidate } from '@/lib/books/metadata';
import { describeError } from '@/lib/errors';
import { dateKey } from '@/lib/finishDate';
import { parseAuthors } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useAddBook, useUpdateReadingProgress } from '@/lib/queries/library';
import { useTheme } from '@/theme';

const FORMAT_ICONS: Record<BookFormat, keyof typeof Ionicons.glyphMap> = { paper: 'book-outline', ebook: 'phone-portrait-outline', audio: 'headset-outline' };
const GREEN = '#1F5C4A';

/**
 * "Another book": start reading something that is not on the reader's shelf — an e-book, an audiobook, a book
 * borrowed from a friend or the library, or read online. It is saved as a copy in the library (marked with its
 * format and where it comes from, never listed for exchange or sale) and starts in "reading", so the timer,
 * progress, goals, stats and the finished celebration all work as for any book.
 */
export function StartOtherBookSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const addBook = useAddBook();
  const updateProgress = useUpdateReadingProgress();

  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [format, setFormat] = useState<BookFormat>('ebook');
  const [origin, setOrigin] = useState<BookOrigin>('mine');
  const [borrowedFrom, setBorrowedFrom] = useState('');
  const [pages, setPages] = useState('');
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A fresh form each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setTitle('');
    setAuthors('');
    setFormat('ebook');
    setOrigin('mine');
    setBorrowedFrom('');
    setPages('');
    setHours('');
    setMinutes('');
    setTitleError(null);
    setError(null);
  }, [visible]);

  async function start() {
    if (!title.trim()) {
      setTitleError(t('other.titleRequired'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const pageCount = Number(pages);
      const duration = format === 'audio' ? toMinutes(hours, minutes) : 0;
      const candidate = {
        ...emptyCandidate(),
        title: title.trim(),
        authors: parseAuthors(authors),
        page_count: format !== 'audio' && Number.isFinite(pageCount) && pageCount > 0 ? Math.floor(pageCount) : null,
      };
      const isPlain = format === 'paper' && origin === 'mine';
      const { userBookId } = await addBook.mutateAsync({
        candidate,
        readingStatus: 'reading',
        extras: isPlain
          ? undefined
          : { format, origin, borrowed_from: origin === 'borrowed' && borrowedFrom.trim() ? borrowedFrom.trim() : null, duration_minutes: duration > 0 ? duration : null },
      });
      try {
        await updateProgress.mutateAsync({ userBookId, patch: { date_started: dateKey(new Date()) } });
      } catch {
        // The book is there and reading; the start date can be fixed from its page.
      }
      onClose();
    } catch (cause) {
      setError(describeError(cause, t));
    } finally {
      setSaving(false);
    }
  }

  const heading = (label: string) => (
    <Text variant="micro" color="textMuted" style={{ fontWeight: '800', letterSpacing: 1.2, marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm }}>
      {label}
    </Text>
  );

  return (
    <Sheet visible={visible} onClose={onClose} title={t('other.title')}>
      <Text variant="caption" color="textMuted">
        {t('other.note')}
      </Text>

      {heading(t('other.book'))}
      <View style={{ gap: theme.spacing.sm }}>
        <TextField label={t('other.titleField')} value={title} onChangeText={(value) => { setTitle(value); setTitleError(null); }} error={titleError ?? undefined} autoFocus />
        <TextField label={t('other.authorField')} value={authors} onChangeText={setAuthors} />
      </View>

      {heading(t('other.format'))}
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        {BOOK_FORMATS.map((option) => {
          const selected = format === option;
          return (
            <Pressable
              key={option}
              onPress={() => setFormat(option)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: theme.radius.lg, borderWidth: 2, borderColor: selected ? GREEN : theme.colors.border, backgroundColor: selected ? `${GREEN}24` : theme.colors.surfaceRaised },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons name={FORMAT_ICONS[option]} size={22} color={selected ? GREEN : theme.colors.textMuted} />
              <Text variant="label" style={{ fontWeight: '700' }}>
                {t(`other.format.${option}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {heading(t('other.origin'))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {BOOK_ORIGINS.map((option) => {
          const selected = origin === option;
          return (
            <Pressable
              key={option}
              onPress={() => setOrigin(option)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: selected ? GREEN : theme.colors.border, backgroundColor: selected ? GREEN : theme.colors.surfaceRaised }}
            >
              <Text variant="label" style={{ fontWeight: '700', color: selected ? '#FFFFFF' : theme.colors.text }}>
                {t(`other.origin.${option}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {origin === 'borrowed' ? (
        <TextField containerStyle={{ marginTop: theme.spacing.sm }} label={t('other.borrowedFrom')} value={borrowedFrom} onChangeText={setBorrowedFrom} />
      ) : null}

      {heading(format === 'audio' ? t('other.length') : t('other.pages'))}
      {format === 'audio' ? (
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <TextField containerStyle={{ flex: 1 }} label={t('other.hours')} value={hours} onChangeText={(v) => setHours(v.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" inputMode="numeric" />
          <TextField containerStyle={{ flex: 1 }} label={t('other.minutes')} value={minutes} onChangeText={(v) => setMinutes(v.replace(/[^0-9]/g, '').slice(0, 2))} keyboardType="number-pad" inputMode="numeric" />
        </View>
      ) : (
        <TextField label={t('book.pages')} value={pages} onChangeText={(v) => setPages(v.replace(/[^0-9]/g, '').slice(0, 5))} keyboardType="number-pad" inputMode="numeric" />
      )}

      {error ? (
        <Text variant="caption" color="danger" style={{ marginTop: theme.spacing.sm }}>
          {error}
        </Text>
      ) : null}

      <Button title={t('other.start')} block loading={saving} onPress={() => void start()} style={{ marginTop: theme.spacing.lg }} />
    </Sheet>
  );
}
