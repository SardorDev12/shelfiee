import { formatMonthName } from '@/lib/format';
import type { useI18n } from '@/lib/i18n';
import type { PersonaKey, YearReview } from '@/lib/yearInReview';

type Translate = ReturnType<typeof useI18n>['t'];
type Locale = ReturnType<typeof useI18n>['locale'];

export const PERSONA_EMOJI: Record<PersonaKey, string> = { steady: '🔥', marathon: '🏔️', sprinter: '⚡', explorer: '🧭', bookworm: '📚' };

export type ShareCardData = {
  title: string;
  name: string;
  tiles: { value: string; label: string }[];
  chips: string[];
  brand: string;
  url: string;
};

/** 3951 → "3 951". */
const spaced = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/**
 * What the shareable picture of the year says — one source for both ways of
 * drawing it (the React Native view captured on phones, the canvas on the web).
 */
export function buildShareCard(input: {
  review: YearReview;
  name: string;
  tr: Translate;
  locale: Locale;
  categoryLabel: (id: string) => string;
}): ShareCardData {
  const { review, tr, locale } = input;
  const chips: string[] = [];
  if (review.bestMonth) chips.push(`📅 ${formatMonthName(new Date(2000, review.bestMonth.month, 1), locale)}`);
  if (review.categories[0]) chips.push(`📖 ${input.categoryLabel(review.categories[0].id)}`);
  if (review.longestStreak > 1) chips.push(`🔥 ${review.longestStreak}`);
  return {
    title: tr('yir.summary.title', { year: review.year }),
    name: input.name,
    tiles: [
      { value: String(review.booksFinished), label: tr('yir.summary.books') },
      { value: spaced(review.pagesRead), label: tr('yir.summary.pages') },
      { value: String(review.activeDays), label: tr('yir.summary.days') },
      { value: PERSONA_EMOJI[review.persona], label: tr(`yir.persona.${review.persona}`) },
    ],
    chips,
    brand: 'Shelfiee',
    url: 'shelfiee.uz',
  };
}

/** The invite link in every shared story: opens the year story in the app (sign-in first when signed out). Campaign tags only, no reader id. */
export function shareLink(year: number): string {
  return `https://app.shelfiee.uz/reading/year?year=${year}&utm_campaign=year_in_shelfiee_${year}&utm_medium=shared_link`;
}

/**
 * The picture and the text for sharing one story slide: the slide's own number
 * as one big tile, the same card design as the summary. Slides with nothing
 * single to show (intro, summary) fall back to the full summary card.
 */
export function buildSlideShare(input: {
  slideKey: string;
  review: YearReview;
  name: string;
  tr: Translate;
  locale: Locale;
  categoryLabel: (id: string) => string;
}): { card: ShareCardData; message: string } {
  const { slideKey, review, tr, locale } = input;
  const full = buildShareCard(input);
  const header = tr('yir.share.header', { year: review.year });
  const invite = [tr('yir.share.invite'), shareLink(review.year)];

  let tile: { value: string; label: string } | null = null;
  let line: string | null = null;
  switch (slideKey) {
    case 'books':
      tile = { value: String(review.booksFinished), label: tr('yir.summary.books') };
      line = tr('reading.shareBooks', { count: review.booksFinished });
      break;
    case 'pages':
      tile = { value: spaced(review.pagesRead), label: tr('yir.summary.pages') };
      line = tr('reading.sharePages', { count: review.pagesRead });
      break;
    case 'months':
      if (review.bestMonth) {
        const month = formatMonthName(new Date(2000, review.bestMonth.month, 1), locale);
        tile = { value: month, label: tr('yir.months.bestSub', { count: review.bestMonth.books }) };
        line = tr('yir.months.best', { month });
      }
      break;
    case 'days':
      tile = { value: String(review.activeDays), label: tr('yir.days.active') };
      line = review.longestStreak > 1 ? tr('yir.days.streak', { count: review.longestStreak }) : `${review.activeDays} ${tr('yir.days.active')}`;
      break;
    case 'genres':
      if (review.categories[0]) {
        const genre = input.categoryLabel(review.categories[0].id);
        tile = { value: genre, label: tr('yir.genres.title') };
        line = `${tr('yir.genres.title')}: ${genre}`;
      }
      break;
    case 'author':
      if (review.topAuthor) {
        tile = { value: review.topAuthor.name, label: tr('yir.author.count', { count: review.topAuthor.books }) };
        line = `${tr('yir.author.title')}: ${review.topAuthor.name}`;
      }
      break;
    case 'records': {
      const book = review.longest;
      if (book) {
        tile = { value: spaced(book.pages), label: tr('yir.summary.pages') };
        line = `${tr('yir.records.longest')}: ${book.title}`;
      }
      break;
    }
    case 'best':
      if (review.bestRead) {
        tile = { value: review.bestRead.title, label: tr('yir.best.kicker') };
        line = `${tr('yir.best.kicker')}: ${review.bestRead.title}`;
      }
      break;
    case 'journey':
      if (review.first) {
        tile = { value: review.first.title, label: tr('yir.journey.first') };
        line = `${tr('yir.journey.first')}: ${review.first.title}`;
      }
      break;
    case 'persona':
      tile = { value: PERSONA_EMOJI[review.persona], label: tr(`yir.persona.${review.persona}`) };
      line = tr('yir.share.persona', { name: tr(`yir.persona.${review.persona}`), emoji: PERSONA_EMOJI[review.persona] });
      break;
  }

  if (!tile || !line) {
    const lines = [
      header,
      tr('reading.shareBooks', { count: review.booksFinished }),
      review.pagesRead > 0 ? tr('reading.sharePages', { count: review.pagesRead }) : null,
      review.longestStreak > 1 ? tr('yir.days.streak', { count: review.longestStreak }) : null,
      tr('yir.share.persona', { name: tr(`yir.persona.${review.persona}`), emoji: PERSONA_EMOJI[review.persona] }),
      ...invite,
    ].filter((l): l is string => Boolean(l));
    return { card: full, message: lines.join('\n') };
  }
  return { card: { ...full, tiles: [tile], chips: [] }, message: [header, line, ...invite].join('\n') };
}
