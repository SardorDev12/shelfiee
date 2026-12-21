import { describe, expect, it } from 'vitest';

import { overlapOf } from './keyboardOverlap';

describe('overlapOf', () => {
  it('is how far the box reaches below the visible page', () => {
    expect(overlapOf(900, 0, 600)).toBe(300);
    expect(overlapOf(900, 40, 600)).toBe(260);
  });
  it('is zero when the box already ends above the keyboard', () => {
    expect(overlapOf(600, 0, 600)).toBe(0);
    expect(overlapOf(500, 0, 600)).toBe(0);
  });
});
