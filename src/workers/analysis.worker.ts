import { analyze } from '../audio/analyze';
import type { WorkerRequest, WorkerResponse } from '../audio/types';

const post = (msg: WorkerResponse, transfer?: Transferable[]) => {
  if (transfer) self.postMessage(msg, { transfer });
  else self.postMessage(msg);
};

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;
  if (msg.type !== 'analyze') return;
  try {
    const result = analyze(msg.samples, msg.sampleRate, {
      onProgress: (progress, stage) => post({ type: 'progress', progress, stage }),
    });
    post({ type: 'result', result }, [
      result.chromagram.data.buffer,
      result.melodyCurve.times.buffer,
      result.melodyCurve.midi.buffer,
      result.leadCurve.times.buffer,
      result.leadCurve.midi.buffer,
      result.spectrum.avgLog.buffer,
      result.waveform.buffer,
    ]);
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
