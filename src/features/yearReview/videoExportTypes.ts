import type { VideoStageHandle } from '@/components/yearReview/VideoStage';

import type { VideoPlan } from './videoTimeline';

export type VideoPhase = 'preparing' | 'rendering' | 'encoding' | 'audio';

export type VideoExportInput = {
  plan: VideoPlan;
  stage: VideoStageHandle;
  /** Book covers the slides show; fetched first so the first frames are not missing them. */
  coverUrls: string[];
  onProgress: (phase: VideoPhase, fraction: number) => void;
  signal: AbortSignal;
};

/** On the web the video is in memory; on a phone it is a file in the cache folder. */
export type VideoExportResult = {
  blob?: Blob;
  uri?: string;
  /** True when the video has no music on this device. */
  silent: boolean;
  sizeBytes: number;
};

/** The export cannot run here at all (an old app build without the encoder, or a browser without video encoding). */
export class VideoUnavailableError extends Error {
  constructor(message = 'Video export is not available here') {
    super(message);
    this.name = 'VideoUnavailableError';
  }
}

export class VideoCancelledError extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'VideoCancelledError';
  }
}

export function coverUrlsOf(review: {
  shelf: { coverUrl: string | null }[];
  topAuthor: { list: { coverUrl: string | null }[] } | null;
  longest: { coverUrl: string | null } | null;
  shortest: { coverUrl: string | null } | null;
  fastest: { coverUrl: string | null } | null;
  bestRead: { coverUrl: string | null } | null;
  first: { coverUrl: string | null } | null;
  last: { coverUrl: string | null } | null;
}): string[] {
  const all = [
    ...review.shelf,
    ...(review.topAuthor?.list ?? []),
    review.longest,
    review.shortest,
    review.fastest,
    review.bestRead,
    review.first,
    review.last,
  ];
  return [...new Set(all.map((book) => book?.coverUrl).filter((url): url is string => Boolean(url)))];
}
