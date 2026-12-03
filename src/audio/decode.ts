/** Browser-side decoding: any audio Blob/ArrayBuffer → mono Float32Array at a target rate. */

export interface DecodedAudio {
  samples: Float32Array;
  sampleRate: number;
  duration: number;
}

export const ANALYSIS_RATE = 22050;

let sharedCtx: AudioContext | null = null;
export function getAudioContext(): AudioContext {
  if (!sharedCtx) sharedCtx = new AudioContext();
  return sharedCtx;
}

export async function decodeToMono(input: Blob | ArrayBuffer, targetRate = ANALYSIS_RATE, maxSeconds = 600): Promise<DecodedAudio> {
  const buf = input instanceof Blob ? await input.arrayBuffer() : input;
  const ctx = getAudioContext();
  const decoded = await ctx.decodeAudioData(buf.slice(0));
  const seconds = Math.min(decoded.duration, maxSeconds);
  const length = Math.ceil(seconds * targetRate);
  const offline = new OfflineAudioContext(1, length, targetRate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0).slice(0, length);
  return { samples, sampleRate: targetRate, duration: seconds };
}
