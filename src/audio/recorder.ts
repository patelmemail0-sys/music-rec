/** Microphone capture with a live level meter and live pitch readout. */
import { YinFFT } from './pitch';

export interface LiveReading {
  level: number; // 0–1 RMS
  midi: number | null; // fractional MIDI if voiced
  confidence: number;
}

export class Recorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private raf = 0;
  private yin: YinFFT | null = null;
  private buffer = new Float32Array(2048);
  mimeType = '';
  onReading: ((r: LiveReading) => void) | null = null;

  get active(): boolean { return this.recorder?.state === 'recording'; }

  static supported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
  }

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
    this.mimeType = mime;
    this.recorder = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.recorder.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.recorder.start(250);

    this.ctx = new AudioContext();
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(this.analyser);
    this.yin = new YinFFT(2048, this.ctx.sampleRate, 70, 1200, 0.15);
    const tick = () => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(this.buffer);
      let e = 0;
      for (let i = 0; i < this.buffer.length; i++) e += this.buffer[i] * this.buffer[i];
      const level = Math.sqrt(e / this.buffer.length);
      let midi: number | null = null, confidence = 0;
      if (level > 0.005 && this.yin) {
        const r = this.yin.process(this.buffer, 0);
        confidence = r.confidence;
        if (r.f0 > 0 && r.confidence > 0.7) midi = 69 + 12 * Math.log2(r.f0 / 440);
      }
      this.onReading?.({ level: Math.min(1, level * 4), midi, confidence });
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  async stop(): Promise<Blob> {
    cancelAnimationFrame(this.raf);
    const rec = this.recorder;
    const blob = await new Promise<Blob>((resolve) => {
      if (!rec || rec.state === 'inactive') { resolve(new Blob(this.chunks, { type: this.mimeType || 'audio/webm' })); return; }
      rec.onstop = () => resolve(new Blob(this.chunks, { type: this.mimeType || 'audio/webm' }));
      rec.stop();
    });
    this.stream?.getTracks().forEach((t) => t.stop());
    await this.ctx?.close().catch(() => undefined);
    this.stream = null; this.recorder = null; this.ctx = null; this.analyser = null;
    return blob;
  }
}
