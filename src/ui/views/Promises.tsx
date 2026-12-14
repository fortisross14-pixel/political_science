// D04: the term's promises on the briefing: progress toward each, and the ones still on offer.
import { useState } from 'react';
import { formatDay } from '../../engine/calendar';
import { makePledge, PLEDGE, pledgeError, pledgeOnTrack, pledgeOptions, pledgeProgress } from '../../engine/pledges';
import type { GameState } from '../../engine/types';
import type { Update } from '../Game';

export function Promises({ state, update }: { state: GameState; update: Update }) {
  const [choosing, setChoosing] = useState(false);
  if (state.seat !== 'mayor') return null;
  const mine = state.pledges ?? [];
  const offer = pledgeOptions(state);
  const canMore = offer.some((p) => !pledgeError(state, p.id));
  if (!mine.length && !canMore) return null;
  return (
    <section className="panel promises">
      <h3>Your promises for the term</h3>
      {!mine.length && <p className="muted small">None yet. Up to {PLEDGE.max}, made in your first year: kept, they count for more than the same results unpromised; broken, they cost more than silence.</p>}
      {mine.map((p) => {
        const ok = pledgeOnTrack(state, p);
        return (
          <div key={p.id} className={`promise ${p.status ?? (ok ? 'on' : 'off')}`}>
            <div className="promise-top">
              <strong>{p.title}</strong>
              <span className={`tag ${p.status === 'kept' || (!p.status && ok) ? 'good' : 'bad'}`}>{p.status === 'kept' ? 'Kept' : p.status === 'broken' ? 'Broken' : ok ? 'On track' : 'Off track'}</span>
            </div>
            <div className="promise-bar" aria-hidden="true"><span style={{ width: `${Math.round(pledgeProgress(state, p) * 100)}%` }} /></div>
            <span className="muted small">Judged when the campaign starts · Election {formatDay(p.due, false)}</span>
          </div>
        );
      })}
      {canMore && !choosing && <button className="btn small" onClick={() => setChoosing(true)}>Make a promise</button>}
      {choosing && (
        <div className="promise-offer">
          {offer.map((p) => {
            const err = pledgeError(state, p.id);
            return (
              <button key={p.id} className="brief-line" disabled={!!err} title={err} onClick={() => { update(makePledge(state, p.id)); setChoosing(false); }}>
                <strong>{p.title}</strong>
                <span className="muted small">{p.kind === 'notax' ? 'No tax goes up' : p.kind === 'budget' ? 'No deficit by the campaign' : p.kind === 'macro' ? `From ${p.base.toFixed(1)} to ${p.target.toFixed(1)}` : `Score from ${p.base.toFixed(0)} to ${p.target.toFixed(0)}`}</span>
              </button>
            );
          })}
          <button className="link small" onClick={() => setChoosing(false)}>Not now</button>
        </div>
      )}
    </section>
  );
}
