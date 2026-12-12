import { useState } from 'react';
import { actionDef } from '../data/actions';
import { formatDay } from '../engine/calendar';
import { continueSim, playerWard, reelectionChance, stepDay, upcoming } from '../engine/sim';
import type { GameState } from '../engine/types';
import { ActionsView } from './views/Actions';
import { CalendarView } from './views/Calendar';
import { CityView } from './views/City';
import { CouncilView } from './views/Council';
import { InboxView } from './views/Inbox';
import { WardView } from './views/Ward';
import { PendingModal } from './Pending';

export type Update = (s: GameState) => void;
type Tab = 'inbox' | 'calendar' | 'council' | 'ward' | 'city' | 'actions';

const TABS: { id: Tab; name: string; key: string }[] = [
  { id: 'inbox', name: 'Inbox', key: '1' },
  { id: 'calendar', name: 'Calendar', key: '2' },
  { id: 'council', name: 'Council', key: '3' },
  { id: 'ward', name: 'My ward', key: '4' },
  { id: 'city', name: 'City', key: '5' },
  { id: 'actions', name: 'Actions', key: '6' },
];

export function Game({ state, update, onQuit }: { state: GameState; update: Update; onQuit: () => void }) {
  const [tab, setTab] = useState<Tab>('inbox');
  const ward = playerWard(state);
  const next = upcoming(state, 1)[0];
  const unread = state.inbox.filter((m) => !m.read).length;
  const s = state.stats;
  const chance = reelectionChance(state);

  return (
    <div className="game" onKeyDown={(e) => {
      const t = TABS.find((x) => x.key === e.key);
      if (t && (e.target as HTMLElement).tagName !== 'INPUT') setTab(t.id);
    }} tabIndex={-1}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-name">Political Science</div>
          <div className="brand-role">
            {state.player.name} · Council Member, {ward.name}
          </div>
        </div>
        <div className="clock">
          <div className="clock-date">{formatDay(state.day)}</div>
          <div className="clock-reason">{state.pending ? 'Waiting for your decision' : (state.stopReason ?? 'Ready')}</div>
        </div>
        <div className="continue-wrap">
          <button className="btn ghost" title="Advance one day (Shift+Space)" disabled={!!state.pending || !!state.gameOver} onClick={() => update(stepDay(state))}>
            +1 day
          </button>
          <button className="btn primary continue" disabled={!!state.pending || !!state.gameOver} onClick={() => update(continueSim(state))}>
            <span>Continue</span>
            <small>{next ? `next: ${next.title}, ${formatDay(next.day, false)}` : 'Space'}</small>
          </button>
        </div>
      </header>

      <div className="statbar">
        <Stat label="Ward approval" value={`${s.approval.toFixed(0)}%`} big tone={s.approval >= 55 ? 'good' : s.approval < 45 ? 'bad' : undefined} />
        <Stat label="Re-election odds" value={`${Math.round(chance * 100)}%`} />
        <Stat label="Citywide recognition" value={`${s.recognition.toFixed(0)}%`} />
        <Stat label="Political capital" value={s.pc.toFixed(0)} meter={s.pc} />
        <Stat label="Energy" value={s.energy.toFixed(0)} meter={s.energy} />
        <Stat label="War chest" value={`$${Math.round(s.funds).toLocaleString()}`} />
        <Stat label="Integrity" value={s.integrity.toFixed(0)} meter={s.integrity} />
      </div>

      <nav className="sidenav">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span>{t.name}</span>
            {t.id === 'inbox' && unread > 0 && <span className="badge">{unread}</span>}
            <kbd>{t.key}</kbd>
          </button>
        ))}
        <div className="sidenav-foot">
          <button className="link" onClick={() => confirm('Abandon this career and start over?') && onQuit()}>
            New career
          </button>
        </div>
      </nav>

      <main className="main">
        {tab === 'inbox' && <InboxView state={state} update={update} />}
        {tab === 'calendar' && <CalendarView state={state} />}
        {tab === 'council' && <CouncilView state={state} update={update} goActions={() => setTab('actions')} />}
        {tab === 'ward' && <WardView state={state} />}
        {tab === 'city' && <CityView state={state} />}
        {tab === 'actions' && <ActionsView state={state} update={update} />}
      </main>

      <aside className="rail">
        <section>
          <h3>Coming up</h3>
          {upcoming(state, 6).map((u, i) => (
            <div key={i} className={`upc upc-${u.kind}`}>
              <span className="upc-date">{formatDay(u.day, false)}</span>
              <span>{u.title}</span>
            </div>
          ))}
        </section>
        <section>
          <h3>Your schedule</h3>
          {!state.action && <p className="muted">Nothing scheduled. Plan something in Actions.</p>}
          {[state.action, ...state.queue].filter(Boolean).map((a, i) => {
            const def = actionDef(a!.defId);
            const total = a!.end - a!.start + 1;
            const done = Math.max(0, Math.min(total, state.day - a!.start + 1));
            return (
              <div key={i} className="sched">
                <div className="sched-top">
                  <strong>{def.name}</strong>
                  <span className="muted">{formatDay(a!.start, false)}{total > 1 ? ` – ${formatDay(a!.end, false)}` : ''}</span>
                </div>
                <div className="meter"><i style={{ width: `${(done / total) * 100}%` }} /></div>
              </div>
            );
          })}
        </section>
      </aside>

      {state.pending && <PendingModal state={state} update={update} />}
      {state.gameOver && (
        <div className="modal-back">
          <div className="modal">
            <div className="eyebrow">Career over</div>
            <h2>{state.gameOver}</h2>
            <p className="muted">You served until {formatDay(state.day)}. Later versions will let you run again or try another path.</p>
            <button className="btn primary" onClick={onQuit}>Start a new career</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, big, meter, tone }: { label: string; value: string; big?: boolean; meter?: number; tone?: 'good' | 'bad' }) {
  return (
    <div className={`stat ${big ? 'stat-big' : ''} ${tone ?? ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {meter !== undefined && <div className="meter thin"><i style={{ width: `${meter}%` }} /></div>}
    </div>
  );
}
