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

/**
 * Fetches each picture and returns it as a data: address, so the frames can be drawn without any
 * request. Where a picture cannot be fetched (the host does not allow it, or the page's security
 * policy forbids the request) the answer is null, which makes the slide use its fallback — the
 * title card for a cover, the initial for the avatar — instead of an empty space.
 */
async function inlineImages(urls: string[]): Promise<Record<string, string | null>> {
  const result: Record<string, string | null> = {};
  const queue = [...new Set(urls.filter(Boolean))];
  // Loaded as an image and copied to a canvas rather than fetched: the page's security policy allows
  // images from any https address but fetches only from a few, and this works for every host that
  // allows its pictures to be used (CORS).
  const one = (url: string) =>
    new Promise<void>((resolve) => {
      if (url.startsWith('data:')) {
        result[url] = url;
        resolve();
        return;
      }
      const image = new Image();
      image.crossOrigin = 'anonymous';
      const fail = () => {
        result[url] = null;
        resolve();
      };
      const timer = setTimeout(fail, 8000);
      image.onerror = () => {
        clearTimeout(timer);
        fail();
      };
      image.onload = () => {
        clearTimeout(timer);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.getContext('2d')?.drawImage(image, 0, 0);
          result[url] = canvas.toDataURL('image/jpeg', 0.92);
          resolve();
        } catch {
          // The canvas is "tainted": the host does not allow its picture to be copied.
          fail();
        }
      };
      image.src = url;
    });
  const workers = Array.from({ length: 6 }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) await one(url);
  });
  await Promise.all(workers);
  return result;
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
  stage.setImages(await inlineImages([...input.coverUrls, ...(input.avatarUrl ? [input.avatarUrl] : [])]));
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

  // Pictures fade in over a fraction of a second, in real time; the frames are not drawn in real time, so
  // the fade is switched off while exporting and each picture is simply there once it is decoded.
  const noFade = document.createElement('style');
  noFade.textContent = '#video-stage *{transition:none!important;animation:none!important}';
  document.head.appendChild(noFade);
  const settle = async (root: HTMLElement) => {
    await Promise.all(Array.from(root.querySelectorAll('img')).map((image) => (image.decode ? image.decode().catch(() => {}) : Promise.resolve())));
  };

  try {
    const node = stage.node() as HTMLElement;
    await stage.show(0, 0);
    await settle(node);
    const fontEmbedCSS = await getFontEmbedCSS(node).catch(() => '');

    for (let i = 0; i < frames; i += 1) {
      check();
      if (encoderError) throw encoderError;

      const { segment, t } = frameAt(plan, i, fps);
      await stage.show(segment.slideIndex, t);
      await settle(node);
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
    noFade.remove();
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
