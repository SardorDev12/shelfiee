import { describe, expect, it } from 'vitest';

import { progressRow } from './progressRow';

describe('progressRow', () => {
  it('says the book is finished when saving a rating, review or finish date alone', () => {
    expect(progressRow({ rating: 4 })).toEqual({ rating: 4, reading_status: 'finished' });
    expect(progressRow({ review: 'Good', rating: null })).toMatchObject({ reading_status: 'finished' });
    expect(progressRow({ date_finished: '2026-12-29' })).toMatchObject({ reading_status: 'finished' });
  });

  it('leaves other changes alone', () => {
    expect(progressRow({ current_page: 12 } as { current_page: number; rating?: number })).toEqual({ current_page: 12 });
    expect(progressRow({ rating: null })).toEqual({ rating: null });
    expect(progressRow({ reading_status: 'reading', rating: null })).toEqual({ reading_status: 'reading', rating: null });
  });
});
