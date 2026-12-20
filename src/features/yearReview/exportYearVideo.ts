import { Asset } from 'expo-asset';
import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

import { VIDEO_HEIGHT, VIDEO_WIDTH } from '@/components/yearReview/VideoStage';

import { VideoCancelledError, VideoUnavailableError, type VideoExportInput, type VideoExportResult } from './videoExportTypes';
import { addAudioTrack } from './addAudioTrack';
import { frameAt, frameCount, VIDEO_FPS } from './videoTimeline';

/**
 * Makes the story video in the browser: each frame is drawn by the story itself, copied
 * to a canvas, encoded to H.264 with WebCodecs and packed into an MP4; the music is then
 * added by rewrapping a ready-made AAC file (addAudioTrack.ts), so it does not depend on
 * the browser being able to encode audio. Phones use exportYearVideo.native.ts.
 */

const BITRATE = 3_000_000;
// A 1×1 transparent picture, drawn instead of a book cover that cannot be fetched (the frame still renders).
const BLANK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export function videoExportAvailable(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined' && typeof document !== 'undefined';
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function preloadCovers(urls: string[]): Promise<void> {
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const image = new Image();
          image.crossOrigin = 'anonymous';
          const timer = setTimeout(resolve, 6000);
          image.onload = image.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
          image.src = url;
        })
    )
  );
}

/** The music as an AAC file (made from year-story.mp3 and cut to 60 s), fetched as bytes; null if it cannot be loaded. */
async function loadMusic(): Promise<Uint8Array | null> {
  try {
    const asset = Asset.fromModule(require('@/assets/audio/year-story-60s.m4a'));
    const response = await fetch(asset.uri);
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return null;
  }
}

export async function exportYearVideo(input: VideoExportInput): Promise<VideoExportResult> {
  if (!videoExportAvailable()) throw new VideoUnavailableError();
  const { plan, stage, signal, onProgress } = input;
  const fps = VIDEO_FPS;
  const frames = frameCount(plan, fps);
  const check = () => {
    if (signal.aborted) throw new VideoCancelledError();
  };

  onProgress('preparing', 0);
  await preloadCovers(input.coverUrls);
  const music = await loadMusic();
  check();

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: VIDEO_WIDTH, height: VIDEO_HEIGHT, frameRate: fps },
    fastStart: 'in-memory',
  });

  let encoderError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      encoderError = error;
    },
  });
  videoEncoder.configure({ codec: 'avc1.640028', width: VIDEO_WIDTH, height: VIDEO_HEIGHT, bitrate: BITRATE, framerate: fps });

  try {
    const node = stage.node() as HTMLElement;
    await stage.show(0, 0);
    const fontEmbedCSS = await getFontEmbedCSS(node).catch(() => '');

    for (let i = 0; i < frames; i += 1) {
      check();
      if (encoderError) throw encoderError;

      const { segment, t } = frameAt(plan, i, fps);
      await stage.show(segment.slideIndex, t);
      const canvas = await toCanvas(node, {
        width: VIDEO_WIDTH,
        height: VIDEO_HEIGHT,
        canvasWidth: VIDEO_WIDTH,
        canvasHeight: VIDEO_HEIGHT,
        pixelRatio: 1,
        cacheBust: false,
        fontEmbedCSS,
        imagePlaceholder: BLANK,
      });

      const timestamp = Math.round((i * 1_000_000) / fps);
      const frame = new VideoFrame(canvas, { timestamp, duration: Math.round(1_000_000 / fps) });
      videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();

      while (videoEncoder.encodeQueueSize > 8) await sleep(4);
      onProgress('rendering', (i + 1) / frames);
    }

    onProgress('encoding', 0);
    await videoEncoder.flush();
    if (encoderError) throw encoderError;
    muxer.finalize();
  } finally {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
  }

  let bytes: Uint8Array = new Uint8Array(target.buffer);
  let silent = true;
  if (music) {
    onProgress('audio', 0);
    try {
      bytes = await addAudioTrack(bytes, music);
      silent = false;
    } catch {
      // Adding the music is optional: keep the silent video.
    }
    onProgress('audio', 1);
  }
  const blob = new Blob([bytes as BlobPart], { type: 'video/mp4' });
  onProgress('encoding', 1);
  return { blob, silent, sizeBytes: blob.size };
}
