import { describe, expect, it } from 'vitest';

import { frameAt, frameCount, planVideo, VIDEO_FPS } from './videoTimeline';

const FULL = ['intro', 'books', 'pages', 'months', 'days', 'genres', 'author', 'records', 'best', 'journey', 'persona', 'summary'];
const SMALL = ['intro', 'books', 'pages', 'persona', 'summary'];

describe('planVideo', () => {
  it('fills exactly 60 seconds, evenly, for a full story', () => {
    const plan = planVideo(FULL);
    expect(plan.segments).toHaveLength(12);
    expect(plan.segments[0].duration).toBeCloseTo(5);
    const last = plan.segments[plan.segments.length - 1];
    expect(last.start + last.duration).toBeCloseTo(60, 9);
  });

  it('gives a small story longer slides and still fills 60 seconds', () => {
    const plan = planVideo(SMALL);
    expect(plan.segments[0].duration).toBeCloseTo(12);
    const last = plan.segments[plan.segments.length - 1];
    expect(last.start + last.duration).toBeCloseTo(60, 9);
  });

  it('keeps the original slide index of each kept slide, in order', () => {
    const plan = planVideo(FULL);
    expect(plan.segments.map((s) => s.slideIndex)).toEqual(FULL.map((_, i) => i));
    expect(plan.segments.at(-1)?.key).toBe('summary');
  });

  it('drops the least interesting slides when a slide would get under 4 seconds', () => {
    const many = [...FULL, 'a', 'b', 'c', 'd'];
    // 16 slides: 3.75 s each, so the first droppable keys go until each slide has at least 4 s.
    const plan = planVideo(many, 60);
    expect(60 / plan.segments.length).toBeGreaterThanOrEqual(4);
    expect(plan.segments.some((s) => s.key === 'journey')).toBe(false);
    expect(plan.segments.at(-1)?.key).toBe('d');
  });
});

describe('frameAt', () => {
  const plan = planVideo(FULL);

  it('counts 60 s of frames', () => {
    expect(frameCount(plan)).toBe(60 * VIDEO_FPS);
  });

  it('starts every slide at t = 0 and counts up inside it', () => {
    expect(frameAt(plan, 0)).toMatchObject({ segment: { key: 'intro' }, t: 0 });
    const perSlideFrames = 5 * VIDEO_FPS;
    const second = frameAt(plan, perSlideFrames);
    expect(second.segment.key).toBe('books');
    expect(second.t).toBeCloseTo(0);
    expect(frameAt(plan, perSlideFrames + 10).t).toBeCloseTo(10 / VIDEO_FPS);
  });

  it('ends on the summary slide with the last frame', () => {
    const last = frameAt(plan, frameCount(plan) - 1);
    expect(last.segment.key).toBe('summary');
    expect(last.t).toBeLessThan(5);
  });
});
