/**
 * The year story as a video: exactly 60 seconds (the longest a social-media story
 * takes), made from the story's own slides. Every slide draws itself from one clock
 * value `t` (seconds since it appeared), so frame N of the video is just "slide X at
 * time t" — no real-time recording, which is also why the result is identical on
 * every device.
 */
export const VIDEO_SECONDS = 60;
export const VIDEO_FPS = 20;
/** A slide needs about 4 s to finish revealing and be read. */
export const MIN_SLIDE_SECONDS = 4;

/** Dropped first when there are too many slides to give each at least MIN_SLIDE_SECONDS. */
const DROP_ORDER = ['journey', 'records', 'author', 'genres', 'best', 'months', 'days'];

export type VideoSegment = {
  /** Index into the story's slide list. */
  slideIndex: number;
  key: string;
  start: number;
  duration: number;
};

export type VideoPlan = { total: number; segments: VideoSegment[] };

/** Splits `total` seconds evenly over the slides, dropping the least interesting ones if they would not fit. */
export function planVideo(keys: string[], total = VIDEO_SECONDS): VideoPlan {
  let kept = keys.map((key, slideIndex) => ({ key, slideIndex }));
  for (const drop of DROP_ORDER) {
    if (kept.length === 0 || total / kept.length >= MIN_SLIDE_SECONDS) break;
    kept = kept.filter((item) => item.key !== drop);
  }
  const per = total / Math.max(1, kept.length);
  const segments = kept.map((item, i) => ({
    slideIndex: item.slideIndex,
    key: item.key,
    start: i * per,
    // The last slide takes whatever is left, so the total is exact whatever the rounding.
    duration: i === kept.length - 1 ? total - i * per : per,
  }));
  return { total, segments };
}

export function frameCount(plan: VideoPlan, fps = VIDEO_FPS): number {
  return Math.round(plan.total * fps);
}

/** Which slide, and how many seconds into it, a given frame shows. */
export function frameAt(plan: VideoPlan, frame: number, fps = VIDEO_FPS): { segment: VideoSegment; t: number } {
  const time = frame / fps;
  let segment = plan.segments[0];
  for (const candidate of plan.segments) {
    if (candidate.start <= time + 1e-9) segment = candidate;
  }
  return { segment, t: Math.max(0, time - segment.start) };
}
