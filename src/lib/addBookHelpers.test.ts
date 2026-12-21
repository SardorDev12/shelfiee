import { describe, expect, it } from 'vitest';

import { similarBook } from './addBookHelpers';

const library = [{ title: 'Salt & Stars', id: 'a' }, { title: 'Ota', id: 'b' }, { title: 'Qalbingga quloq sol', id: 'c' }];

describe('similarBook', () => {
  it('finds the same title however it is typed', () => {
    expect(similarBook(library, 'salt & stars')?.id).toBe('a');
    expect(similarBook(library, 'QALBINGGA')?.id).toBe('c');
  });
  it('finds a title inside what was typed', () => {
    expect(similarBook(library, 'Salt & Stars (2nd edition)')?.id).toBe('a');
  });
  it('waits for three letters', () => {
    expect(similarBook(library, 'Sa')).toBeNull();
    expect(similarBook(library, '')).toBeNull();
    expect(similarBook(undefined, 'Salt')).toBeNull();
  });
  it('returns nothing when nothing looks alike', () => {
    expect(similarBook(library, 'Mudarris')).toBeNull();
  });
});
