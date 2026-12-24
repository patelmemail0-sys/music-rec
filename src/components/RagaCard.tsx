import { useRef, useState } from 'react';
import { confidenceOf, evidenceFor, type RagaFit, type RagaMatch, type RagaModel } from '../theory/ragaFit';
import { JATI_LABEL, PRAHAR_LABEL, absentDegrees, arohaSwaras, avarohaSwaras, jatiOf, praharOfHour, varjit, type Raga, type Swara } from '../theory/ragas/schema';
import { RAGAS, ragaById } from '../theory/ragas';
import { HINDUSTANI_LONG, HINDUSTANI_SHORT } from '../theory/notation';
import { pcName } from '../theory/pitch';
import { fmtTime } from '../utils/time';
import { confidenceWord, sargam } from '../utils/ragaText';
import { SargamLadder } from './SargamLadder';

const long = (s: Swara) => HINDUSTANI_LONG[HINDUSTANI_SHORT.indexOf(s)];

function Sources({ raga, trained }: { raga: Raga; trained: boolean }) {
  return (
    <div className="hint raga-sources">
      {raga.disputed && (
        <details>
          <summary>Where the references disagree</summary>
          <ul>{raga.disputed.map((d) => <li key={d}>{d}</li>)}</ul>
        </details>
      )}
      <p>Percentages compare the {RAGAS.length} ragas in this app with each other, so a raga outside that list appears as its nearest neighbour.{!trained && ' How often the top match is right has not been measured on concert recordings.'}</p>
      <p>Raga details are compiled from references and not yet checked by a musician.</p>
    </div>
  );
}

interface Props {
  fit: RagaFit;
  model: RagaModel;
  /** Whether the model was trained and measured on concert recordings. */
  trained: boolean;
  /** Whether the recording behaves like Indian classical music at all. */
  indian: boolean;
  preferFlats: boolean;
  /** Tonic the rest of the app is using. */
  notationSa: number;
  /** The Sa the app finds by itself. Differs from the fit's when the user chose another. */
  autoSa: number;
  /** Sets Sa for the whole app; null goes back to the automatic one. */
  onUseSa: (pc: number | null) => void;
  onSeek: (seconds: number) => void;
  /** Set when the take was recorded just now, so the hour is known. */
  recordedNow: boolean;
}

export function RagaCard({ fit, model, trained, indian, preferFlats, notationSa, autoSa, onUseSa, onSeek, recordedNow }: Props) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [phrase, setPhrase] = useState<string | null>(null);
  // Some buttons disappear when pressed; focus then moves to the heading above what changed, not to the page.
  const nameRef = useRef<HTMLDivElement>(null), ladderRef = useRef<HTMLHeadingElement>(null);
  const top = fit.matches[0];
  if (!top) {
    return (
      <section className="panel">
        <div className="panel-head"><h2>Raga</h2></div>
        <div className="notice">There is too little melody here to name a raga. Try a longer passage, ideally a minute or more of one voice or instrument.</div>
      </section>
    );
  }
  const match = fit.matches.find((m) => m.raga.id === pickedId) ?? top;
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
      {!indian && <div className="notice">This recording behaves more like Western music than a raga performance. The nearest raga is shown for comparison only.</div>}

      <div className="raga-top">
        <div>
          <div className="key-display" aria-live="polite" ref={nameRef} tabIndex={-1}><span className="swap" key={raga.id}>{raga.name}</span></div>
          <div className="row">
            <span className={`chip ${indian && match === top && confidenceOf(top) !== 'tentative' ? 'accent' : ''}`}>{match !== top ? 'alternative' : indian ? confidenceWord(top) : 'nearest raga'}</span>
            <span className="chip">Sa = {sa}</span>
            {fit.saPc !== notationSa && (
              <>
                <button className="btn sm" onClick={() => chooseSa(fit.saPc)}>Use {sa} as Sa everywhere</button>
                <button className="btn ghost sm" onClick={() => chooseSa(notationSa)}>Try {keySa} as Sa</button>
              </>
            )}
            {fit.saPc !== autoSa && <button className="btn ghost sm" onClick={() => chooseSa(null)}>Back to automatic Sa</button>}
          </div>
          <p className="raga-feeling">{raga.feeling}</p>
        </div>
        <div className="raga-alts" role="group" aria-label="Closest ragas">
          {fit.matches.slice(0, 4).map((m) => (
            <button key={m.raga.id} className={`match ${m === match ? 'selected' : ''}`} onClick={() => pick(m)} aria-pressed={m === match}>
              <span className="name">{m.raga.name}<span className="muted mono">{m.share < 0.01 ? '<1' : Math.round(m.share * 100)}%</span></span>
              <span className="conf-bar"><span className="conf-fill" style={{ display: 'block', transform: `scaleX(${Math.max(0.01, m.share)})` }} /></span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid cols-2">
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
            {ev.phrases.length === 0 && <p className="hint">None of its known phrases were heard, so this rests on the notes and their direction.</p>}
            {ev.phrases.length > 0 && ev.phrases.every((p) => p.run) && <p className="hint">Only straight runs along its scale were heard. Other music in the same notes has those too, so they prove little.</p>}
            <div className="phrases">
              {ev.phrases.slice(0, 5).map((p) => (
                <button key={p.text} className={`phrase ${phrase === p.text ? 'selected' : ''}`} aria-pressed={phrase === p.text} onClick={() => { setPhrase(p.text); onSeek(p.at[0][0]); }}>
                  <span className="mono">{sargam(p.text)}</span>
                  <span className="muted">{p.count === 1 ? 'once' : `${p.count} times`}, first at {fmtTime(p.at[0][0])}</span>
                </button>
              ))}
            </div>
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
      {raga.ornaments && <p className="hint">{raga.ornaments.join(' ')}</p>}
      <Sources raga={raga} trained={trained} />
    </section>
  );
}

/** The short form for Overview: the name, the feeling and the best reason. */
export function RagaSummary({ fit, model, preferFlats, onOpen }: { fit: RagaFit; model: RagaModel; preferFlats: boolean; onOpen: () => void }) {
  const top = fit.matches[0];
  if (!top) return null;
  const ev = evidenceFor(fit.summary, top.raga, model), best = ev.phrases[0], second = fit.matches[1];
  return (
    <section className="panel raga-summary">
      <div>
        <h3>Raga</h3>
        <div className="key-display">{top.raga.name}</div>
        <div className="row">
          <span className={`chip ${confidenceOf(top) === 'tentative' ? '' : 'accent'}`}>{confidenceWord(top)}</span>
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
