import { mod, pcName, keyPrefersFlats } from '../theory/pitch';
import type { Mode } from '../theory/key';
import { T } from '../theme';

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
    <svg viewBox="0 0 220 220" width="100%" style={{ maxWidth: 280, display: 'block', margin: '0 auto' }} role="img" aria-label="Circle of fifths showing the recorded and transposed keys">
      <circle cx={cx} cy={cy} r={R} fill={T.shell2} stroke={T.line2} />
      <circle cx={cx} cy={cy} r={r2 - 12} fill={T.sheet} stroke={T.line} />
      {FIFTHS.map((pc, i) => {
        const outer = pos(i, r1 - 14), inner = pos(i, r2 - 24 + 12);
        const isO = pc === originalTonicPc, isT = pc === transposedTonicPc;
        const flats = keyPrefersFlats(pc, 'major');
        const rel = mod(pc + 9, 12);
        const majorActive = mode === 'major';
        return (
          <g key={pc}>
            <circle cx={outer.x} cy={outer.y} r={13} fill={isO && isT ? 'url(#cof-both)' : isO ? T.red : isT ? T.blue : T.sheet} stroke={T.line2} opacity={majorActive || (!isO && !isT) ? 1 : 0.6} />
            <text x={outer.x} y={outer.y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={T.ink} fontFamily={T.font}>{pcName(pc, flats)}</text>
            <text x={inner.x} y={inner.y + 3} textAnchor="middle" fontSize={8.5} fill={mode === 'minor' && rel === transposedTonicPc && transposedTonicPc !== originalTonicPc ? T.blueText : mode === 'minor' && rel === originalTonicPc ? T.redText : T.ink2} fontFamily={T.font}>{pcName(rel, keyPrefersFlats(rel, 'minor'))}m</text>
          </g>
        );
      })}
      <defs>
        <linearGradient id="cof-both" x1="0" x2="1"><stop offset="0.5" stopColor={T.red} /><stop offset="0.5" stopColor={T.blue} /></linearGradient>
        <marker id="cof-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={T.blueText} /></marker>
      </defs>
      {arc && <path d={arc} fill="none" stroke={T.blueText} strokeWidth={2} markerEnd="url(#cof-arrow)" strokeDasharray="4 3" />}
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize={10} fill={T.ink2} fontFamily={T.font}>{steps === 0 ? 'same key' : `${Math.abs(steps)} step${Math.abs(steps) === 1 ? '' : 's'} ${steps > 0 ? 'sharpward' : 'flatward'}`}</text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize={10} fill={T.ink2} fontFamily={T.font}>{steps === 0 ? '' : 'on the circle'}</text>
    </svg>
  );
}
