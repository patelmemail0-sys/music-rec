import { mod, pcName, NATURAL_PCS } from '../theory/pitch';
import { T } from '../theme';

interface Props {
  lowMidi: number;
  highMidi: number;
  original: Set<number>;
  transposed: Set<number>;
  tonicOriginal: number;
  tonicTransposed: number;
  preferFlats: boolean;
}

/** Two-tone piano: sage = original scale tones, ochre = transposed scale tones. */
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
    if (o) return T.sage;
    if (t) return T.ochre;
    return base;
  };
  return (
    <svg className="piano" viewBox={`0 0 ${width} ${H + 18}`} role="img" aria-label="Piano keyboard showing original and transposed scale tones">
      <defs>
        <linearGradient id="both" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={T.sage} /><stop offset="0.5" stopColor={T.sage} /><stop offset="0.5" stopColor={T.ochre} /><stop offset="1" stopColor={T.ochre} />
        </linearGradient>
      </defs>
      {whites.map((m) => {
        const pc = mod(m, 12);
        const x = xOfWhite.get(m)!;
        const fill = fillFor(pc, T.keyWhite);
        const plain = fill === T.keyWhite;
        return (
          <g key={m}>
            <rect x={x} y={0} width={W - 1.5} height={H} rx={4} fill={fill} stroke={plain ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.5)'} />
            <text x={x + W / 2} y={H - 9} textAnchor="middle" fontSize={9} fontWeight={500} fill={plain ? T.keyWhiteInk : T.onColour} fontFamily={T.font}>{pcName(pc, preferFlats)}</text>
            {pc === tonicOriginal && <circle cx={x + W / 2} cy={H + 10} r={4} fill={T.sage} />}
            {pc === tonicTransposed && <circle cx={x + W / 2 + (pc === tonicOriginal ? 10 : 0)} cy={H + 10} r={4} fill={T.ochre} />}
          </g>
        );
      })}
      {Array.from({ length: highMidi - lowMidi + 1 }, (_, i) => lowMidi + i).filter((m) => !NATURAL_PCS.has(mod(m, 12))).map((m) => {
        const below = m - 1;
        const x = (xOfWhite.get(below) ?? 0) + W - BW / 2;
        const pc = mod(m, 12);
        const fill = fillFor(pc, T.keyBlack);
        const lit = original.has(pc) || transposed.has(pc);
        return (
          <g key={m}>
            <rect x={x} y={0} width={BW} height={BH} rx={3} fill={fill} stroke={lit ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.12)'} />
            {lit && <text x={x + BW / 2} y={BH - 7} textAnchor="middle" fontSize={8} fontWeight={500} fill={T.onColour} fontFamily={T.font}>{pcName(pc, preferFlats)}</text>}
            {pc === tonicOriginal && <circle cx={x + BW / 2} cy={BH + 8} r={3.5} fill={T.sage} />}
            {pc === tonicTransposed && pc !== tonicOriginal && <circle cx={x + BW / 2} cy={BH + 8} r={3.5} fill={T.ochre} />}
          </g>
        );
      })}
    </svg>
  );
}
