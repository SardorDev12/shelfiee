import { describe, expect, it } from 'vitest';

import { cleanRef, refFromSearch } from './attribution';

describe('refFromSearch', () => {
  it('reads ref from the query', () => {
    expect(refFromSearch('?ref=yt-anna')).toBe('yt-anna');
    expect(refFromSearch('ref=yt-anna&x=1')).toBe('yt-anna');
  });
  it('falls back to utm_campaign and prefers ref', () => {
    expect(refFromSearch('?utm_campaign=year_in_shelfiee_2026')).toBe('year_in_shelfiee_2026');
    expect(refFromSearch('?utm_campaign=a&ref=b')).toBe('b');
  });
  it('returns null when there is no usable tag', () => {
    for (const s of [null, undefined, '', '?x=1', '?ref=', '?ref=%20%21']) expect(refFromSearch(s)).toBeNull();
  });
});

describe('cleanRef', () => {
  it('lowercases, strips odd characters and limits the length', () => {
    expect(cleanRef('YT-Anna<script>')).toBe('yt-annascript');
    expect(cleanRef('a'.repeat(100))).toHaveLength(40);
  });
});
