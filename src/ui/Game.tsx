import { useEffect, useState } from 'react';
import { actionDef } from '../data/actions';
import { formatDay, ymd } from '../engine/calendar';
import { districtName } from '../engine/campaign';
import { placeOf } from '../engine/core';
import { reelectionChance, takeOffice, TUNING, upcoming } from '../engine/sim';
import type { GameState } from '../engine/types';
import { debtRatio, drivers, finances } from '../world/model';
import { bodyName, cap, isNation, isState, memberTitle, placeDef, placeWord, stateDef, unitName } from '../world/places';
import { AnimatedStat, money } from './bits';
import { LegacyCard } from './Legacy';
import { PendingModal } from './Pending';
import type { Settings, Speed } from './settings';
import { ActionsView } from './views/Actions';
import { CalendarView } from './views/Calendar';
import { CampaignView } from './views/Campaign';
import { CityView } from './views/City';
import { CouncilView } from './views/Council';
import { InboxView } from './views/Inbox';
import { PeopleView } from './views/People';
import { PoliciesView } from './views/Policies';
import { TeamView } from './views/Team';

export type Update = (s: GameState) => void;
type Tab = 'inbox' | 'policies' | 'city' | 'people' | 'council' | 'campaign' | 'actions' | 'calendar' | 'team' | 'legacy';

const TABS: { id: Tab; name: string; key: string }[] = [
  { id: 'inbox', name: 'Inbox', key: '1' },
  { id: 'policies', name: 'Policies', key: '2' },
  { id: 'city', name: 'City', key: '3' },
  { id: 'people', name: 'People', key: '4' },
  { id: 'council', name: 'Council', key: '5' },
  { id: 'campaign', name: 'Campaign', key: '6' },
  { id: 'actions', name: 'Actions', key: '7' },
  { id: 'calendar', name: 'Calendar', key: '8' },
  { id: 'team', name: 'Team', key: '9' },
  { id: 'legacy', name: 'Legacy', key: '0' },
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
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (state.pending || ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      const t = TABS.find((x) => x.key === e.key);
      if (t && (t.id !== 'team' || state.team)) setTab(t.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.pending, state.team]);

  const place = placeOf(state);
  const mayor = state.seat === 'mayor';
  /** Dates in another year show the year. */
  const when = (day: number) => formatDay(day, ymd(day).y !== ymd(state.day).y);
  const next = upcoming(state, 1)[0];
  const unread = state.inbox.filter((m) => !m.read && m.kind !== 'summary' && m.kind !== 'action').length;
  const s = state.stats;
  const pol = state.politics;
  const fin = finances(place, state.city, drivers(state.city.settings));
  const blocked = !!state.pending || !!state.gameOver || !!state.career.elect;
  const st = isState(place);
  const body = bodyName(place);
  const nation = isNation(place);
  const tabs = TABS.filter((t) => t.id !== 'team' || state.team).map((t) => (t.id === 'city' ? { ...t, name: placeWord(place) } : t.id === 'council' ? { ...t, name: cap(body) } : t));
  const shown: Tab = tab === 'team' && !state.team ? 'inbox' : tab;
  const vacant = state.team ? Object.values(state.team.posts).filter((a) => !a).length : 0;
  const won = state.career.elect ? placeDef(state.career.elect) : undefined;
  const agenda = state.proposals.filter((p) => p.status === 'pending').length;

  return (
    <div className={`game ${running ? 'is-running' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-name">{nation ? 'The United States' : st ? `State of ${place.name}` : `${place.name}, ${stateDef(place.state).id}`}</div>
          <div className="brand-role">{state.player.name} · {mayor ? place.title : `${memberTitle(place)}, ${districtName(state, state.player.districtId)}`}</div>
        </div>
        <div className="clock">
          <div className="clock-date" key={state.day}>{formatDay(state.day)}</div>
          <div className={`clock-reason ${!running && state.stopReason && state.stopReason !== 'Paused' ? 'flash' : ''}`} key={state.stopReason}>
            {running ? 'Days passing…' : state.pending ? 'Waiting for your decision' : (state.stopReason ?? 'Ready')}
          </div>
        </div>
        <div className="continue-wrap">
          <button className="btn ghost icon" title="Settings" aria-label="Settings" onClick={() => setShowSettings(!showSettings)}>⚙</button>
          <button className="btn ghost" title="Advance one day (Shift+Space)" disabled={running || blocked} onClick={onStep}>+1 day</button>
          <button className={`btn primary continue ${running ? 'running' : ''}`} disabled={blocked} onClick={onContinue}>
            <span>{running ? 'Pause' : 'Continue'}</span>
            <small>{running ? 'Space to pause' : next ? `next: ${next.title}, ${when(next.day)}` : 'Space'}</small>
          </button>
          {showSettings && <SettingsPanel settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
        </div>
      </header>

      <div className="statbar">
        <AnimatedStat label={mayor ? 'Approval' : `${cap(unitName(place))} approval`} value={s.approval} format={(v) => `${v.toFixed(0)}%`} big tone={s.approval >= 55 ? 'good' : s.approval < 40 ? 'bad' : undefined} quiet={running} />
        <AnimatedStat label={state.race ? 'Win chance' : 'Re-election odds'} value={reelectionChance(state) * 100} format={(v) => `${Math.round(v)}%`} quiet={running} step={2} />
        {mayor ? (
          <>
            <AnimatedStat label={`${cap(body)} anger`} value={pol.anger} format={(v) => v.toFixed(0)} meter tone={pol.anger >= TUNING.angerCensure ? 'bad' : undefined} quiet={running} step={2} />
            {nation ? (
              <AnimatedStat label={`Debt · ${fin.balance >= 0 ? '−' : '+'}$${money(Math.abs(fin.balance)).slice(1)}/yr`} value={-state.city.reserve} format={money} tone={debtRatio(state.city) > state.city.s0.debt + 0.6 ? 'bad' : undefined} quiet step={1e15} />
            ) : (
              <AnimatedStat label={`Reserve · ${fin.balance >= 0 ? '+' : '−'}${money(Math.abs(fin.balance)).slice(1)}/yr`} value={state.city.reserve} format={money} tone={state.city.reserve < 0 ? 'bad' : undefined} quiet step={1e12} />
            )}
          </>
        ) : (
          <AnimatedStat label={nation ? 'Known nationally' : st ? 'Known statewide' : 'Known citywide'} value={s.recognition} format={(v) => `${v.toFixed(0)}%`} quiet={running} step={1} />
        )}
        <AnimatedStat label="Political capital" value={s.pc} format={(v) => v.toFixed(0)} meter quiet={running} step={2} />
        <AnimatedStat label="Energy" value={s.energy} format={(v) => v.toFixed(0)} meter quiet={running} step={3} />
        <AnimatedStat label="War chest" value={s.funds} format={(v) => `$${Math.round(v).toLocaleString()}`} quiet={running} step={200} popFormat={(d) => `${d > 0 ? '+' : '−'}$${Math.round(Math.abs(d)).toLocaleString()}`} />
        <AnimatedStat label="Integrity" value={s.integrity} format={(v) => v.toFixed(0)} meter quiet={running} step={1} />
      </div>

      <nav className="sidenav">
        {tabs.map((t) => (
          <button key={t.id} className={shown === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span>{t.name}</span>
            {t.id === 'inbox' && unread > 0 && <span className="badge">{unread}</span>}
            {t.id === 'council' && agenda > 0 && <span className="badge">{agenda}</span>}
            {t.id === 'policies' && pol.requests.length > 0 && <span className="badge ask">{pol.requests.length}</span>}
            {t.id === 'campaign' && state.race && <span className="badge live">LIVE</span>}
            {t.id === 'team' && vacant > 0 && <span className="badge ask">{vacant}</span>}
            <kbd>{t.key}</kbd>
          </button>
        ))}
        <div className="sidenav-foot">
          <button className="link" onClick={() => confirm('Abandon this career and start over?') && onQuit()}>New career</button>
        </div>
      </nav>

      <main className="main">
        {shown === 'inbox' && <InboxView state={state} update={update} />}
        {shown === 'policies' && <PoliciesView state={state} update={update} />}
        {shown === 'city' && <CityView state={state} />}
        {shown === 'people' && <PeopleView state={state} />}
        {shown === 'council' && <CouncilView state={state} update={update} />}
        {shown === 'campaign' && <CampaignView state={state} />}
        {shown === 'actions' && <ActionsView state={state} update={update} />}
        {shown === 'calendar' && <CalendarView state={state} />}
        {shown === 'team' && state.team && <TeamView state={state} update={update} />}
        {shown === 'legacy' && (
          <section className="panel legacy-panel">
            <div className="eyebrow">If you left office today</div>
            <h2>How you will be remembered</h2>
            <p className="muted">Judged on what changed while you held the job, not only on whether you kept it.</p>
            <LegacyCard state={state} />
          </section>
        )}
      </main>

      <aside className="rail">
        <section>
          <h3>Coming up</h3>
          {upcoming(state, 6).map((u, i) => (
            <div key={i} className={`upc upc-${u.kind}`}>
              <span className="upc-date">{when(u.day)}</span>
              <span>{u.title}</span>
            </div>
          ))}
        </section>
        <section>
          <h3>Your schedule</h3>
          {!state.action && <p className="muted small">Nothing scheduled. Plan something in Actions.</p>}
          {[state.action, ...state.queue].filter(Boolean).map((a, i) => {
            const total = a!.end - a!.start + 1;
            const done = Math.max(0, Math.min(total, state.day - a!.start + 1));
            return (
              <div key={i} className="sched">
                <div className="sched-top">
                  <strong>{actionDef(a!.defId).name}</strong>
                  <span className="muted small">{formatDay(a!.start, false)}{total > 1 ? ` – ${formatDay(a!.end, false)}` : ''}</span>
                </div>
                <div className="meter"><i style={{ width: `${(done / total) * 100}%` }} /></div>
              </div>
            );
          })}
        </section>
        <section>
          <h3>{cap(place.name)}</h3>
          <div className="mini"><span>Home prices</span><b>{state.city.price.toFixed(0)}</b></div>
          <div className="mini"><span>Economy</span><b>{state.city.ind.economy.toFixed(0)}</b></div>
          <div className="mini"><span>Safety</span><b>{state.city.ind.safety.toFixed(0)}</b></div>
          <div className="mini"><span>Budget</span><b className={fin.balance >= 0 ? 'good-text' : 'bad-text'}>{fin.balance >= 0 ? '+' : ''}{money(fin.balance)}/yr</b></div>
        </section>
      </aside>

      {state.pending && <PendingModal state={state} update={update} />}
      {won && !state.pending && (
        <div className="modal-back">
          <div className="modal pop-in chapter" role="dialog" aria-modal="true">
            <div className="eyebrow">Chapter complete</div>
            <h2 className="headline">{won.title}-elect of {won.name}</h2>
            <p className="lead">From {mayor ? `${place.title.toLowerCase()} of ${place.name}` : `a seat for ${districtName(state, state.player.districtId)}`} to {won.title.toLowerCase()} of {won.name}.</p>
            <p className="muted">{won.id === place.id ? 'On 1 January the dials are yours: propose, decree, sign or veto.' : `On 1 January you leave ${place.name} behind. ${isNation(won) ? 'The whole country' : 'A whole state'}, new dials, and a ${bodyName(won)} of ${(won.caucuses ?? won.districts).reduce((a, d) => a + (d.seats ?? 1), 0)} seats.`}</p>
            <div className="row-gap">
              <button autoFocus className="btn primary big" onClick={() => update(takeOffice(state))}>Take the oath →</button>
            </div>
          </div>
        </div>
      )}
      {state.gameOver && !state.pending && (
        <div className="modal-back">
          <div className="modal pop-in" role="dialog" aria-modal="true">
            <div className="eyebrow">Career over · {formatDay(state.day)}</div>
            <h2 className="headline">{state.gameOver}</h2>
            <p className="muted">{state.proposals.filter((p) => p.status === 'passed').length} policy changes took effect on your watch; {pol.decrees} by decree.</p>
            <LegacyCard state={state} compact />
            <button autoFocus className="btn primary" onClick={onQuit}>Start a new career</button>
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
          {SPEEDS.map((sp) => <button key={sp.id} className={settings.speed === sp.id ? 'on' : ''} onClick={() => setSettings({ speed: sp.id })}>{sp.name}</button>)}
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
