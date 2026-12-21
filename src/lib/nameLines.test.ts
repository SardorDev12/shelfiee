import { describe, expect, it } from 'vitest';

import { nameLines, nameSize } from './nameLines';

describe('nameLines', () => {
  it('keeps a short name on one line', () => {
    expect(nameLines('Chingiz Aytmatov')).toEqual(['Chingiz', 'Aytmatov']);
    expect(nameLines('Ota')).toEqual(['Ota']);
  });
  it('breaks a long name at the space nearest the middle', () => {
    expect(nameLines('Abu Homid G‘azzoliy')).toEqual(['Abu Homid', 'G‘azzoliy']);
    expect(nameLines('Fyodor Mikhailovich Dostoevsky')).toEqual(['Fyodor Mikhailovich', 'Dostoevsky']);
  });
  it('leaves one long word alone', () => {
    expect(nameLines('Konstantinopolitanskiy')).toEqual(['Konstantinopolitanskiy']);
  });
  it('sizes by the longest line', () => {
    expect(nameSize(['Abu Homid', 'G‘azzoliy'])).toBe(44);
    expect(nameSize(['Fyodor Mikhailovich', 'Dostoevsky'])).toBe(26);
  });
});
