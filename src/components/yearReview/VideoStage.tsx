import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import type { useI18n } from '@/lib/i18n';
import type { YearReview } from '@/lib/yearInReview';

import { withImages } from '@/features/yearReview/videoExportTypes';

import type { SlideDef } from './Slides';

type Translate = ReturnType<typeof useI18n>['t'];
type Locale = ReturnType<typeof useI18n>['locale'];

/** The video's size in pixels; 9:16 like a story. */
export const VIDEO_WIDTH = 720;
export const VIDEO_HEIGHT = 1280;

export type VideoStageHandle = {
  /** Draws one slide at time `t` and resolves once it is on screen, ready to be captured. */
  show: (slideIndex: number, t: number) => Promise<void>;
  /** Replaces picture addresses (covers, the avatar) with ones that can be drawn into a video: data: addresses, or null. */
  setImages: (images: Record<string, string | null>) => void;
  /** The view to capture: a DOM element on the web, a native view on phones. */
  node: () => unknown;
};

const noop = () => {};

/**
 * An off-screen, non-interactive copy of the story at video size, drawn one frame at a
 * time. The slides are pure functions of `t`, so showing slide X at time t gives exactly
 * the frame the video needs.
 */
export const VideoStage = forwardRef<
  VideoStageHandle,
  {
    slides: SlideDef[];
    review: YearReview;
    name: string;
    avatarUrl: string | null;
    locale: Locale;
    tr: Translate;
    categoryLabel: (id: string) => string;
  }
>(function VideoStage({ slides, review, name, avatarUrl, locale, tr, categoryLabel }, ref) {
  const [frame, setFrame] = useState({ slideIndex: 0, t: 0 });
  const [images, setImages] = useState<Record<string, string | null>>({});
  const viewRef = useRef<View>(null);
  const waiting = useRef<(() => void) | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      show: (slideIndex, t) =>
        new Promise<void>((resolve) => {
          waiting.current = resolve;
          setFrame({ slideIndex, t });
        }),
      setImages: (next) => setImages(next),
      node: () => viewRef.current,
    }),
    []
  );

  // After React has put the new frame on screen, give the browser or the phone two animation frames to paint it.
  useLayoutEffect(() => {
    const done = waiting.current;
    if (!done) return;
    waiting.current = null;
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  }, [frame]);

  const slide = slides[Math.min(frame.slideIndex, slides.length - 1)];
  const drawnReview = useMemo(() => withImages(review, images), [review, images]);
  const drawnAvatar = avatarUrl && avatarUrl in images ? images[avatarUrl] : avatarUrl;
  return (
    <View
      ref={viewRef}
      id="video-stage"
      collapsable={false}
      pointerEvents="none"
      aria-hidden
      style={{
        position: 'absolute',
        // On the web it sits at the page's origin, behind everything (an offset position would be copied
        // into the picture and the frame would come out empty); on a phone it is moved off screen.
        left: Platform.OS === 'web' ? 0 : -5000,
        top: 0,
        zIndex: Platform.OS === 'web' ? -1 : undefined,
        width: VIDEO_WIDTH,
        height: VIDEO_HEIGHT,
        overflow: 'hidden',
        backgroundColor: '#000',
      }}
    >
      {slide.render({
        review: drawnReview,
        t: frame.t,
        s: VIDEO_WIDTH / 390,
        width: VIDEO_WIDTH,
        name,
        avatarUrl: drawnAvatar,
        locale,
        tr,
        categoryLabel,
        onShare: noop,
        onReplay: noop,
        onClose: noop,
        forVideo: true,
      })}
    </View>
  );
});
