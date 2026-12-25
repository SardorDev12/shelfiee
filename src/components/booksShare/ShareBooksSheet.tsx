import { createRef, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { BooksShareCard } from '@/components/booksShare/BooksShareCard';
import { canSaveBooksImages, saveBooksImages, shareBooksImages } from '@/components/booksShare/shareBooksImages';
import { CARD_H, CARD_W, SHARE_PALETTES, SHARE_PER_IMAGE, booksForScope, monthsWithBooks, type ShareScope, type ShareStyle, type SharePerImage } from '@/lib/booksShare';
import { buildBooksCards } from '@/lib/booksShareCards';
import { formatMonthYear } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/theme';
import type { LibraryEntry } from '@/types/database';

const STYLES: ShareStyle[] = ['shelf', 'sunset', 'paper'];
const PREVIEW_SCALE = 0.3;
const GREEN = '#1F5C4A';

/**
 * "Share as images": pick which finished books (this year, everything, one month), a style and how many
 * books go on a picture, look at the pictures, and share them all at once. Phones capture the real cards
 * (kept off screen below); the web draws them on a canvas.
 */
export function ShareBooksSheet({ visible, onClose, entries, initialScope = 'year' }: { visible: boolean; onClose: () => void; entries: LibraryEntry[]; initialScope?: ShareScope }) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const year = new Date().getFullYear();

  const months = useMemo(() => monthsWithBooks(entries), [entries]);
  const yearCount = useMemo(() => booksForScope(entries, 'year', { year }).length, [entries, year]);
  const allCount = useMemo(() => booksForScope(entries, 'all', { year }).length, [entries, year]);

  const [scope, setScope] = useState<ShareScope>(initialScope);
  const [month, setMonth] = useState<string | null>(months[0] ?? null);
  const [style, setStyle] = useState<ShareStyle>('shelf');
  const [per, setPer] = useState<SharePerImage>(9);
  const [busy, setBusy] = useState(false);

  // Each time the sheet opens it starts on the scope of the page it was opened from (this year when there are no books yet this year).
  useEffect(() => {
    if (!visible) return;
    setScope(initialScope === 'year' && yearCount === 0 ? 'all' : initialScope);
    setMonth(months[0] ?? null);
  }, [visible, initialScope, yearCount, months]);

  const cards = useMemo(
    () => buildBooksCards({ entries, scope, style, per, year, month, t, locale }),
    [entries, scope, style, per, year, month, t, locale]
  );
  const cardRefs = useMemo(() => cards.map(() => createRef<View>()), [cards]);
  const message = t('share.books.message');

  async function onShare() {
    if (busy || cards.length === 0) return;
    setBusy(true);
    try {
      const done = await shareBooksImages({ cards, cardRefs, message, dialogTitle: t('share.books.title') });
      if (done) onClose();
    } finally {
      setBusy(false);
    }
  }

  async function onSave() {
    if (busy || cards.length === 0) return;
    setBusy(true);
    try {
      if (await saveBooksImages(cards)) onClose();
    } finally {
      setBusy(false);
    }
  }

  const option = (label: string, selected: boolean, onPress: () => void, key?: string) => (
    <Pressable
      key={key ?? label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 10,
          paddingHorizontal: 6,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          borderColor: selected ? GREEN : theme.colors.border,
          backgroundColor: selected ? GREEN : theme.colors.surfaceRaised,
        },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text variant="label" numberOfLines={1} style={{ fontWeight: '700', color: selected ? '#FFFFFF' : theme.colors.text }}>
        {label}
      </Text>
    </Pressable>
  );

  const heading = (label: string) => (
    <Text variant="micro" color="textMuted" style={{ fontWeight: '800', letterSpacing: 1.2, marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm }}>
      {label}
    </Text>
  );

  return (
    <>
      <Sheet visible={visible} onClose={onClose} title={t('share.books.title')}>
        <Text variant="caption" color="textMuted">
          {cards.length > 0 ? t('share.books.note', { count: cards.length }) : t('share.books.empty')}
        </Text>

        {heading(t('share.books.which'))}
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          {option(t('share.books.scopeYear', { count: yearCount }), scope === 'year', () => setScope('year'))}
          {option(t('share.books.scopeAll', { count: allCount }), scope === 'all', () => setScope('all'))}
          {option(t('share.books.scopeMonth'), scope === 'month', () => setScope('month'))}
        </View>
        {scope === 'month' && months.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.spacing.sm, paddingTop: theme.spacing.sm }}>
            {months.slice(0, 18).map((key) => (
              <Pressable
                key={key}
                onPress={() => setMonth(key)}
                accessibilityRole="button"
                accessibilityState={{ selected: month === key }}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: theme.radius.pill, backgroundColor: month === key ? GREEN : theme.colors.surfaceSunken }}
              >
                <Text variant="label" style={{ fontWeight: '700', color: month === key ? '#FFFFFF' : theme.colors.text }}>
                  {formatMonthYear(`${key}-01`, locale)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {heading(t('share.books.style'))}
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          {STYLES.map((key) => {
            const selected = style === key;
            const palette = SHARE_PALETTES[key];
            const label = t(key === 'shelf' ? 'share.books.styleShelf' : key === 'sunset' ? 'share.books.styleSunset' : 'share.books.stylePaper');
            return (
              <Pressable
                key={key}
                onPress={() => setStyle(key)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={{ flex: 1, alignItems: 'center', gap: 4, borderRadius: 14, borderWidth: 2, borderColor: selected ? '#E2C37C' : 'transparent', padding: 2 }}
              >
                <View style={{ width: '100%', height: 62, borderRadius: 11, backgroundColor: palette.background, overflow: 'hidden' }}>
                  <View style={{ position: 'absolute', left: 8, right: 8, bottom: 12, height: 5, borderRadius: 2, backgroundColor: palette.plank }} />
                  <View style={{ position: 'absolute', left: 14, bottom: 17, width: 14, height: 24, borderRadius: 2, backgroundColor: '#E2B456' }} />
                  <View style={{ position: 'absolute', left: 32, bottom: 17, width: 14, height: 32, borderRadius: 2, backgroundColor: '#7A3E9B' }} />
                  <View style={{ position: 'absolute', left: 50, bottom: 17, width: 14, height: 20, borderRadius: 2, backgroundColor: '#33607F' }} />
                </View>
                <Text variant="micro" color={selected ? 'text' : 'textMuted'} style={{ fontWeight: '700' }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {heading(t('share.books.per'))}
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>{SHARE_PER_IMAGE.map((n) => option(String(n), per === n, () => setPer(n), `per-${n}`))}</View>

        {cards.length > 0 ? (
          <>
            {heading(t('share.books.preview'))}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.spacing.sm }}>
              {cards.map((card, index) => (
                <View key={index} style={{ width: CARD_W * PREVIEW_SCALE, height: CARD_H * PREVIEW_SCALE, borderRadius: 10, overflow: 'hidden' }} pointerEvents="none">
                  <View style={{ position: 'absolute', left: -(CARD_W * (1 - PREVIEW_SCALE)) / 2, top: -(CARD_H * (1 - PREVIEW_SCALE)) / 2, transform: [{ scale: PREVIEW_SCALE }] }}>
                    <BooksShareCard card={card} />
                  </View>
                </View>
              ))}
            </ScrollView>
          </>
        ) : null}

        <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.lg }}>
          {canSaveBooksImages ? (
            <View style={{ flex: 1 }}>
              <Button title={t('share.books.save')} variant="secondary" block disabled={busy || cards.length === 0} onPress={onSave} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button
              title={busy ? t('share.books.working') : t('share.books.share', { count: cards.length })}
              icon="share-outline"
              block
              loading={busy}
              disabled={busy || cards.length === 0}
              onPress={onShare}
            />
          </View>
        </View>
      </Sheet>

      {/* The full-size pictures phones capture, kept off screen while the sheet is open. */}
      {Platform.OS !== 'web' && visible
        ? cards.map((card, index) => (
            <View key={`${card.style}-${card.per}-${index}`} pointerEvents="none" style={{ position: 'absolute', left: -5000, top: 0 }}>
              <BooksShareCard ref={cardRefs[index]} card={card} />
            </View>
          ))
        : null}
    </>
  );
}
