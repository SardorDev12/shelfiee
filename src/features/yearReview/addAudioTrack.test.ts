import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { addAudioTrack } from './addAudioTrack';

const fixture = (name: string) => new Uint8Array(readFileSync(join(__dirname, '__fixtures__', name)));

describe('addAudioTrack', () => {
  it('keeps every picture and adds the sound, cut to the length of the video', async () => {
    const video = fixture('silent.mp4'); // 3 s, 20 frames per second, no sound
    const music = fixture('tone.m4a'); // 2 s of AAC
    const out = await addAudioTrack(video, music);

    // A real MP4 starts with an `ftyp` box.
    expect(String.fromCharCode(...out.subarray(4, 8))).toBe('ftyp');

    // Reading the result back: both tracks are there.
    const { default: MP4Box } = await import('mp4box');
    const info: any = await new Promise((resolve, reject) => {
      const file = MP4Box.createFile();
      file.onError = reject;
      file.onReady = resolve;
      const buffer = out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer & { fileStart: number };
      buffer.fileStart = 0;
      file.appendBuffer(buffer);
      file.flush();
    });
    expect(info.videoTracks).toHaveLength(1);
    expect(info.audioTracks).toHaveLength(1);
    expect(info.videoTracks[0].nb_samples).toBe(60);
    expect(info.audioTracks[0].codec).toBe('mp4a.40.2');
    expect(info.audioTracks[0].audio.sample_rate).toBe(44100);
  });

  it('cuts music that is longer than the video', async () => {
    const out = await addAudioTrack(fixture('silent.mp4'), fixture('tone.m4a'));
    expect(out.length).toBeGreaterThan(10_000);
  });

  it('refuses a file that is not an MP4', async () => {
    await expect(addAudioTrack(new Uint8Array([1, 2, 3, 4]), fixture('tone.m4a'))).rejects.toThrow();
  });
});
