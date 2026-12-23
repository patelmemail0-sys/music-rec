import { useEffect, useRef, useState } from 'react';
import { Renderer, Stave, StaveNote, Voice, Formatter, Accidental, Annotation, StaveTie, Beam } from 'vexflow';
import type { Measure } from '../notation/quantize';
import { splitTicks, TICK_DURATION } from '../notation/quantize';
import type { Mode } from '../theory/key';
import { pcNameAscii, mod, octaveOf } from '../theory/pitch';
import { chordName, NO_CHORD_ROOT } from '../theory/chords';
import { T } from '../theme';

interface Props {
  measures: Measure[];
  transpose: number;
  keyTonicPc: number;
  mode: Mode;
  preferFlats: boolean;
  clef: 'treble' | 'bass';
  /** Playhead position; the note sounding under it is drawn in red. */
  currentTime?: number;
  showChords: boolean;
}

function vexKeySpec(tonicPc: number, mode: Mode, flats: boolean): string {
  return pcNameAscii(tonicPc, flats) + (mode === 'minor' ? 'm' : '');
}

function vexKey(midi: number, flats: boolean): string {
  const name = pcNameAscii(mod(midi, 12), flats);
  return `${name[0].toLowerCase()}${name.slice(1)}/${octaveOf(midi)}`;
}

export function StaffView({ measures, transpose, keyTonicPc, mode, preferFlats, clef, showChords, currentTime }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // Every pitched note drawn, with the seconds it covers, so the playhead can light one without a redraw.
  const spansRef = useRef<Array<{ start: number; end: number; note: StaveNote }>>([]);
  const litRef = useRef<SVGElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => setWidth(Math.floor(entries[0].contentRect.width)));
    ro.observe(el);
    setWidth(Math.floor(el.clientWidth));
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || width < 200) return;
    el.innerHTML = '';
    spansRef.current = [];
    litRef.current = null;
    if (measures.length === 0) return;
    const perLine = Math.max(1, Math.min(4, Math.floor(width / 280)));
    const lines = Math.ceil(measures.length / perLine);
    const lineH = clef === 'treble' ? 150 : 140;
    const staveW = Math.floor((width - 16) / perLine);
    const renderer = new Renderer(el, Renderer.Backends.SVG);
    renderer.resize(width, lines * lineH + 20);
    const ctx = renderer.getContext();
    ctx.setFont('Libre Franklin', 10);
    const keySpec = vexKeySpec(keyTonicPc, mode, preferFlats);
    const restKey = clef === 'treble' ? 'b/4' : 'd/3';
    const ties: StaveTie[] = [];
    let pendingTie: StaveNote | null = null;
    let pendingLine = -1;

    measures.forEach((m, i) => {
      const line = Math.floor(i / perLine), col = i % perLine;
      const x = 8 + col * staveW, y = 30 + line * lineH;
      const stave = new Stave(x, y, staveW);
      if (col === 0) { stave.addClef(clef); stave.addKeySignature(keySpec); }
      if (i === 0) stave.addTimeSignature('4/4');
      stave.setContext(ctx).draw();

      const notes: StaveNote[] = [];
      const chordAt = new Map<number, string>();
      if (showChords) for (const c of m.chords) {
        if (c.seg.rootPc === NO_CHORD_ROOT) continue;
        chordAt.set(c.tick, chordName({ rootPc: mod(c.seg.rootPc + transpose, 12), quality: c.seg.quality }, preferFlats));
      }
      const noteTicks: number[] = [];
      for (const gn of m.notes) {
        const pieces = splitTicks(gn.ticks);
        let tick = gn.tick;
        pieces.forEach((tk, idx) => {
          const dur = TICK_DURATION[tk];
          let note: StaveNote;
          if (gn.midi === null) {
            note = new StaveNote({ clef, keys: [restKey], duration: `${dur}r` });
            pendingTie = null;
          } else {
            note = new StaveNote({ clef, keys: [vexKey(gn.midi + transpose, preferFlats)], duration: dur });
            const tickSec = (m.endTime - m.startTime) / 16;
            spansRef.current.push({ start: m.startTime + tick * tickSec, end: m.startTime + (tick + tk) * tickSec, note });
            if (idx === 0 && gn.tiePrev && pendingTie) {
              // Across a line break VexFlow would draw a straight line between systems: tie only within a line.
              if (pendingLine === line) ties.push(new StaveTie({ first_note: pendingTie, last_note: note, first_indices: [0], last_indices: [0] }));
              else ties.push(new StaveTie({ first_note: undefined, last_note: note, first_indices: [0], last_indices: [0] }));
            }
            if (idx > 0) ties.push(new StaveTie({ first_note: notes[notes.length - 1], last_note: note, first_indices: [0], last_indices: [0] }));
            pendingTie = idx === pieces.length - 1 && gn.tieNext ? note : null;
            pendingLine = line;
          }
          notes.push(note);
          noteTicks.push(tick);
          tick += tk;
        });
      }
      // Attach chord symbols to the first note at/after each chord tick (one line per note).
      const perNote = new Map<number, string[]>();
      for (const [tick, label] of chordAt) {
        let idx = noteTicks.findIndex((t) => t >= tick);
        if (idx === -1) idx = notes.length - 1;
        if (idx < 0) continue;
        const arr = perNote.get(idx) ?? [];
        if (arr[arr.length - 1] !== label) arr.push(label);
        perNote.set(idx, arr);
      }
      for (const [idx, labels] of perNote) {
        notes[idx].addModifier(new Annotation(labels.slice(0, 3).join('  ')).setFont('Libre Franklin', 11, 'bold').setVerticalJustification(Annotation.VerticalJustify.TOP), 0);
      }
      const voice = new Voice({ num_beats: 4, beat_value: 4 }).setStrict(false);
      voice.addTickables(notes);
      Accidental.applyAccidentals([voice], keySpec);
      const beams = Beam.generateBeams(notes);
      new Formatter().joinVoices([voice]).formatToStave([voice], stave);
      voice.draw(ctx, stave);
      beams.forEach((b) => b.setContext(ctx).draw());
    });
    ties.forEach((t) => t.setContext(ctx).draw());
  }, [measures, transpose, keyTonicPc, mode, preferFlats, clef, showChords, width]);

  // Light the note under the playhead in red, the chart's pointer, by restyling its drawn paths.
  useEffect(() => {
    const paint = (g: SVGElement | null, on: boolean) => {
      if (!g) return;
      g.querySelectorAll<SVGElement>('path, rect, text').forEach((p) => {
        if (p.getAttribute('fill') !== 'none') p.style.fill = on ? T.red : '';
        if (p.getAttribute('stroke') !== 'none') p.style.stroke = on ? T.red : '';
      });
    };
    const t = currentTime ?? -1;
    const span = spansRef.current.find((s) => s.start <= t && t < s.end);
    const g = span ? (span.note.getSVGElement() as SVGElement | undefined) ?? null : null;
    if (g === litRef.current) return;
    paint(litRef.current, false);
    paint(g, true);
    litRef.current = g;
  }, [currentTime, measures, transpose, keyTonicPc, mode, preferFlats, clef, showChords, width]);

  return <div className="paper" ref={ref} />;
}
