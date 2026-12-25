import { forwardRef } from 'react';
import { Text, View } from 'react-native';

import { BookCover } from '@/components/BookCover';
import Ionicons from '@/components/Ionicons';
import { CARD_H, CARD_W, SHARE_PALETTES, cardLayout, type BooksCardData } from '@/lib/booksShare';

/**
 * One picture of finished books: a title block and the covers standing on
 * planks. Captured at 1080 × 1920 on phones (see shareBooksImages.native.ts); the
 * web draws the same design on a canvas (shareBooksImages.ts). Every position comes
 * from cardLayout(), which both use.
 */
export const BooksShareCard = forwardRef<View, { card: BooksCardData }>(function BooksShareCard({ card }, ref) {
  const palette = SHARE_PALETTES[card.style];
  const layout = cardLayout(card.per);

  return (
    <View ref={ref} collapsable={false} style={{ width: CARD_W, height: CARD_H, backgroundColor: palette.background, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, right: -90, top: -100, backgroundColor: palette.circleA.color, opacity: palette.circleA.opacity }} />
      <View style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, left: -100, bottom: -110, backgroundColor: palette.circleB.color, opacity: palette.circleB.opacity }} />

      <Text style={{ position: 'absolute', left: 22, top: 28, color: palette.kicker, fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 2.6 }}>{card.kicker}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ position: 'absolute', left: 22, right: 22, top: 44, color: palette.text, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6 }}>
        {card.title}
      </Text>
      <Text numberOfLines={1} style={{ position: 'absolute', left: 22, right: 22, top: 82, color: palette.text, opacity: 0.85, fontSize: 13, lineHeight: 18, fontWeight: '600' }}>
        {card.subtitle}
      </Text>

      {Array.from({ length: layout.rows }, (_, row) => {
        const y = layout.top + row * layout.stepY;
        const rowBooks = card.books.slice(row * layout.cols, (row + 1) * layout.cols);
        if (rowBooks.length === 0) return null;
        return (
          <View key={row}>
            <View style={{ position: 'absolute', left: 0, right: 0, top: y + layout.coverH, height: 6, backgroundColor: palette.plank }} />
            {rowBooks.map((book, col) => (
              <View
                key={book.id}
                style={{ position: 'absolute', left: layout.left + col * layout.stepX, top: y, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 3 } }}
              >
                <BookCover uri={book.coverUrl} title={book.title} authors={book.authors} width={layout.coverW} radius={3} />
                <View style={{ position: 'absolute', top: 4, right: 4, width: 14, height: 14, borderRadius: 7, backgroundColor: '#1F7A5C', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="checkmark" size={9} color="#FFFFFF" />
                </View>
              </View>
            ))}
          </View>
        );
      })}

      <Text style={{ position: 'absolute', left: 22, bottom: 22, color: palette.text, opacity: 0.9, fontSize: 11, lineHeight: 14, fontWeight: '700' }}>{card.page}</Text>
      <Text style={{ position: 'absolute', right: 22, bottom: 22, color: palette.text, opacity: 0.9, fontSize: 11, lineHeight: 14, fontWeight: '800' }}>{card.url}</Text>
    </View>
  );
});
