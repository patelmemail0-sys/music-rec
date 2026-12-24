// The two raga recordings on the landing page, through the whole analyzer: audio in, raga out.
import { describe, it, expect, beforeAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { analyze } from '../../src/audio/analyze';
import { biquad } from '../../src/audio/filters';
import type { AnalysisResult } from '../../src/audio/types';
import { traditionScores } from '../../src/audio/features';
import { confidenceOf, phraseEvidence, type RagaFit } from '../../src/theory/ragaFit';
import { readRaga } from '../../src/theory/readRaga';
import { RAGA_MODEL } from '../../src/theory/ragas/model';

const root = fileURLToPath(new URL('../../', import.meta.url));
const path = (name: string) => `${root}landing/tracks/${name}.wav`;

/** 44.1 kHz mono 16-bit WAV to the analyzer's 22.05 kHz. */
function load(name: string): Float32Array {
  const b = readFileSync(path(name)), n = (b.length - 44) >> 1;
  let x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = b.readInt16LE(44 + i * 2) / 32768;
  x = biquad(biquad(x, 44100, 'lowpass', 9900), 44100, 'lowpass', 9900);
  return Float32Array.from({ length: n >> 1 }, (_, i) => x[i * 2]);
}

const WESTERN = ['ode-to-joy', 'canon-in-d', 'greensleeves', 'god-rest-ye', 'auld-lang-syne', 'jingle-bells'], ALL = ['bhupali', 'yaman', ...WESTERN];
const results: Record<string, { result: AnalysisResult; fit: RagaFit }> = {};
beforeAll(() => {
  // The recordings are synthesised and kept out of git.
  if (!ALL.every((n) => existsSync(path(n)))) execFileSync('node', ['scripts/landing/gen-tracks.mjs'], { cwd: root });
  for (const name of ALL) {
    const result = analyze(load(name), 22050);
    results[name] = { result, fit: readRaga(result, RAGA_MODEL) };
  }
}, 120_000);

const share = (name: string, id: string) => results[name].fit.matches.find((m) => m.raga.id === id)!.share;

describe('landing recordings', () => {
  it('are each taken for the tradition they come from', () => {
    for (const name of ALL) {
      const s = traditionScores(results[name].result.features, results[name].result.duration, phraseEvidence(results[name].fit, RAGA_MODEL));
      expect(s.indian > s.western, `${name}: ${Math.round(100 * s.indian)}% Indian`).toBe(!WESTERN.includes(name));
    }
  });
  it('Bhupali beats Deshkar, which has the same five notes', () => {
    expect(results.bhupali.fit.matches[0].raga.id).toBe('bhupali');
    expect(share('bhupali', 'bhupali')).toBeGreaterThan(2 * share('bhupali', 'deshkar'));
  });
  it('Yaman beats Shuddha Kalyan, which has the same seven notes', () => {
    expect(results.yaman.fit.matches[0].raga.id).toBe('yaman');
    expect(share('yaman', 'yaman')).toBeGreaterThan(3 * share('yaman', 'shuddha-kalyan'));
  });
  it('finds the same Sa as the key finder on both', () => {
    for (const n of ['bhupali', 'yaman']) expect(results[n].fit.saPc, n).toBe(results[n].result.keys[0].tonicPc);
  });
  // Singers choose any pitch for Sa, often between two piano keys.
  it('names the raga when Sa falls between two keys', () => {
    for (const cents of [-45, 45]) {
      const x = load('yaman'), rate = 2 ** (cents / 1200);
      const detuned = Float32Array.from({ length: Math.floor((x.length - 1) / rate) }, (_, i) => { const p = i * rate, k = Math.floor(p); return x[k] + (p - k) * (x[k + 1] - x[k]); });
      const r = analyze(detuned, 22050);
      expect(r.tuningOffsetCents).toBeCloseTo(cents, -1);
      const [top] = readRaga(r, RAGA_MODEL).matches;
      expect(top.raga.id).toBe('yaman');
      expect(['clear', 'likely']).toContain(confidenceOf(top));
    }
  }, 60_000);
  it("does not call Pachelbel's Canon a clear match for any raga", () => {
    const [top] = results['canon-in-d'].fit.matches;
    if (top) expect(confidenceOf(top)).not.toBe('clear');
  });
});
