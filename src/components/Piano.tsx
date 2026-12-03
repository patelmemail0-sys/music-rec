import { mod, pcName, NATURAL_PCS } from '../theory/pitch';

interface Props {
  lowMidi: number;
  highMidi: number;
  original: Set<number>;
  transposed: Set<number>;
  tonicOriginal: number;
  tonicTransposed: number;
  preferFlats: boolean;
}

/** Two-tone piano: mint = original scale tones, amber = transposed scale tones. */
export function Piano({ lowMidi, highMidi, original, transposed, tonicOriginal, tonicTransposed, preferFlats }: Props) {
  const whites: number[] = [];
  for (let m = lowMidi; m <= highMidi; m++) if (NATURAL_PCS.has(mod(m, 12))) whites.push(m);
  const W = 30, H = 110, BW = 18, BH = 68;
  const width = whites.length * W;
  const xOfWhite = new Map<number, number>();
  whites.forEach((m, i) => xOfWhite.set(m, i * W));
  const fillFor = (pc: number, base: string) => {
    const o = original.has(pc), t = transposed.has(pc);
    if (o && t) return 'url(#both)';
    if (o) return '#7cf0c8';
    if (t) return '#f5c26b';
    return base;
  };
  return (
    <svg className="piano" viewBox={`0 0 ${width} ${H + 18}`} role="img" aria-label="Piano keyboard showing original and transposed scale tones">
      <defs>
        <linearGradient id="both" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#7cf0c8" /><stop offset="0.5" stopColor="#7cf0c8" /><stop offset="0.5" stopColor="#f5c26b" /><stop offset="1" stopColor="#f5c26b" />
        </linearGradient>
      </defs>
      {whites.map((m) => {
        const pc = mod(m, 12);
        const x = xOfWhite.get(m)!;
        const fill = fillFor(pc, '#f3f3f0');
        const dim = fill === '#f3f3f0';
        return (
          <g key={m}>
            <rect x={x} y={0} width={W - 1} height={H} rx={3} fill={fill} opacity={dim ? 0.92 : 1} stroke="#0b0e14" />
            <text x={x + W / 2} y={H - 8} textAnchor="middle" fontSize={9} fill={dim ? '#555' : '#0b0e14'} fontFamily="system-ui">{pcName(pc, preferFlats)}</text>
            {pc === tonicOriginal && <circle cx={x + W / 2} cy={H + 10} r={4} fill="#7cf0c8" />}
            {pc === tonicTransposed && <circle cx={x + W / 2 + (pc === tonicOriginal ? 10 : 0)} cy={H + 10} r={4} fill="#f5c26b" />}
          </g>
        );
      })}
      {Array.from({ length: highMidi - lowMidi + 1 }, (_, i) => lowMidi + i).filter((m) => !NATURAL_PCS.has(mod(m, 12))).map((m) => {
        const below = m - 1;
        const x = (xOfWhite.get(below) ?? 0) + W - BW / 2;
        const pc = mod(m, 12);
        const fill = fillFor(pc, '#1b1f2a');
        return (
          <g key={m}>
            <rect x={x} y={0} width={BW} height={BH} rx={2} fill={fill} stroke="#0b0e14" />
            {(original.has(pc) || transposed.has(pc)) && <text x={x + BW / 2} y={BH - 6} textAnchor="middle" fontSize={8} fill="#0b0e14" fontFamily="system-ui">{pcName(pc, preferFlats)}</text>}
            {pc === tonicOriginal && <circle cx={x + BW / 2} cy={BH + 8} r={3.5} fill="#7cf0c8" />}
            {pc === tonicTransposed && pc !== tonicOriginal && <circle cx={x + BW / 2} cy={BH + 8} r={3.5} fill="#f5c26b" />}
          </g>
        );
      })}
    </svg>
  );
}
