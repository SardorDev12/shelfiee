import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { Directory, File, Paths } from 'expo-file-system';

import { VIDEO_HEIGHT, VIDEO_WIDTH } from '@/components/yearReview/VideoStage';

import { VideoCancelledError, VideoUnavailableError, type VideoExportInput, type VideoExportResult } from './videoExportTypes';
import { addAudioTrack } from './addAudioTrack';
import { frameAt, frameCount, VIDEO_FPS } from './videoTimeline';

/**
 * Makes the story video on the phone: each frame is drawn by the story itself and saved
 * as a picture (react-native-view-shot), then the native encoder (AVFoundation on iOS,
 * MediaCodec on Android) assembles them into an H.264 MP4. The music is then added by
 * rewrapping that file with a ready-made AAC track (addAudioTrack.ts), which works the
 * same on iOS and Android; iOS's own mixer is the fallback.
 *
 * expo-video-encoder and react-native-view-shot are native modules, so an app build made
 * before they were added cannot load them: both are imported on demand and a failure
 * means "not available" (VideoUnavailableError), leaving the rest of the app unaffected.
 */

export function videoExportAvailable(): boolean {
  return true;
}

async function loadModules() {
  try {
    const [encoder, viewShot] = await Promise.all([import('expo-video-encoder'), import('react-native-view-shot')]);
    if (typeof encoder.encodeVideo !== 'function' || typeof viewShot.captureRef !== 'function') throw new Error('missing');
    return { encoder, captureRef: viewShot.captureRef };
  } catch {
    throw new VideoUnavailableError();
  }
}

/** The music (AAC, 60 s) as bytes, and as a file path for the iOS mixer; null if it cannot be loaded. */
async function loadMusic(): Promise<{ path: string; bytes: () => Promise<Uint8Array> } | null> {
  try {
    const [asset] = await Asset.loadAsync(require('@/assets/audio/year-story-60s.m4a'));
    const uri = asset?.localUri ?? asset?.uri;
    if (!uri) return null;
    return { path: uri.replace(/^file:\/\//, ''), bytes: async () => new Uint8Array(await new File(uri).arrayBuffer()) };
  } catch {
    return null;
  }
}

export async function exportYearVideo(input: VideoExportInput): Promise<VideoExportResult> {
  const { plan, stage, signal, onProgress } = input;
  const fps = VIDEO_FPS;
  const frames = frameCount(plan, fps);
  const check = () => {
    if (signal.aborted) throw new VideoCancelledError();
  };

  onProgress('preparing', 0);
  const { encoder, captureRef } = await loadModules();
  await Image.prefetch(input.coverUrls).catch(() => false);
  check();

  const framesDir = new Directory(Paths.cache, 'year-video-frames');
  if (framesDir.exists) framesDir.delete();
  framesDir.create();
  const silentVideo = new File(Paths.cache, 'year-story-silent.mp4');
  const finalVideo = new File(Paths.cache, 'year-story.mp4');
  for (const file of [silentVideo, finalVideo]) if (file.exists) file.delete();

  try {
    await stage.show(0, 0);
    for (let i = 0; i < frames; i += 1) {
      check();
      const { segment, t } = frameAt(plan, i, fps);
      await stage.show(segment.slideIndex, t);
      const uri = await captureRef(stage.node() as never, { format: 'jpg', quality: 0.85, result: 'tmpfile', width: VIDEO_WIDTH, height: VIDEO_HEIGHT });
      new File(uri.startsWith('file://') ? uri : `file://${uri}`).move(new File(framesDir, encoder.frameFileName(i)));
      onProgress('rendering', (i + 1) / frames);
    }

    check();
    onProgress('encoding', 0);
    const abort = {
      get aborted() {
        return signal.aborted;
      },
      reason: signal.reason as unknown,
      addEventListener: (_type: 'abort', listener: () => void) => signal.addEventListener('abort', listener),
      removeEventListener: (_type: 'abort', listener: () => void) => signal.removeEventListener('abort', listener),
    };
    await encoder.encodeVideo(
      {
        framesDir: encoder.toNativePath(framesDir.uri),
        frameCount: frames,
        fps,
        width: VIDEO_WIDTH,
        height: VIDEO_HEIGHT,
        outputPath: encoder.toNativePath(silentVideo.uri),
      },
      { onProgress: (progress) => onProgress('encoding', progress.progress), signal: abort }
    );
    check();

    // The music: rewrap the silent video with the AAC file (all platforms, including Android, whose encoder
    // cannot mix audio). If that fails, iOS can still mix it with its own mixer; otherwise the video stays silent.
    let silent = true;
    let result = silentVideo;
    onProgress('audio', 0);
    const music = await loadMusic();
    if (music) {
      try {
        const withMusic = await addAudioTrack(new Uint8Array(await silentVideo.arrayBuffer()), await music.bytes());
        finalVideo.create();
        finalVideo.write(withMusic);
        result = finalVideo;
        silent = false;
      } catch {
        if (encoder.isAudioMixSupported()) {
          try {
            await encoder.mixAudio({
              videoPath: encoder.toNativePath(silentVideo.uri),
              audioTracks: [{ uri: music.path, startMs: 0, durationMs: Math.round(plan.total * 1000), volume: 1 }],
              outputPath: encoder.toNativePath(finalVideo.uri),
              totalDurationMs: Math.round(plan.total * 1000),
            });
            result = finalVideo;
            silent = false;
          } catch {
            // Keep the silent video.
          }
        }
      }
    }
    onProgress('audio', 1);

    return { uri: result.uri, silent, sizeBytes: result.exists ? result.size : 0 };
  } finally {
    try {
      if (framesDir.exists) framesDir.delete();
    } catch {
      // Left in the cache folder, which the system cleans up.
    }
  }
}
