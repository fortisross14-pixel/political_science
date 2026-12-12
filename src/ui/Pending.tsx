// The modal that stops the clock: a council meeting, a decision event or Election Day.
import { useState } from 'react';
import { billDef } from '../data/bills';
import { eventDef } from '../data/events';
import { formatDay } from '../engine/calendar';
import {
  castVotes,
  chooseEventOption,
  member,
  playerWard,
  reelectionChance,
  resolveElection,
  sponsorName,
  wardView,
  whipCount,
} from '../engine/sim';
import type { GameState, Vote } from '../engine/types';
import type { Update } from './Game';
import { EffectChips, WardViewTag, WhipBar } from './bits';

export function PendingModal({ state, update }: { state: GameState; update: Update }) {
  const p = state.pending!;
  if (p.kind === 'meeting') return <Meeting state={state} update={update} uids={p.billUids} />;
  if (p.kind === 'event') {
    const ev = eventDef(p.eventId);
    const who = p.memberId ? member(state, p.memberId).name : '';
    return (
      <div className="modal-back">
        <div className="modal">
          <div className="eyebrow">{formatDay(state.day)} · {ev.title}</div>
          <h2 className="headline">{ev.headline}</h2>
          <p>{ev.line.replace('{member}', who)}</p>
          <div className="options">
            {ev.options.map((o, i) => (
              <button key={i} className="option" onClick={() => update(chooseEventOption(state, i))}>
                <strong>{o.label}</strong>
                <span>{o.line}</span>
                <EffectChips fx={o.effects} who={who} />
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  const chance = reelectionChance(state);
  return (
    <div className="modal-back">
      <div className="modal">
        <div className="eyebrow">{formatDay(state.day)} · Election Day</div>
        <h2 className="headline">{Math.round(chance * 100)}% chance to win</h2>
        <p>
          Polls are open in {playerWard(state).name}. Your approval is {state.stats.approval.toFixed(0)}% and your war chest is $
          {Math.round(state.stats.funds).toLocaleString()}. The full campaign and election night arrive in a later update.
        </p>
        <button className="btn primary big" onClick={() => update(resolveElection(state))}>
          Count the votes
        </button>
      </div>
    </div>
  );
}

function Meeting({ state, update, uids }: { state: GameState; update: Update; uids: number[] }) {
  const [votes, setVotes] = useState<Record<number, Vote>>({});
  const bills = uids.map((u) => state.bills.find((b) => b.uid === u)!);
  const ready = bills.every((b) => b.sponsor === 'player' || votes[b.uid]);
  return (
    <div className="modal-back">
      <div className="modal wide">
        <div className="eyebrow">{formatDay(state.day)} · City Council, 7 pm</div>
        <h2>Tonight’s votes</h2>
        <div className="votes">
          {bills.map((b) => {
            const def = billDef(b.defId);
            const whip = whipCount(state, b);
            const mine = b.sponsor === 'player';
            return (
              <div key={b.uid} className="vote-row">
                <div className="vote-info">
                  <div className="vote-title">
                    <strong>{def.title}</strong>
                    <WardViewTag v={wardView(state, b.defId)} />
                  </div>
                  <div className="muted">{def.line}</div>
                  <div className="muted small">Sponsor: {sponsorName(state, b.sponsor)} · Costs {def.cost >= 0 ? `$${def.cost}k/yr` : `saves $${-def.cost}k/yr`}</div>
                  <WhipBar rows={whip.rows} expected={whip.expectedYes} />
                </div>
                <div className="vote-buttons">
                  {mine ? (
                    <span className="tag gold">Your bill: you vote Yes</span>
                  ) : (
                    (['yes', 'no', 'abstain'] as Vote[]).map((v) => (
                      <button key={v} className={`vote-btn v-${v} ${votes[b.uid] === v ? 'on' : ''}`} onClick={() => setVotes({ ...votes, [b.uid]: v })}>
                        {v === 'yes' ? 'Yes' : v === 'no' ? 'No' : 'Abstain'}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="modal-foot">
          <span className="muted">Your ward remembers every vote. Colleagues remember whether you stood with them.</span>
          <button className="btn primary big" disabled={!ready} onClick={() => update(castVotes(state, votes))}>
            Cast votes
          </button>
        </div>
      </div>
    </div>
  );
}
