import { booksForScope, chunkBooks, totalPages, type BooksCardData, type ShareScope, type ShareStyle } from './booksShare';
import { formatMonthName } from './format';
import type { Locale, MessageKey } from './i18n';

type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

type Entry = Parameters<typeof booksForScope>[0][number];

const spaced = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** "2026-12" → "December" in the reader's language, with a capital. */
function monthLabel(key: string, locale: Locale): string {
  const [year, month] = key.split('-').map(Number);
  const name = formatMonthName(new Date(year, month - 1, 1), locale);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** The pictures for a scope, style and size: one data object per picture, ready to be drawn. */
export function buildBooksCards(input: {
  entries: Entry[];
  scope: ShareScope;
  style: ShareStyle;
  per: number;
  year: number;
  month: string | null;
  t: Translate;
  locale: Locale;
}): BooksCardData[] {
  const { t, locale, scope } = input;
  const books = booksForScope(input.entries, scope, { year: input.year, month: input.month });
  if (books.length === 0) return [];

  const title =
    scope === 'year'
      ? t('share.books.cardYear', { year: input.year })
      : scope === 'month' && input.month
        ? t('share.books.cardMonth', { month: monthLabel(input.month, locale) })
        : t('share.books.cardAll');
  const subtitle =
    scope === 'year'
      ? t('share.books.subYear', { count: books.length, pages: spaced(totalPages(books)) })
      : scope === 'month'
        ? t('share.books.subMonth', { count: books.length })
        : t('share.books.subAll', { count: books.length });

  const pages = chunkBooks(books, input.per);
  return pages.map((chunk, index) => ({
    style: input.style,
    per: input.per,
    kicker: 'SHELFIEE',
    title,
    subtitle,
    page: `${index + 1} / ${pages.length}`,
    url: 'shelfiee.uz',
    books: chunk.map((book) => ({ id: book.id, title: book.title, authors: book.authors, coverUrl: book.cover_url })),
  }));
}
