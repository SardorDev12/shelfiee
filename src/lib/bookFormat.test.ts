import { describe, expect, it } from 'vitest';

import { hasFormatMark, hoursAndMinutes, listenedMinutes, percentFromListened, toMinutes } from './bookFormat';

describe('hasFormatMark', () => {
  it('is false for an ordinary paper book of the reader', () => {
    expect(hasFormatMark({})).toBe(false);
    expect(hasFormatMark({ format: 'paper', origin: 'mine' })).toBe(false);
  });
  it('is true for another format or origin', () => {
    expect(hasFormatMark({ format: 'audio' })).toBe(true);
    expect(hasFormatMark({ format: 'paper', origin: 'borrowed' })).toBe(true);
  });
});

describe('hoursAndMinutes / toMinutes', () => {
  it('splits and joins minutes', () => {
    expect(hoursAndMinutes(400)).toEqual({ hours: 6, minutes: 40 });
    expect(hoursAndMinutes(59)).toEqual({ hours: 0, minutes: 59 });
    expect(toMinutes('6', '40')).toBe(400);
  });
  it('treats empty or bad boxes as zero', () => {
    expect(toMinutes('', '')).toBe(0);
    expect(toMinutes('x', '15')).toBe(15);
    expect(toMinutes('-2', '5')).toBe(5);
  });
});

describe('listened minutes and percent', () => {
  it('works out the minutes listened from the percent', () => {
    expect(listenedMinutes({ duration_minutes: 400, progress_percent: 20 })).toBe(80);
  });
  it('is null when the length is unknown', () => {
    expect(listenedMinutes({ duration_minutes: null, progress_percent: 20 })).toBeNull();
  });
  it('works out the percent from the minutes, within 0 to 100', () => {
    expect(percentFromListened(80, 400)).toBe(20);
    expect(percentFromListened(500, 400)).toBe(100);
    expect(percentFromListened(10, null)).toBeNull();
  });
});
