import { mod, pcName, keyPrefersFlats } from '../theory/pitch';
import type { Mode } from '../theory/key';

interface Props {
  originalTonicPc: number;
  transposedTonicPc: number;
  mode: Mode;
}

const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]; // C G D A E B F# C# G# D# A# F

export function CircleOfFifths({ originalTonicPc, transposedTonicPc, mode }: Props) {
  const R = 100, r1 = 92, r2 = 62, cx = 110, cy = 110;
  const idxO = FIFTHS.indexOf(originalTonicPc), idxT = FIFTHS.indexOf(transposedTonicPc);
  const angle = (i: number) => ((i / 12) * 2 * Math.PI) - Math.PI / 2;
  const pos = (i: number, rad: number) => ({ x: cx + rad * Math.cos(angle(i)), y: cy + rad * Math.sin(angle(i)) });
  const stepsRaw = mod(idxT - idxO, 12);
  // Signed steps along the shorter way round (positive = clockwise / sharp side).
  const steps = stepsRaw > 6 ? stepsRaw - 12 : stepsRaw;
  const arc = (() => {
    if (steps === 0) return null;
    const a0 = angle(idxO), a1 = angle(idxO + steps);
    const rad = 78;
    const p0 = { x: cx + rad * Math.cos(a0), y: cy + rad * Math.sin(a0) };
    const p1 = { x: cx + rad * Math.cos(a1), y: cy + rad * Math.sin(a1) };
    return `M ${p0.x} ${p0.y} A ${rad} ${rad} 0 0 ${steps > 0 ? 1 : 0} ${p1.x} ${p1.y}`;
  })();
  return (
    <svg viewBox="0 0 220 220" width="100%" style={{ maxWidth: 260, display: 'block', margin: '0 auto' }} role="img" aria-label="Circle of fifths showing original and transposed keys">
      <circle cx={cx} cy={cy} r={R} fill="#0f1420" stroke="#22304a" />
      <circle cx={cx} cy={cy} r={r2 - 12} fill="#131a28" stroke="#22304a" />
      {FIFTHS.map((pc, i) => {
        const outer = pos(i, r1 - 14), inner = pos(i, r2 - 24 + 12);
        const isO = pc === originalTonicPc, isT = pc === transposedTonicPc;
        const flats = keyPrefersFlats(pc, 'major');
        const rel = mod(pc + 9, 12);
        const majorActive = mode === 'major';
        return (
          <g key={pc}>
            <circle cx={outer.x} cy={outer.y} r={13} fill={isO && isT ? 'url(#cof-both)' : isO ? '#7cf0c8' : isT ? '#f5c26b' : '#182135'} stroke="#22304a" opacity={majorActive || (!isO && !isT) ? 1 : 0.6} />
            <text x={outer.x} y={outer.y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={isO || isT ? '#0b0e14' : '#e6e9ef'} fontFamily="system-ui">{pcName(pc, flats)}</text>
            <text x={inner.x} y={inner.y + 3} textAnchor="middle" fontSize={8.5} fill={(mode === 'minor' && (rel === originalTonicPc || rel === transposedTonicPc)) ? '#f5c26b' : '#8b93a7'} fontFamily="system-ui">{pcName(rel, keyPrefersFlats(rel, 'minor'))}m</text>
          </g>
        );
      })}
      <defs>
        <linearGradient id="cof-both" x1="0" x2="1"><stop offset="0.5" stopColor="#7cf0c8" /><stop offset="0.5" stopColor="#f5c26b" /></linearGradient>
        <marker id="cof-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#f5c26b" /></marker>
      </defs>
      {arc && <path d={arc} fill="none" stroke="#f5c26b" strokeWidth={2} markerEnd="url(#cof-arrow)" strokeDasharray="4 3" />}
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize={10} fill="#8b93a7" fontFamily="system-ui">{steps === 0 ? 'same key' : `${Math.abs(steps)} step${Math.abs(steps) === 1 ? '' : 's'} ${steps > 0 ? 'sharpward' : 'flatward'}`}</text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize={10} fill="#8b93a7" fontFamily="system-ui">{steps === 0 ? '' : 'on the circle'}</text>
    </svg>
  );
}
