import { useState } from 'react';
import { ACTIONS, actionDef } from '../../data/actions';
import { IDEAS, POOL, billDef } from '../../data/bills';
import { DIRECTIVES, directiveDef } from '../../data/cityhall';
import { cityView } from '../../engine/mayor';
import { CityTag } from '../bits';
import { PROJECTS } from '../../data/projects';
import { WARDS } from '../../data/watertown';
import { formatDay } from '../../engine/calendar';
import { canDeclareForMayor } from '../../engine/campaign';
import { actionError, budgetOpen, cancelAction, scheduleAction, wardView } from '../../engine/sim';
import type { ActionDef, GameState } from '../../engine/types';
import type { Update } from '../Game';
import { WardViewTag } from '../bits';

const GROUPS: { name: string; ids: string[] }[] = [
  { name: 'Campaign', ids: ['rally', 'doors', 'tv-ad', 'attack-ad'] },
  { name: 'Mayor', ids: ['propose', 'directive', 'press-conf', 'town-hall'] },
  { name: 'Your ward', ids: ['office-hours', 'canvass', 'budget-ask'] },
  { name: 'City Hall', ids: ['coffee', 'lobby', 'deal', 'draft', 'declare'] },
  { name: 'Yourself', ids: ['press', 'fundraiser', 'rest'] },
];

export function ActionsView({ state, update }: { state: GameState; update: Update }) {
  const [memberId, setMemberId] = useState(state.members[0]!.id);
  const open = state.bills.filter((b) => b.status === 'committee' && b.sponsor !== 'player' && b.defId !== 'city-budget');
  const [billUid, setBillUid] = useState<number | undefined>(open[0]?.uid);
  const usedIdeas = new Set(state.bills.filter((b) => b.sponsor === 'player' && b.status !== 'failed').map((b) => b.defId));
  const busy = new Set([...state.laws.map((l) => l.defId), ...state.bills.filter((b) => b.status === 'committee').map((b) => b.defId)]);
  const ideas = state.cityHall ? [...POOL, ...IDEAS].filter((i) => !busy.has(i.id)) : IDEAS.filter((i) => !usedIdeas.has(i.id));
  const directives = DIRECTIVES.filter((d) => !state.cityHall?.directives.some((x) => x.id === d.id));
  const [directiveId, setDirectiveId] = useState(directives[0]?.id);
  const [ideaId, setIdeaId] = useState(ideas[0]?.id);
  const projects = PROJECTS.filter((p) => !state.budget?.tried.includes(p.id) && !state.budget?.projects.includes(p.id));
  const [projectId, setProjectId] = useState(projects[0]?.id);
  const raceWards = state.race?.wards ?? [];
  const [wardId, setWardId] = useState(raceWards[0] ?? state.player.wardId);
  const sched = [state.action, ...state.queue].filter(Boolean);

  // Seasonal actions only show when they can be used.
  const visible = (a: ActionDef) => {
    if (a.campaign) return !!state.race;
    const office = a.office ?? 'council';
    if (office !== 'any' && office !== state.career.office) return false;
    if (a.id === 'budget-ask') return budgetOpen(state);
    if (a.special === 'declare') return canDeclareForMayor(state);
    return true;
  };

  const card = (a: ActionDef) => {
    const err =
      actionError(state, a.id) ??
      (a.targetBill && !open.find((b) => b.uid === billUid) ? 'No bill to lobby on' : undefined) ??
      (a.targetIdea && !ideas.find((i) => i.id === ideaId) ? 'No ideas left' : undefined) ??
      (a.targetProject && !projects.find((p) => p.id === projectId) ? 'No projects left' : undefined) ??
      (a.targetDirective && directiveId && state.stats.pc < directiveDef(directiveId).pc ? 'Not enough political capital' : undefined);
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
          {a.funds > 0 && <span className="chip down">−${a.funds.toLocaleString()}</span>}
        </div>
        {a.targetWard && (
          <select value={wardId} onChange={(e) => setWardId(e.target.value)}>
            {(raceWards.length ? raceWards : state.cityHall ? WARDS.map((w) => w.id) : [state.player.wardId]).map((id) => {
              const o = state.wardOpinion[id]!;
              return (
                <option key={id} value={id}>
                  {WARDS.find((w) => w.id === id)!.name} · {state.cityHall && !state.race ? `approval ${Math.round(state.cityHall.approval[id]!)}%` : `known ${Math.round(o.rec * 100)}%`}
                </option>
              );
            })}
          </select>
        )}
        {a.targetDirective && directives.length > 0 && (
          <>
            <select value={directiveId} onChange={(e) => setDirectiveId(e.target.value)}>
              {directives.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.pc} capital)</option>)}
            </select>
            {directiveId && <div className="small muted">{directiveDef(directiveId).line}</div>}
          </>
        )}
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
            {ideaId && <div className="small">{state.cityHall ? <CityTag v={cityView(state, billDef(ideaId).positions)} /> : <WardViewTag v={wardView(state, ideaId)} />}</div>}
          </>
        )}
        <button
          className="btn primary"
          disabled={!!err}
          title={err}
          onClick={() =>
            update(
              scheduleAction(state, a.id, {
                memberId: a.targetMember ? memberId : undefined,
                billUid: a.targetBill ? billUid : undefined,
                ideaId: a.targetIdea ? ideaId : undefined,
                projectId: a.targetProject ? projectId : undefined,
                wardId: a.targetWard ? wardId : undefined,
                directiveId: a.targetDirective ? directiveId : undefined,
              }),
            )
          }
        >
          {err ?? 'Schedule'}
        </button>
      </div>
    );
  };

  return (
    <div className="actions">
      {GROUPS.map((g) => {
        const items = g.ids.map((id) => ACTIONS.find((a) => a.id === id)!).filter(visible);
        if (!items.length) return null;
        return (
          <section key={g.name}>
            <h3 className="group-title">{g.name}</h3>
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
