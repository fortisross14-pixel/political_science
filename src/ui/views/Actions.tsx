// Things that take your days. Policy changes themselves are made on the Policies screen.
import { useState } from 'react';
import { ACTIONS, actionDef } from '../../data/actions';
import { formatDay } from '../../engine/calendar';
import { canDeclare, districtName } from '../../engine/campaign';
import { districtApproval, fundsLabel, placeOf } from '../../engine/core';
import { actionError, cancelAction, pendingProposals, proposalTitle, scheduleAction } from '../../engine/sim';
import type { ActionDef, GameState } from '../../engine/types';
import type { Update } from '../Game';

const GROUPS = ['Campaign', 'Your district', 'The city', 'Council', 'Yourself'] as const;

export function ActionsView({ state, update }: { state: GameState; update: Update }) {
  const place = placeOf(state);
  const open = pendingProposals(state);
  const [memberId, setMemberId] = useState(state.members[0]!.id);
  const [uid, setUid] = useState<number | undefined>(open[0]?.uid);
  const districts = state.race?.districts ?? place.districts.map((d) => d.id);
  const [districtId, setDistrictId] = useState(districts[0]!);
  const sched = [state.action, ...state.queue].filter(Boolean);

  const visible = (a: ActionDef) => {
    if (a.id === 'sponsor') return false;
    if (a.seat !== 'any' && a.seat !== state.seat) return false;
    if (a.campaign) return !!state.race;
    if (a.special === 'declare') return canDeclare(state);
    return true;
  };

  const card = (a: ActionDef) => {
    const needsProposal = a.target === 'memberProposal';
    const err = actionError(state, a.id) ?? (needsProposal && !open.find((p) => p.uid === uid) ? 'Nothing on the agenda' : undefined);
    return (
      <div key={a.id} className={`action panel ${a.campaign ? 'campaign' : ''}`}>
        <div className="action-top">
          <strong>{a.name}</strong>
          <span className="muted small">{a.days} day{a.days > 1 ? 's' : ''}</span>
        </div>
        <p className="muted small">{a.line}</p>
        <div className="chips">
          {a.energy > 0 && <span className="chip down">Energy −{a.energy}</span>}
          {a.energy < 0 && <span className="chip up">Energy +{-a.energy}</span>}
          {a.pc > 0 && <span className="chip down">Capital −{a.pc}</span>}
          {a.funds > 0 && <span className="chip down">−{fundsLabel(state, a.funds)}</span>}
        </div>
        {a.target === 'district' && (
          <select value={districtId} onChange={(e) => setDistrictId(e.target.value)} aria-label="District">
            {districts.map((id) => (
              <option key={id} value={id}>
                {districtName(state, id)} · {state.race ? `known ${Math.round(state.opinion[id]!.rec * 100)}%` : `approval ${districtApproval(state, id).toFixed(0)}%`}
              </option>
            ))}
          </select>
        )}
        {(a.target === 'member' || needsProposal) && (
          <select value={memberId} onChange={(e) => setMemberId(e.target.value)} aria-label="Council member">
            {state.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        )}
        {needsProposal && open.length > 0 && (
          <select value={uid} onChange={(e) => setUid(Number(e.target.value))} aria-label="Proposal">
            {open.map((p) => <option key={p.uid} value={p.uid}>{proposalTitle(p)}</option>)}
          </select>
        )}
        <button className="btn primary" disabled={!!err} title={err}
          onClick={() => update(scheduleAction(state, a.id, {
            memberId: a.target === 'member' || needsProposal ? memberId : undefined,
            uid: needsProposal ? uid : undefined,
            districtId: a.target === 'district' ? districtId : undefined,
          }))}>
          {err ?? 'Schedule'}
        </button>
      </div>
    );
  };

  return (
    <div className="actions">
      <p className="muted">To change a policy, go to <b>Policies</b>. These are the things that take your days.</p>
      {GROUPS.map((g) => {
        const items = ACTIONS.filter((a) => a.group === g && visible(a));
        if (!items.length) return null;
        return (
          <section key={g}>
            <h3 className="group-title">{g}</h3>
            <div className="action-grid">{items.map(card)}</div>
          </section>
        );
      })}
      <section className="panel">
        <h2>Scheduled</h2>
        {!sched.length && <p className="muted">Nothing yet. Actions run while the days pass.</p>}
        {sched.map((a, i) => (
          <div key={i} className="past">
            <strong>{actionDef(a!.defId).name}</strong>
            <span className="muted small">{formatDay(a!.start, false)} – {formatDay(a!.end, false)}</span>
            {a!.start > state.day && <button className="btn small ghost" onClick={() => update(cancelAction(state, i))}>Cancel</button>}
          </div>
        ))}
      </section>
    </div>
  );
}
