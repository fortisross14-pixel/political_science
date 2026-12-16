import { useState } from 'react';
import { ArrowUpRight, CalendarRange, Check, ChevronDown, Sparkles, Star, X } from 'lucide-react';
import { actionDef } from '../data/actions';
import { formatDay, formatSlot, slotDay } from '../engine/calendar';
import { fundsLabel, placeOf } from '../engine/core';
import { planWeek, plansFor, recommendPlan, WEEK_PLANS, type WeekPlan } from '../engine/delegate';
import { prioritiesOf } from '../engine/insight';
import { booked } from '../engine/schedule';
import { costOf } from '../engine/sim';
import { opportunity, progress, takeOpportunity, tracks } from '../engine/spotlight';
import type { GameState } from '../engine/types';
import { areaScore } from '../world/areas';
import { areasOf } from '../world/levers';
import { driversOf, viewOf } from '../world/model';
import type { Update } from './Game';
import { areaIcon } from './kit';
import type { Destination } from './Navigator';

export interface DeskProps {
  state: GameState;
  update: Update;
  disabled: boolean;
  jump: (d: Destination) => void;
}

export function Overview({ state, update, disabled, jump }: DeskProps) {
  const [plan, setPlan] = useState<WeekPlan>();
  const [receipt, setReceipt] = useState('');
  const p = progress(state);
  const event = opportunity(state);
  const week = booked(state).filter(a => slotDay(a.slot) <= state.day + 7);
  const rec = recommendPlan(state);
  const suggested = state.stats.energy < 35 || p.wait || event ? rec.plan : 'mix';
  const preview = plan && planWeek(state, plan);
  const added = preview ? booked(preview.state).filter(a => !state.schedule.some(b => b.slot === a.slot)) : [];
  const energy = added.reduce((n,a) => n + costOf(a).energy, 0);
  const money = preview ? state.stats.funds - preview.state.stats.funds : 0;
  const capital = preview ? state.stats.pc - preview.state.stats.pc : 0;
  const available = WEEK_PLANS.filter(x => plansFor(state).includes(x.id) && (!state.candidate || x.id !== 'district'));
  const earnedLabels = p.earned.map(x => tracks[x][0]).join(', ');
  return <>
    {event && <section className="invitation" aria-live="polite">
      <div className="desk-label"><Star size={16} fill="currentColor" /> Spotlight · invitation unlocked</div>
      <h2>{event.title}</h2><p>{event.line}</p>
      <div className="invite-options">{event.options.map(o =>
        <button key={o.id} disabled={disabled || state.stats.energy < o.cost} onClick={() => update(takeOpportunity(state, o.id))}>
          <b>{o.name}</b><span>{o.effect}</span><small>{state.stats.energy < o.cost ? 'Need ' : ''}{o.cost} energy</small>
        </button>)}</div>
    </section>}
    <div className="desk-row">
      <button className="week-launch" aria-expanded={!!plan} onClick={() => { setPlan(plan ? undefined : suggested); setReceipt(''); }}>
        <span className="desk-label"><CalendarRange size={16} /> Next 7 days <ChevronDown size={15} /></span>
        <b>{week.length ? week.length + ' scheduled' : state.stats.energy < 35 ? 'Plan a break' : 'Plan your week'}</b>
        <span className="week-strip">{Array.from({length:7}, (_,i) => {
          const d = state.day + i + 1;
          const active = week.some(a => slotDay(a.slot) <= d && slotDay(a.slot + a.slots - 1) >= d);
          return <span className={active ? 'busy' : ''} key={d} title={formatDay(d)}>{formatDay(d)[0]}</span>;
        })}</span>
      </button>
      <details className="momentum">
        <summary>
          <span className="desk-label"><Sparkles size={16} /> Spotlight <ChevronDown size={15} /></span>
          <b>{p.wait ? 'Back ' + formatDay(state.day + p.wait, false) : event ? 'Your call' : p.earned.length + ' / ' + p.goal + ' marks'}</b>
          <span className="marks">{Array.from({length:p.goal},(_,i) => <i key={i} className={p.wait || i < p.earned.length ? 'won' : ''} />)}</span>
        </summary>
        <div className="track-list">
          {earnedLabels && <p>Marks earned · {earnedLabels}</p>}
          <p>Finish {p.goal} different kinds of work to earn an invitation. Each counts once. After you choose, marks reset and pause for 30 days.</p>
          {Object.entries(tracks).map(([key, [label, text]]) =>
            <div key={key}><b>{p.earned.some(x => x === key) && <Check size={14} />}{label}</b> · {text}</div>)}
          <p>{p.completed ? 'Unity summit unlocked for officeholders' : 'Complete one invitation to unlock the unity summit.'}</p>
        </div>
      </details>
      <button className="race-link" onClick={() => jump(['', 'campaign', 'polls'])}>
        <span className="desk-label"><Star size={16} /> {state.race ? 'On the ballot' : 'Next election'} <ArrowUpRight size={15} /></span>
        <b>{formatDay(state.race?.electionDay ?? state.term.electionDay).slice(4)}</b>
        <span>{state.race ? (state.race.volunteers ?? 0) + ' volunteers' : 'View your standing'}</span>
      </button>
    </div>
    {p.wait > 0 && <div className="desk-notice"><Star size={15} />{p.result}{p.completed === 1 && ' · Unity summit unlocked for officeholders'}</div>}
    {receipt && <div role="status" className="desk-notice">{receipt}<button className="link" onClick={() => jump(['', 'calendar','booked'])}>Review bookings</button>
      <button className="link" aria-label="Dismiss booking status" onClick={() => setReceipt('')}><X size={16} /></button></div>}
    {preview && <section className="panel week-review">
      <div className="week-top"><h2>Choose a focus</h2><button className="link" aria-label="Close week planner" onClick={() => setPlan(undefined)}><X size={18} /></button></div>
      <div className="week-choices">{available.map(x => <button key={x.id} className={plan === x.id ? 'btn primary small' : 'btn small ghost'} onClick={() => setPlan(x.id)}>{x.name}</button>)}</div>
      <p>{WEEK_PLANS.find(x => x.id === plan)?.line}</p>
      {added.map(a => <div className="week-line" key={a.slot}><b>{actionDef(a.defId).name}</b><span>{formatSlot(a.slot)}</span></div>)}
      {preview.skipped.length > 0 && <p className="muted small">Skipped · {preview.skipped.join(' · ')}</p>}
      {added.length ? <div className="week-top"><span>{energy < 0 ? 'Recover at least ' : ''}{Math.abs(energy)} energy · {capital} capital · {fundsLabel(state,money)}</span>
        <button className="btn primary" disabled={disabled} onClick={() => {
          update(preview.state);
          setReceipt('Booked ' + preview.booked.join(' · ') + '. Press Continue to play.');
          setPlan(undefined);
        }}>Book {added.length} {added.length === 1 ? 'activity' : 'activities'}</button>
      </div> : <p>No new bookings fit. Try another focus or free up your calendar.</p>}
    </section>}
  </>;
}

export function Pulse({ state, jump }: Pick<DeskProps,'state'|'jump'>) {
  const areas = areasOf(placeOf(state));
  const view = viewOf(state.city, driversOf(state.city));
  return <section className="pulse">
    <h2>What voters care about</h2>
    <div className="pulse-grid">{prioritiesOf(state).slice(0,3).map(({area}) => {
      const info = areas.find(a => a.id === area)!;
      const score = Math.round(areaScore(area, view));
      const Icon = areaIcon(area);
      return <button key={area} onClick={() => jump(['','hall',undefined,'city',area])}>
        <Icon size={18} /><b>{info.name}</b><span>{score}/100</span>
        <span className="pulse-track"><i style={{width: score + '%', background: score < 42 ? 'var(--bad)' : score >= 62 ? 'var(--good)' : 'var(--pen)'}} /></span>
      </button>;
    })}</div>
  </section>;
}
