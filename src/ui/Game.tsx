import { useEffect, useState } from 'react';
import { actionDef } from '../data/actions';
import { formatDay } from '../engine/calendar';
import { budgetOpen, playerWard, reelectionChance, upcoming } from '../engine/sim';
import type { GameState } from '../engine/types';
import { ActionsView } from './views/Actions';
import { CampaignView } from './views/Campaign';
import { TeamView } from './views/Team';
import { finances, takeOffice } from '../engine/mayor';
import { CalendarView } from './views/Calendar';
import { CityView } from './views/City';
import { CouncilView } from './views/Council';
import { InboxView } from './views/Inbox';
import { WardView } from './views/Ward';
import { PendingModal } from './Pending';
import { AnimatedStat } from './bits';
import type { Settings, Speed } from './settings';

export type Update = (s: GameState) => void;
type Tab = 'inbox' | 'calendar' | 'council' | 'ward' | 'city' | 'team' | 'campaign' | 'actions';

const COUNCIL_TABS: { id: Tab; name: string; key: string }[] = [
  { id: 'inbox', name: 'Inbox', key: '1' },
  { id: 'calendar', name: 'Calendar', key: '2' },
  { id: 'council', name: 'Council', key: '3' },
  { id: 'ward', name: 'My ward', key: '4' },
  { id: 'city', name: 'City', key: '5' },
  { id: 'campaign', name: 'Campaign', key: '6' },
  { id: 'actions', name: 'Actions', key: '7' },
];
const MAYOR_TABS: { id: Tab; name: string; key: string }[] = [
  { id: 'inbox', name: 'Inbox', key: '1' },
  { id: 'calendar', name: 'Calendar', key: '2' },
  { id: 'city', name: 'City Hall', key: '3' },
  { id: 'team', name: 'Team', key: '4' },
  { id: 'council', name: 'Council', key: '5' },
  { id: 'campaign', name: 'Wards & campaign', key: '6' },
  { id: 'actions', name: 'Actions', key: '7' },
];

interface Props {
  state: GameState;
  update: Update;
  running: boolean;
  onContinue: () => void;
  onStep: () => void;
  settings: Settings;
  setSettings: (p: Partial<Settings>) => void;
  onQuit: () => void;
}

export function Game({ state, update, running, onContinue, onStep, settings, setSettings, onQuit }: Props) {
  const [tab, setTab] = useState<Tab>('inbox');
  const TABS = state.cityHall ? MAYOR_TABS : COUNCIL_TABS;
  const [showSettings, setShowSettings] = useState(false);

  // Number keys switch views (not while a decision is open).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (state.pending || ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      const t = TABS.find((x) => x.key === e.key);
      if (t) setTab(t.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.pending, TABS]);
  const ward = playerWard(state);
  const next = upcoming(state, 1)[0];
  // Weekly summaries and polls don't count as unread mail.
  const unread = state.inbox.filter((m) => !m.read && m.kind !== 'summary' && m.kind !== 'action').length;
  const s = state.stats;
  const chance = reelectionChance(state);

  return (
    <div className={`game ${running ? 'is-running' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-name">Political Science</div>
          <div className="brand-role">
            {state.player.name} · {state.cityHall ? 'Mayor of Watertown' : `Council Member, ${ward.name}`}
          </div>
        </div>
        <div className="clock">
          <div className="clock-date" key={state.day}>{formatDay(state.day)}</div>
          <div className={`clock-reason ${!running && state.stopReason && state.stopReason !== 'Paused' ? 'flash' : ''}`} key={state.stopReason}>
            {running ? 'Days passing…' : state.pending ? 'Waiting for your decision' : (state.stopReason ?? 'Ready')}
          </div>
        </div>
        <div className="continue-wrap">
          <button className="btn ghost icon" title="Settings" onClick={() => setShowSettings(!showSettings)}>⚙</button>
          <button className="btn ghost" title="Advance one day (Shift+Space)" disabled={running || !!state.pending || !!state.gameOver} onClick={onStep}>
            +1 day
          </button>
          <button className={`btn primary continue ${running ? 'running' : ''}`} disabled={!!state.pending || !!state.gameOver} onClick={onContinue}>
            <span>{running ? 'Pause' : 'Continue'}</span>
            <small>{running ? 'Space to pause' : next ? `next: ${next.title}, ${formatDay(next.day, false)}` : 'Space'}</small>
          </button>
          {showSettings && <SettingsPanel settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
        </div>
      </header>

      <div className="statbar">
        <AnimatedStat label={state.cityHall ? 'City approval' : 'Ward approval'} value={s.approval} format={(v) => `${v.toFixed(0)}%`} big tone={s.approval >= 55 ? 'good' : s.approval < 45 ? 'bad' : undefined} quiet={running} />
        <AnimatedStat label={state.race ? (state.race.office === 'mayor' ? 'Mayor: win chance' : 'Win chance') : 'Re-election odds'} value={chance * 100} format={(v) => `${Math.round(v)}%`} quiet={running} />
        <AnimatedStat label="Citywide recognition" value={s.recognition} format={(v) => `${v.toFixed(0)}%`} quiet={running} />
        <AnimatedStat label="Political capital" value={s.pc} format={(v) => v.toFixed(0)} meter quiet={running} />
        <AnimatedStat label="Energy" value={s.energy} format={(v) => v.toFixed(0)} meter quiet={running} />
        <AnimatedStat label="War chest" value={s.funds} format={(v) => `$${Math.round(v).toLocaleString()}`} quiet={running} money />
        <AnimatedStat label="Integrity" value={s.integrity} format={(v) => v.toFixed(0)} meter quiet={running} />
      </div>

      <nav className="sidenav">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span>{t.name}</span>
            {t.id === 'inbox' && unread > 0 && <span className="badge">{unread}</span>}
            {t.id === 'campaign' && state.race && <span className="badge live">LIVE</span>}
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
        {tab === 'campaign' && <CampaignView state={state} />}
        {tab === 'team' && state.cityHall && <TeamView state={state} update={update} />}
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
        {state.cityHall && (
          <section className="budget-box">
            <h3>City finances</h3>
            <div className="budget-big">{(state.city.reserve / 1000).toFixed(2)}M reserve</div>
            <div className={`small ${finances(state).balance >= 0 ? 'good-text' : 'bad-text'}`}>
              {finances(state).balance >= 0 ? 'Surplus' : 'Deficit'} {(Math.abs(finances(state).balance) / 1000).toFixed(2)}M a year
            </div>
            {state.cityHall.proposal && <div className="muted small">Your budget is before the council.</div>}
          </section>
        )}
        {budgetOpen(state) && state.budget && (
          <section className="budget-box">
            <h3>Budget season · FY{state.budget.year + 1}</h3>
            <div className="budget-big">{state.budget.change >= 0 ? '+' : ''}{state.budget.change}% spending</div>
            <div className="muted small">
              {state.budget.projects.length
                ? `In it for your ward: ${state.budget.projects.length} project${state.budget.projects.length > 1 ? 's' : ''}`
                : 'Nothing for your ward yet. Fight for a project in Actions.'}
            </div>
          </section>
        )}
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
      {state.career.chapterDone && !state.pending && (
        <div className="modal-back">
          <div className="modal pop-in chapter">
            <div className="eyebrow">Chapter complete</div>
            <h2 className="headline">Mayor-elect of Watertown</h2>
            <p className="lead">From a council seat in {ward.name} to City Hall.</p>
            <div className="kv">
              <div><span>Years on the council</span><b>{(state.day / 365).toFixed(1)}</b></div>
              <div><span>Laws passed while you served</span><b>{state.laws.length}</b></div>
              <div><span>Known citywide</span><b>{state.stats.recognition.toFixed(0)}%</b></div>
              <div><span>Integrity</span><b>{state.stats.integrity.toFixed(0)}</b></div>
            </div>
            <p className="muted">Next: running the city. Five departments, a $30 million budget, and the council across the table.</p>
            <div className="row-gap">
              <button autoFocus className="btn primary big" onClick={() => update(takeOffice(state))}>Take the oath as mayor →</button>
              <button className="btn ghost" onClick={() => confirm('Start a new career? This one will be lost.') && onQuit()}>Start a new career</button>
            </div>
          </div>
        </div>
      )}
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

const SPEEDS: { id: Speed; name: string }[] = [
  { id: 'slow', name: 'Slow' },
  { id: 'normal', name: 'Normal' },
  { id: 'fast', name: 'Fast' },
  { id: 'instant', name: 'Instant' },
];

function SettingsPanel({ settings, setSettings, onClose }: { settings: Settings; setSettings: (p: Partial<Settings>) => void; onClose: () => void }) {
  return (
    <div className="settings pop-in" role="dialog" aria-label="Settings">
      <div className="settings-row">
        <span>Clock speed</span>
        <div className="seg">
          {SPEEDS.map((sp) => (
            <button key={sp.id} className={settings.speed === sp.id ? 'on' : ''} onClick={() => setSettings({ speed: sp.id })}>{sp.name}</button>
          ))}
        </div>
      </div>
      <label className="settings-row">
        <span>Sound {Math.round(settings.volume * 100)}%</span>
        <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => setSettings({ volume: Number(e.target.value) })} />
      </label>
      <label className="settings-row check">
        <input type="checkbox" checked={settings.reduceMotion} onChange={(e) => setSettings({ reduceMotion: e.target.checked })} />
        <span>Reduce motion</span>
      </label>
      <button className="btn small" onClick={onClose}>Done</button>
    </div>
  );
}
