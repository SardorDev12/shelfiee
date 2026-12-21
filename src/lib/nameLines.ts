/**
 * A long name set big on a slide (the most-read author): broken into at most two lines at the space nearest the
 * middle, so every line has a known height. Letting the text wrap by itself is not safe in the video: the picture
 * is drawn with a font that can be a little wider than the one the page was laid out with, the name then wraps
 * into a line the layout never made room for, and the next element covers it.
 */
export function nameLines(name: string): string[] {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (trimmed.length <= 14) return [trimmed];
  const middle = trimmed.length / 2;
  let best = -1;
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === ' ' && (best === -1 || Math.abs(i - middle) < Math.abs(best - middle))) best = i;
  }
  if (best === -1) return [trimmed];
  return [trimmed.slice(0, best), trimmed.slice(best + 1)];
}

/** Font size (design units) so the longest line fits a phone-wide slide on one line. */
export function nameSize(lines: string[]): number {
  const longest = Math.max(...lines.map((line) => line.length));
  if (longest <= 10) return 44;
  if (longest <= 13) return 38;
  if (longest <= 16) return 32;
  return 26;
}
