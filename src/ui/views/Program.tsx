// The platform you run on (core and secondary items), how this term's program is going, and
// the choice to resign and run full time.
import { useState } from 'react';
import { formatDay } from '../../engine/calendar';
import { placeOf } from '../../engine/core';
import { approachesOf, approachName, itemScore, itemStatus, platformError, platformPlace, PROGRAM, programAreas, setPlatform, type Weight } from '../../engine/program';
import { resignError, resignToRun } from '../../engine/sim';
import type { GameState } from '../../engine/types';
import type { AreaId } from '../../world/types';
import { placeDef } from '../../world/places';
import { areaScore } from '../../world/areas';
import { driversOf, viewOf } from '../../world/model';
import { prioritiesOf } from '../../engine/insight';
import type { Update } from '../Game';

const sign = (x: number, d = 1) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}`;

/** This term's program on the briefing: each item, how it moved, what you did, and where it would land if judged today. */
export function ProgramPanel({ state, update }: { state: GameState; update: Update }) {
  const [open, setOpen] = useState(false);
  const p = state.program;
  const live = p && !p.judged && p.placeId === state.placeId;
  const canSet = platformPlace(state) === state.placeId && !state.race;
  if (!live && !canSet) return null;
  if (!live) {
    return (
      <section className="panel program">
        <h3>Your program</h3>
        <p className="muted small">You took office without a platform. Pick one by {formatDay(state.term.start + PROGRAM.late, false)}: what you get done there counts more, and you are judged on it when the term is up.</p>
        {open ? <PlatformPicker state={state} update={update} /> : <button className="btn small" onClick={() => setOpen(true)}>Choose your platform</button>}
      </section>
    );
  }
  const names = Object.fromEntries(programAreas(p.placeId).map((a) => [a.id, a.name]));
  let total = 0;
  const rows = (['core', 'second'] as Weight[]).flatMap((w) =>
    p[w].map((a) => {
      const s = itemStatus(state, a);
      const v = itemScore(w, s);
      total += v;
      return { a, w, s, v };
    }),
  );
  return (
    <section className="panel program">
      <div className="program-head">
        <h3>Your program</h3>
        <span className={`tag ${total >= 0 ? 'good' : 'bad'}`} title="Approval with everyone if the term were judged today">If judged today: {sign(total)}</span>
      </div>
      <p className="muted small">Judged when the campaign starts, {formatDay(state.term.electionDay, false)} is Election Day. Acting where you promised counts {PROGRAM.boost.core}× for core items; if an item gets worse, it is on you, acted or not.</p>
      <div className="program-rows">
        {rows.map(({ a, w, s, v }) => (
          <div key={a} className="program-row">
            <span className={`tag ${w === 'core' ? 'gold' : ''}`}>{w === 'core' ? 'Core' : 'Also'}</span>
            <strong className="small">{names[a]}{s.how && <span className="muted"> · through {approachName(p.placeId, a, s.how)?.toLowerCase()}</span>}</strong>
            <span className={`small ${s.outcome === 'up' ? 'good-text' : s.outcome === 'down' ? 'bad-text' : 'muted'}`}>{sign(s.change)} pts</span>
            <span className={`small ${s.how && s.acted && !s.actedHow ? 'bad-text' : 'muted'}`} title={s.how ? 'Measures in force, and how many were the way you promised' : undefined}>{s.acted ? `${s.acted} measure${s.acted > 1 ? 's' : ''}${s.how ? `, ${s.actedHow} as promised` : ''}` : 'nothing done'}</span>
            <span className={`small ${v >= 0 ? 'good-text' : 'bad-text'}`}>{sign(v)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Choose core and secondary items. */
export function PlatformPicker({ state, update }: { state: GameState; update: Update }) {
  const placeId = platformPlace(state);
  const current = state.platform ?? (state.program && !state.program.judged ? state.program : undefined);
  const [pick, setPick] = useState<Record<string, Weight | undefined>>(() => {
    const o: Record<string, Weight | undefined> = {};
    if (current && current.placeId === placeId) {
      for (const a of current.core) o[a] = 'core';
      for (const a of current.second) o[a] = 'second';
    }
    return o;
  });
  const [how, setHow] = useState<Partial<Record<AreaId, string>>>(() => ({ ...(current?.placeId === placeId ? current?.how ?? {} : {}) }));
  if (!placeId) return null;
  const place = placeDef(placeId);
  const areas = programAreas(placeId);
  const here = placeId === state.placeId;
  const view = here ? viewOf(state.city, driversOf(state.city)) : undefined;
  const care = here ? Object.fromEntries(prioritiesOf(state).map((x, i) => [x.area, i])) : {};
  const core = areas.filter((a) => pick[a.id] === 'core').map((a) => a.id as AreaId);
  const second = areas.filter((a) => pick[a.id] === 'second').map((a) => a.id as AreaId);
  const err = platformError(state, core, second);
  const set = (id: string, w: Weight | undefined) => setPick({ ...pick, [id]: pick[id] === w ? undefined : w });
  return (
    <div className="platform">
      <p className="muted small">Up to {PROGRAM.core} core items and {PROGRAM.second} secondary for {place.name}. Core: what you do there counts {PROGRAM.boost.core}×, and so does the judgement. Secondary: {PROGRAM.boost.second}×, judged half as hard. Say how, if you like: measures done that way count in full, others only half the extra, and the judgement asks whether you kept to it.</p>
      <div className="platform-grid">
        {areas.map((a) => (
          <div key={a.id} className={`platform-row ${pick[a.id] ?? ''}`}>
            <div>
              <strong className="small">{a.name}</strong>
              {view && <span className="muted small"> · score {areaScore(a.id, view).toFixed(0)}{care[a.id]! < 3 ? ' · a top worry' : ''}</span>}
            </div>
            <div className="seg-toggle" role="radiogroup" aria-label={`${a.name} in your platform`}>
              <button role="radio" aria-checked={pick[a.id] === 'core'} className={pick[a.id] === 'core' ? 'on' : ''} onClick={() => set(a.id, 'core')}>Core</button>
              <button role="radio" aria-checked={pick[a.id] === 'second'} className={pick[a.id] === 'second' ? 'on' : ''} onClick={() => set(a.id, 'second')}>Secondary</button>
            </div>
            {pick[a.id] && approachesOf(placeId, a.id as AreaId).length > 1 && (
              <label className="platform-how small">
                <span className="muted">How:</span>
                <select value={how[a.id as AreaId] ?? ''} onChange={(e) => setHow({ ...how, [a.id]: e.target.value || undefined })}>
                  <option value="">Any way that works</option>
                  {approachesOf(placeId, a.id as AreaId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </label>
            )}
          </div>
        ))}
      </div>
      <button className="btn primary" disabled={!!err} title={err} onClick={() => update(setPlatform(state, core, second, how))}>
        {current ? 'Update your platform' : 'Set your platform'}
      </button>
      {err && core.length + second.length > 0 && <span className="muted small"> {err}</span>}
    </div>
  );
}

/** Campaign tab: the platform you are running on, and the option to give up the office to run full time. */
export function RaceExtras({ state, update }: { state: GameState; update: Update }) {
  const [sure, setSure] = useState(false);
  const place = placeOf(state);
  const rerr = resignError(state);
  const target = state.career.target ? placeDef(state.career.target) : undefined;
  const runningUp = !!state.race && (state.race.placeId !== state.placeId || (state.race.office === 'mayor' && state.seat === 'council'));
  const showResign = !state.candidate && target && (runningUp || !rerr);
  return (
    <div className="two">
      {platformPlace(state) && (
        <section className="panel">
          <h2>Your platform</h2>
          {state.platform && <p className="small good-text">Set. You can still change it until Election Day.</p>}
          <PlatformPicker state={state} update={update} />
        </section>
      )}
      {state.candidate && (
        <section className="panel candidate-note">
          <div className="eyebrow">Full-time candidate</div>
          <h2>{state.candidate.resigned ? `You left your post as ${state.candidate.resigned.toLowerCase()}` : 'You hold no office yet'}</h2>
          <p className="small">No votes, no bills, no requests: every day is a campaign day. Rallies, doors and ads go further, fundraisers raise twice as much, and you rest faster. {state.candidate.resigned ? 'Lose, and there is no office to go back to.' : 'Lose, and the career never starts.'}</p>
        </section>
      )}
      {showResign && (
        <section className="panel">
          <h2>Run full time?</h2>
          <p className="small">Resign as {place.title.toLowerCase()} of {place.name} and put everything into the race for {target!.title.toLowerCase()}{target!.id !== place.id ? ` of ${target!.name}` : ''}. Your campaign actions go further, fundraisers raise twice as much and you rest faster; but your bills, requests and deals end today, and if you lose you have nothing to go back to.</p>
          {!sure ? (
            <button className="btn" disabled={!!rerr} title={rerr} onClick={() => setSure(true)}>Resign to run…</button>
          ) : (
            <div className="row-gap">
              <button className="btn danger" onClick={() => update(resignToRun(state))}>Yes, resign today</button>
              <button className="link" onClick={() => setSure(false)}>Keep the job</button>
            </div>
          )}
          {rerr && <p className="muted small">{rerr}.</p>}
        </section>
      )}
    </div>
  );
}
