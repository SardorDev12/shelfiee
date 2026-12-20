import { describe, expect, it } from 'vitest';

import { coverUrlsOf, withImages } from './videoExportTypes';

const book = (url: string | null) => ({ id: 'x', title: 't', authors: [], coverUrl: url });
const review = {
  shelf: [book('https://a/1.jpg'), book(null), book('https://a/2.jpg')],
  topAuthor: { name: 'A', books: 2, list: [book('https://a/1.jpg')] },
  longest: { ...book('https://a/3.jpg'), pages: 300 },
  shortest: null,
  fastest: null,
  bestRead: { ...book('https://a/4.jpg'), rating: 5 },
  first: null,
  last: null,
};

describe('withImages', () => {
  it('swaps each known cover address, in every place a cover appears', () => {
    const out = withImages(review, { 'https://a/1.jpg': 'data:1', 'https://a/3.jpg': 'data:3' });
    expect(out.shelf[0].coverUrl).toBe('data:1');
    expect(out.topAuthor?.list[0].coverUrl).toBe('data:1');
    expect(out.longest?.coverUrl).toBe('data:3');
  });

  it('uses null for a picture that could not be fetched, so the slide draws its title card', () => {
    const out = withImages(review, { 'https://a/2.jpg': null });
    expect(out.shelf[2].coverUrl).toBeNull();
  });

  it('leaves addresses it was not told about, and books without a cover, alone', () => {
    const out = withImages(review, {});
    expect(out.shelf[0].coverUrl).toBe('https://a/1.jpg');
    expect(out.shelf[1].coverUrl).toBeNull();
    expect(out.bestRead?.coverUrl).toBe('https://a/4.jpg');
  });

  it('does not change the original review', () => {
    withImages(review, { 'https://a/1.jpg': 'data:1' });
    expect(review.shelf[0].coverUrl).toBe('https://a/1.jpg');
  });
});

describe('coverUrlsOf', () => {
  it('lists each distinct cover address once', () => {
    expect(coverUrlsOf(review).sort()).toEqual(['https://a/1.jpg', 'https://a/2.jpg', 'https://a/3.jpg', 'https://a/4.jpg']);
  });
});
