import { Asset } from 'expo-asset';
import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

import { VIDEO_HEIGHT, VIDEO_WIDTH } from '@/components/yearReview/VideoStage';

import { VideoCancelledError, VideoUnavailableError, type VideoExportInput, type VideoExportResult } from './videoExportTypes';
import { frameAt, frameCount, VIDEO_FPS } from './videoTimeline';

/**
 * Makes the story video in the browser: each frame is drawn by the story itself, copied
 * to a canvas, encoded to H.264 with WebCodecs, and packed into an MP4 (with the music
 * where the browser can encode AAC). Phones use exportYearVideo.native.ts.
 */

const SAMPLE_RATE = 44100;
const CHANNELS = 2;
const MUSIC_VOLUME = 0.8;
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

/** The music, decoded to 44.1 kHz stereo, 60 s long, with a short fade in and out; null when this browser cannot encode AAC. */
async function loadMusic(seconds: number): Promise<Float32Array[] | null> {
  try {
    if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
    const supported = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: SAMPLE_RATE, numberOfChannels: CHANNELS, bitrate: 128_000 });
    if (!supported.supported) return null;

    const asset = Asset.fromModule(require('@/assets/audio/year-story.mp3'));
    const response = await fetch(asset.uri);
    const encoded = await response.arrayBuffer();
    const context = new OfflineAudioContext(CHANNELS, SAMPLE_RATE, SAMPLE_RATE);
    const decoded = await context.decodeAudioData(encoded);

    const total = Math.round(seconds * SAMPLE_RATE);
    const channels: Float32Array[] = [];
    for (let c = 0; c < CHANNELS; c += 1) {
      const source = decoded.getChannelData(Math.min(c, decoded.numberOfChannels - 1));
      const out = new Float32Array(total);
      // The track is longer than the video; if a shorter one is ever used it simply loops.
      for (let i = 0; i < total; i += 1) out[i] = source[i % source.length] * MUSIC_VOLUME;
      const fadeIn = Math.round(0.4 * SAMPLE_RATE);
      const fadeOut = Math.round(2 * SAMPLE_RATE);
      for (let i = 0; i < fadeIn; i += 1) out[i] *= i / fadeIn;
      for (let i = 0; i < fadeOut; i += 1) out[total - 1 - i] *= i / fadeOut;
      channels.push(out);
    }
    return channels;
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
  const music = await loadMusic(plan.total);
  check();

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: VIDEO_WIDTH, height: VIDEO_HEIGHT, frameRate: fps },
    audio: music ? { codec: 'aac', sampleRate: SAMPLE_RATE, numberOfChannels: CHANNELS } : undefined,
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

  let audioEncoder: AudioEncoder | null = null;
  if (music) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (error) => {
        encoderError = error;
      },
    });
    audioEncoder.configure({ codec: 'mp4a.40.2', sampleRate: SAMPLE_RATE, numberOfChannels: CHANNELS, bitrate: 128_000 });
  }

  try {
    const node = stage.node() as HTMLElement;
    await stage.show(0, 0);
    const fontEmbedCSS = await getFontEmbedCSS(node).catch(() => '');
    const samplesPerFrame = Math.round(SAMPLE_RATE / fps);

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

      // The music is fed in step with the pictures, so the two tracks stay interleaved in the file.
      if (audioEncoder && music) {
        const data = new Float32Array(samplesPerFrame * CHANNELS);
        for (let c = 0; c < CHANNELS; c += 1) data.set(music[c].subarray(i * samplesPerFrame, (i + 1) * samplesPerFrame), c * samplesPerFrame);
        const audio = new AudioData({ format: 'f32-planar', sampleRate: SAMPLE_RATE, numberOfFrames: samplesPerFrame, numberOfChannels: CHANNELS, timestamp, data });
        audioEncoder.encode(audio);
        audio.close();
      }

      while (videoEncoder.encodeQueueSize > 8) await sleep(4);
      onProgress('rendering', (i + 1) / frames);
    }

    onProgress('encoding', 0);
    await videoEncoder.flush();
    if (audioEncoder) await audioEncoder.flush();
    if (encoderError) throw encoderError;
    muxer.finalize();
  } finally {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
  }

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  onProgress('encoding', 1);
  return { blob, silent: !music, sizeBytes: blob.size };
}
