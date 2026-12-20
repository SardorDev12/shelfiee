import MP4Box from 'mp4box';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

/**
 * Puts a music track under a video that has none. The encoder on Android cannot mix audio,
 * and the browser may not be able to encode AAC, so the music is kept ready as an AAC file
 * (assets/audio/year-story-60s.m4a, made from year-story.mp3) and this rewraps the two:
 * the video's compressed pictures and the music's compressed sound go into a new MP4 as
 * they are, without decoding or encoding anything. That is quick, and the same code runs on
 * the web, iOS and Android.
 */

type Sample = {
  data: Uint8Array;
  cts: number;
  dts: number;
  duration: number;
  timescale: number;
  is_sync: boolean;
};

type DemuxedTrack = {
  id: number;
  codec: string;
  samples: Sample[];
  timescale: number;
  description: Uint8Array | null;
  width: number;
  height: number;
  channels: number;
  sampleRate: number;
};

type Demuxed = { video: DemuxedTrack | null; audio: DemuxedTrack | null };

/** The codec-specific bytes (avcC for H.264) that the new file needs in its header. */
function boxBytes(box: any): Uint8Array | null {
  if (!box) return null;
  const stream = new MP4Box.DataStream(undefined, 0, (MP4Box.DataStream as any).BIG_ENDIAN);
  box.write(stream);
  // The first 8 bytes are the box's own size and name.
  return new Uint8Array(stream.buffer, 8, stream.position - 8);
}

/** AudioSpecificConfig inside an `esds` box: the descriptor with tag 5. */
function findAudioSpecificConfig(esds: any): Uint8Array | null {
  const visit = (descriptor: any): Uint8Array | null => {
    if (!descriptor) return null;
    if (descriptor.tag === 5 && descriptor.data) return new Uint8Array(descriptor.data);
    for (const child of descriptor.descs ?? []) {
      const found = visit(child);
      if (found) return found;
    }
    return null;
  };
  return visit(esds?.esd);
}

async function demux(bytes: Uint8Array): Promise<Demuxed> {
  return new Promise((resolve, reject) => {
    const file = MP4Box.createFile();
    const tracks = new Map<number, DemuxedTrack>();
    let info: any = null;

    file.onError = (error: unknown) => reject(new Error(String(error)));
    file.onReady = (ready: any) => {
      info = ready;
      for (const track of [...ready.videoTracks, ...ready.audioTracks]) {
        const trak = file.getTrackById(track.id);
        const entry = trak?.mdia?.minf?.stbl?.stsd?.entries?.[0];
        const isVideo = Boolean(track.video);
        tracks.set(track.id, {
          id: track.id,
          codec: track.codec,
          samples: [],
          timescale: track.timescale,
          description: isVideo ? boxBytes(entry?.avcC ?? entry?.hvcC) : findAudioSpecificConfig(entry?.esds),
          width: track.video?.width ?? 0,
          height: track.video?.height ?? 0,
          channels: track.audio?.channel_count ?? 0,
          sampleRate: track.audio?.sample_rate ?? 0,
        });
        file.setExtractionOptions(track.id, null, { nbSamples: 1_000_000 });
      }
      file.start();
    };
    file.onSamples = (id: number, _user: unknown, samples: Sample[]) => {
      tracks.get(id)?.samples.push(...samples);
    };

    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer & { fileStart: number };
    buffer.fileStart = 0;
    file.appendBuffer(buffer);
    file.flush();

    // Everything is already in memory, so the callbacks above have all run by now.
    setTimeout(() => {
      if (!info) {
        reject(new Error('Not a readable MP4 file'));
        return;
      }
      const all = [...tracks.values()];
      resolve({
        video: all.find((track) => track.width > 0) ?? null,
        audio: all.find((track) => track.channels > 0) ?? null,
      });
    }, 0);
  });
}

const micro = (value: number, timescale: number) => Math.round((value / timescale) * 1_000_000);

/**
 * Returns a copy of `video` (an MP4 without sound) that plays `audio` (an MP4 or M4A with
 * AAC) underneath, cut to the length of the video.
 */
export async function addAudioTrack(video: Uint8Array, audio: Uint8Array): Promise<Uint8Array> {
  const [pictures, sound] = await Promise.all([demux(video), demux(audio)]);
  if (!pictures.video || pictures.video.samples.length === 0) throw new Error('The video has no picture track');
  if (!sound.audio || sound.audio.samples.length === 0) throw new Error('The music file has no sound track');
  const v = pictures.video;
  const a = sound.audio;

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: v.width, height: v.height },
    audio: { codec: 'aac', numberOfChannels: a.channels, sampleRate: a.sampleRate },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  v.samples.forEach((sample, i) => {
    const meta = i === 0 && v.description ? { decoderConfig: { codec: v.codec, codedWidth: v.width, codedHeight: v.height, description: v.description } } : undefined;
    muxer.addVideoChunkRaw(
      sample.data,
      sample.is_sync ? 'key' : 'delta',
      micro(sample.cts, sample.timescale),
      micro(sample.duration, sample.timescale),
      meta as never,
      micro(sample.cts - sample.dts, sample.timescale)
    );
  });

  const last = v.samples[v.samples.length - 1];
  const videoEnd = micro(last.cts + last.duration, last.timescale);
  a.samples.forEach((sample, i) => {
    const start = micro(sample.cts, sample.timescale);
    if (start >= videoEnd) return;
    const meta =
      i === 0
        ? { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: a.channels, sampleRate: a.sampleRate, description: a.description ?? new Uint8Array([0x12, 0x10]) } }
        : undefined;
    muxer.addAudioChunkRaw(sample.data, 'key', start, micro(sample.duration, sample.timescale), meta as never);
  });

  muxer.finalize();
  return new Uint8Array(target.buffer);
}
