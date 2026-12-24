import { useEffect, useRef, useState } from 'react';
import { confidenceOf, evidenceFor, type RagaFit, type RagaMatch, type RagaModel } from '../theory/ragaFit';
import { JATI_LABEL, PRAHAR_LABEL, absentDegrees, arohaSwaras, avarohaSwaras, jatiOf, praharOfHour, varjit, type Raga, type Swara } from '../theory/ragas/schema';
import { RAGAS, ragaById } from '../theory/ragas';
import { HINDUSTANI_LONG, HINDUSTANI_SHORT } from '../theory/notation';
import { pcName } from '../theory/pitch';
import { fmtTime } from '../utils/time';
import { confidenceWord, sargam } from '../utils/ragaText';
import { SargamLadder } from './SargamLadder';

const long = (s: Swara) => HINDUSTANI_LONG[HINDUSTANI_SHORT.indexOf(s)];
const sure = (m: RagaMatch) => ['clear', 'likely'].includes(confidenceOf(m));
const UNKNOWN_RAGA = `The app knows ${RAGAS.length} ragas, so this may be one it does not know.`;

/** What the recordings the app learned from say about a match, in words. */
function likeRecordings({ raga, odds }: RagaMatch, model: RagaModel): string {
  const performers = model.melodies?.ragas.get(raga.id)?.performers;
  if (!performers || odds === null) return `There was too little to compare with recordings of ${raga.name}, so this rests on its written description.`;
  const how = odds >= 2 ? 'closely matches' : odds >= 0 ? 'resembles' : odds >= -2 ? 'only partly resembles' : 'does not resemble';
  return `The way the melody moves ${how} the recordings of ${raga.name} the app learned from, by ${performers} performers.`;
}

function Sources({ raga }: { raga: Raga | null }) {
  return (
    <div className="hint raga-sources">
      {raga?.disputed && (
        <details>
          <summary>Where the references disagree</summary>
          <ul>{raga.disputed.map((d) => <li key={d}>{d}</li>)}</ul>
        </details>
      )}
      <p>Percentages compare the {RAGAS.length} ragas in this app with each other, so a raga outside that list appears as its nearest neighbour. In a test on 71 concerts in these ragas, the top match was right for 67 after ten minutes and for 64 from 90 seconds. On song previews it is right about four times in five.</p>
      <p>Raga details are compiled from references and not yet checked by a musician. How performers move through each raga was learned from concerts in the Indian Art Music Raga Recognition Dataset (Music Technology Group, Universitat Pompeu Fabra) and from song previews.</p>
    </div>
  );
}

interface Props {
  fit: RagaFit;
  /** Whether the recording is too short to name a raga from. */
  short: boolean;
  model: RagaModel;
  /** Whether the recording counts as Indian classical music, by its sound or because the listener said so. */
  indian: boolean;
  /** Whether that is the listener's word and not the app's guess. */
  toldSo: boolean;
  onAsRaga: () => void;
  preferFlats: boolean;
  /** Tonic the rest of the app is using. */
  notationSa: number;
  /** Whether the listener picked the key or Sa, here or in the key card. */
  saChosen: boolean;
  /** Sets Sa for the whole app; null goes back to the automatic one. */
  onUseSa: (pc: number | null) => void;
  onSeek: (seconds: number) => void;
  /** Set when the take was recorded just now, so the hour is known. */
  recordedNow: boolean;
}

export function RagaCard({ fit, short, model, indian, toldSo, onAsRaga, preferFlats, notationSa, saChosen, onUseSa, onSeek, recordedNow }: Props) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [phrase, setPhrase] = useState<string | null>(null);
  // Some buttons disappear when pressed; focus then moves to the heading above what changed, not to the page.
  const nameRef = useRef<HTMLDivElement>(null), ladderRef = useRef<HTMLHeadingElement>(null);
  // Saying "this is a raga performance" moves the card to the top of the page; focus goes along.
  const wasIndian = useRef(indian);
  useEffect(() => { if (indian && !wasIndian.current) nameRef.current?.focus(); wasIndian.current = indian; }, [indian]);
  const top = fit.matches[0];
  if (short || !top) {
    return (
      <section className="panel">
        <div className="panel-head"><h2>Raga</h2></div>
        <div className="notice">{short ? 'This recording is too short to name a raga. That takes at least a minute, and longer is better: a raga shows in how the melody moves and where it rests.'
          : 'There is too little melody here to name a raga. Try a longer passage of one voice or instrument.'}</div>
      </section>
    );
  }
  const match = fit.matches.find((m) => m.raga.id === pickedId) ?? top;
  // Too weak to announce: list the closest ragas and leave the choice to the listener.
  const undecided = pickedId === null && confidenceOf(top) === 'unclear';
  const { raga } = match;
  const ev = evidenceFor(fit.summary, raga, model);
  const omitted = varjit(raga);
  const pick = (m: RagaMatch) => { setPickedId(m.raga.id); setPhrase(null); };
  const chooseSa = (pc: number | null) => { onUseSa(pc); setPickedId(null); setPhrase(null); nameRef.current?.focus(); };
  const sa = pcName(fit.saPc, preferFlats), keySa = pcName(notationSa, preferFlats);
  const heard = new Set(ev.phrases.map((p) => p.text));
  const unheard = raga.pakad.filter((p) => !heard.has(p));
  const rows: Array<[string, string]> = [
    ['Family', raga.thaat ? `${raga.thaat} thaat` : 'outside the ten thaats, from Carnatic music'],
    ['Notes', `${JATI_LABEL[jatiOf(arohaSwaras(raga))]} up, ${JATI_LABEL[jatiOf(avarohaSwaras(raga))]} down`],
    ['Left out', [absentDegrees(raga).length ? `${absentDegrees(raga).join(' and ')} always` : '', omitted.aroha.length ? `${omitted.aroha.map(long).join(', ')} going up` : '', omitted.avaroha.length ? `${omitted.avaroha.map(long).join(', ')} coming down` : ''].filter(Boolean).join('; ') || 'nothing'],
    ['Main notes', `${long(raga.vadi)} (vadi), ${long(raga.samvadi)} (samvadi)`],
    ['Time', raga.prahar.map((p) => PRAHAR_LABEL[p]).join('; ') + (recordedNow && raga.prahar.includes(praharOfHour(new Date().getHours())) ? '. That is now.' : '')],
    ...(raga.season ? [['Season', raga.season] as [string, string]] : []),
    ['Mood', raga.rasa.join(', ')],
    ...(raga.bandish.length ? [['Known songs', raga.bandish.map((b) => `${b.title} (${b.form})`).join('; ')] as [string, string]] : []),
  ];

  return (
    <section className="panel raga">
      <div className="panel-head">
        <h2>Raga</h2>
        <span className="sub">Judged by phrases, resting notes and direction, not only by which notes occur.</span>
      </div>
      {!indian && (
        <div className="notice raga-ask">
          <span>{toldSo ? 'You said this is not a raga performance, so any raga here is only the nearest match.' : 'This sounds like Western music to the app, so any raga here is only the nearest match. The app can be wrong about that.'}</span>
          <button className="btn sm" onClick={onAsRaga}>This is a raga performance</button>
        </div>
      )}

      <div className="raga-top">
        <div>
          <div className="key-display" aria-live="polite" ref={nameRef} tabIndex={-1}><span className="swap" key={undecided ? 'none' : raga.id}>{undecided ? 'No clear raga' : raga.name}</span></div>
          <div className="row">
            {!undecided && <span className={`chip ${indian && match === top && sure(top) ? 'accent' : ''}`}>{match !== top ? 'alternative' : indian ? confidenceWord(top) : 'nearest raga'}</span>}
            <span className="chip">Sa = {sa}</span>
            {fit.saPc !== notationSa && (
              <>
                <button className="btn sm" onClick={() => chooseSa(fit.saPc)}>Use {sa} as Sa everywhere</button>
                <button className="btn ghost sm" onClick={() => chooseSa(notationSa)}>Try {keySa} as Sa</button>
              </>
            )}
            {saChosen && <button className="btn ghost sm" onClick={() => chooseSa(null)}>Back to automatic Sa</button>}
          </div>
          <p className="raga-feeling">{undecided ? <>No raga fits this well enough to name. The closest are listed here; choose one to see how it compares. {UNKNOWN_RAGA}</> : raga.feeling}</p>
        </div>
        <div className="raga-alts" role="group" aria-label="Closest ragas">
          {fit.matches.slice(0, 4).map((m) => (
            <button key={m.raga.id} className={`match ${m === match && !undecided ? 'selected' : ''}`} onClick={() => pick(m)} aria-pressed={m === match && !undecided}>
              <span className="name">{m.raga.name}<span className="muted mono">{m.share < 0.01 ? '<1' : Math.round(m.share * 100)}%</span></span>
              <span className="conf-bar"><span className="conf-fill" style={{ display: 'block', transform: `scaleX(${Math.max(0.01, m.share)})` }} /></span>
            </button>
          ))}
        </div>
      </div>

      {!undecided && <><div className="grid cols-2">
        <div className="card">
          <div className="card-head">
            <h3 ref={ladderRef} tabIndex={-1}>{phrase ? 'Phrase on the ladder' : 'Going up, then coming down'}</h3>
            {phrase && <button className="btn ghost sm" onClick={() => { setPhrase(null); ladderRef.current?.focus(); }}>Show the scale</button>}
          </div>
          <SargamLadder raga={raga} phrase={phrase} />
          <div className="raga-line">{sargam(phrase ?? raga.aroha)}{!phrase && <><br />{sargam(raga.avaroha)}</>}</div>
          {unheard.length > 0 && (
            <div className="why">
              <h4>Phrases to listen for</h4>
              <div className="phrases">
                {unheard.slice(0, 3).map((p) => (
                  <button key={p} className={`phrase ${phrase === p ? 'selected' : ''}`} aria-pressed={phrase === p} onClick={() => setPhrase(phrase === p ? null : p)}>
                    <span className="mono">{sargam(p)}</span>
                    <span className="muted">not heard here</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <h3>Why it matched</h3>
          <div className="why">
            <h4>Phrases heard</h4>
            {ev.phrases.length === 0 && <p className="hint">None of its known phrases were heard, so this rests on the notes{match.odds === null ? ' and their direction' : ', their direction and the comparison below'}.</p>}
            {ev.phrases.length > 0 && ev.phrases.every((p) => p.run) && <p className="hint">Only straight runs along its scale were heard. Other music in the same notes has those too, so they prove little.</p>}
            <div className="phrases">
              {ev.phrases.slice(0, 5).map((p) => (
                <button key={p.text} className={`phrase ${phrase === p.text ? 'selected' : ''}`} aria-pressed={phrase === p.text} onClick={() => { setPhrase(p.text); onSeek(p.at[0][0]); }}>
                  <span className="mono">{sargam(p.text)}</span>
                  <span className="muted">{p.count === 1 ? 'once' : `${p.count} times`}, first at {fmtTime(p.at[0][0])}</span>
                </button>
              ))}
            </div>
            <h4>Compared with recordings</h4>
            <p>{likeRecordings(match, model)}</p>
            <h4>Resting notes</h4>
            <div className="bars">
              {ev.resting.slice(0, 5).map((r) => (
                <div className={`bar-row ${r.role === 'other' && r.swara !== 'S' ? '' : 'accent'}`} key={r.swara}>
                  <span>{long(r.swara)}{(r.role === 'vadi' || r.role === 'samvadi') && <span className="muted"> ({r.role})</span>}</span>
                  <div className="track"><div className="fill" style={{ transform: `scaleX(${Math.max(0.02, r.share)})` }} /></div>
                  <span className="mono">{Math.round(r.share * 100)}%</span>
                </div>
              ))}
            </div>
            <h4>Direction</h4>
            <p>{Math.round(ev.ruleFit * 100)}% of {ev.steps} steps follow its ascent and descent.
              {ev.passingShare >= 0.005 && ` Another ${Math.round(ev.passingShare * 100)}% touch notes it allows only in passing.`}
              {ev.breaks[0] && ` The commonest exception is ${long(ev.breaks[0].swara)}${ev.breaks[0].when === 'foreign' ? ', which it does not use' : ` ${ev.breaks[0].when === 'rising' ? 'going up' : 'coming down'}`}.`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <h3>Easily confused with</h3>
          <dl className="raga-facts">
            {raga.confusables.map((c) => {
              const other = c.id && ragaById(c.id), rival = other && fit.matches.find((m) => m.raga.id === c.id);
              return (
                <div key={c.name}>
                  <dt>{rival ? <button className="linklike" onClick={() => { pick(rival); nameRef.current?.focus(); }}>{c.name}</button> : c.name}</dt>
                  <dd>{c.tell}</dd>
                </div>
              );
            })}
          </dl>
        </div>
        <div className="card">
          <h3>About {raga.name}</h3>
          <dl className="raga-facts compact">
            {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </div>
      {raga.ornaments && <p className="hint">{raga.ornaments.join(' ')}</p>}</>}
      <Sources raga={undecided ? null : raga} />
    </section>
  );
}

/** The short form for Overview: the name, the feeling and the best reason. */
export function RagaSummary({ fit, model, preferFlats, onOpen }: { fit: RagaFit; model: RagaModel; preferFlats: boolean; onOpen: () => void }) {
  const top = fit.matches[0];
  if (!top) return null;
  const ev = evidenceFor(fit.summary, top.raga, model), best = ev.phrases[0], second = fit.matches[1];
  if (confidenceOf(top) === 'unclear') {
    return (
      <section className="panel raga-summary">
        <div>
          <h3>Raga</h3>
          <div className="key-display">No clear raga</div>
          <div className="row">
            <span className="chip quiet">closest: {top.raga.name}, {second.raga.name}</span>
            <span className="chip">Sa = {pcName(fit.saPc, preferFlats)}</span>
          </div>
        </div>
        <div>
          <p className="raga-feeling">No raga fits this well enough to name. {UNKNOWN_RAGA}</p>
          <p className="hint">A longer recording gives a better answer.</p>
          <button className="btn sm" onClick={onOpen}>See the closest</button>
        </div>
      </section>
    );
  }
  return (
    <section className="panel raga-summary">
      <div>
        <h3>Raga</h3>
        <div className="key-display">{top.raga.name}</div>
        <div className="row">
          <span className={`chip ${sure(top) ? 'accent' : ''}`}>{confidenceWord(top)}</span>
          <span className="chip">Sa = {pcName(fit.saPc, preferFlats)}</span>
          {confidenceOf(top) !== 'clear' && <span className="chip quiet">or {second.raga.name}</span>}
        </div>
      </div>
      <div>
        <p className="raga-feeling">{top.raga.feeling}</p>
        <p className="hint">
          {best ? <>Heard its phrase <span className="mono">{sargam(best.text)}</span> {best.count === 1 ? 'once' : `${best.count} times`}. </> : null}
          Traditional time: {PRAHAR_LABEL[top.raga.prahar[0]]}.
        </p>
        <button className="btn sm" onClick={onOpen}>See why</button>
      </div>
    </section>
  );
}
