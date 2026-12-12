import { useState } from 'react';
import { ACTIONS } from '../../data/actions';
import { IDEAS, billDef } from '../../data/bills';
import { actionError, cancelAction, scheduleAction, wardView } from '../../engine/sim';
import { PROJECTS } from '../../data/projects';
import { formatDay } from '../../engine/calendar';
import { actionDef } from '../../data/actions';
import type { GameState } from '../../engine/types';
import type { Update } from '../Game';
import { WardViewTag } from '../bits';

export function ActionsView({ state, update }: { state: GameState; update: Update }) {
  const [memberId, setMemberId] = useState(state.members[0]!.id);
  const open = state.bills.filter((b) => b.status === 'committee' && b.sponsor !== 'player');
  const [billUid, setBillUid] = useState<number | undefined>(open[0]?.uid);
  const usedIdeas = new Set(state.bills.filter((b) => b.sponsor === 'player' && b.status !== 'failed').map((b) => b.defId));
  const ideas = IDEAS.filter((i) => !usedIdeas.has(i.id));
  const [ideaId, setIdeaId] = useState(ideas[0]?.id);
  const projects = PROJECTS.filter((p) => !state.budget?.tried.includes(p.id) && !state.budget?.projects.includes(p.id));
  const [projectId, setProjectId] = useState(projects[0]?.id);
  const sched = [state.action, ...state.queue].filter(Boolean);

  return (
    <div className="actions">
      <div className="action-grid">
        {ACTIONS.map((a) => {
          const err = actionError(state, a.id) ?? (a.targetBill && !open.find((b) => b.uid === billUid) ? 'No bill to lobby on' : undefined) ?? (a.targetIdea && !ideas.find((i) => i.id === ideaId) ? 'No ideas left' : undefined) ?? (a.targetProject && !projects.find((p) => p.id === projectId) ? 'No projects left' : undefined);
          return (
            <div key={a.id} className="action panel">
              <div className="action-top">
                <strong>{a.name}</strong>
                <span className="muted small">{a.days} day{a.days > 1 ? 's' : ''}</span>
              </div>
              <p className="muted small">{a.line}</p>
              <div className="chips">
                {a.energy > 0 && <span className="chip down">Energy −{a.energy}</span>}
                {a.energy < 0 && <span className="chip up">Energy +{-a.energy}</span>}
                {a.pc > 0 && <span className="chip down">Capital −{a.pc}</span>}
              </div>
              {a.targetMember && (
                <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                  {state.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              )}
              {a.targetBill && (
                <select value={billUid} onChange={(e) => setBillUid(Number(e.target.value))}>
                  {open.map((b) => <option key={b.uid} value={b.uid}>{billDef(b.defId).title}</option>)}
                </select>
              )}
              {a.targetProject && projects.length > 0 && (
                <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name} (${p.cost}k)</option>)}
                </select>
              )}
              {a.targetIdea && (
                <>
                  <select value={ideaId} onChange={(e) => setIdeaId(e.target.value)}>
                    {ideas.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
                  </select>
                  {ideaId && <div className="small"><WardViewTag v={wardView(state, ideaId)} /></div>}
                </>
              )}
              <button className="btn primary" disabled={!!err} title={err}
                onClick={() => update(scheduleAction(state, a.id, { memberId: a.targetMember ? memberId : undefined, billUid: a.targetBill ? billUid : undefined, ideaId: a.targetIdea ? ideaId : undefined, projectId: a.targetProject ? projectId : undefined }))}>
                {err ?? 'Schedule'}
              </button>
            </div>
          );
        })}
      </div>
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
