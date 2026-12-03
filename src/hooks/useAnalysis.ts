import { useCallback, useEffect, useRef, useState } from 'react';
import { decodeToMono } from '../audio/decode';
import type { AnalysisResult, WorkerRequest, WorkerResponse } from '../audio/types';

export type AnalysisStatus =
  | { state: 'idle' }
  | { state: 'decoding' }
  | { state: 'analyzing'; progress: number; stage: string }
  | { state: 'done'; result: AnalysisResult }
  | { state: 'error'; message: string };

export function useAnalysis() {
  const [status, setStatus] = useState<AnalysisStatus>({ state: 'idle' });
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => () => { workerRef.current?.terminate(); workerRef.current = null; }, []);

  const analyzeBlob = useCallback(async (blob: Blob) => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setStatus({ state: 'decoding' });
    let decoded;
    try {
      decoded = await decodeToMono(blob);
    } catch (e) {
      setStatus({ state: 'error', message: `Could not decode this audio (${e instanceof Error ? e.message : 'unknown error'}). Try an MP3, WAV, M4A or OGG file.` });
      return;
    }
    if (decoded.duration < 0.5) {
      setStatus({ state: 'error', message: 'The recording is too short to analyze. Try at least a couple of seconds.' });
      return;
    }
    setStatus({ state: 'analyzing', progress: 0, stage: 'Starting' });
    const worker = new Worker(new URL('../workers/analysis.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const msg = e.data;
      if (msg.type === 'progress') setStatus({ state: 'analyzing', progress: msg.progress, stage: msg.stage });
      else if (msg.type === 'result') { setStatus({ state: 'done', result: msg.result }); worker.terminate(); workerRef.current = null; }
      else if (msg.type === 'error') { setStatus({ state: 'error', message: msg.message }); worker.terminate(); workerRef.current = null; }
    };
    worker.onerror = (e) => { setStatus({ state: 'error', message: e.message || 'Analysis failed' }); worker.terminate(); workerRef.current = null; };
    const req: WorkerRequest = { type: 'analyze', samples: decoded.samples, sampleRate: decoded.sampleRate };
    worker.postMessage(req, [decoded.samples.buffer]);
  }, []);

  const reset = useCallback(() => { workerRef.current?.terminate(); workerRef.current = null; setStatus({ state: 'idle' }); }, []);

  return { status, analyzeBlob, reset };
}
