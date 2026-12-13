import { useEffect, useState } from 'react';
import { actionDef } from '../data/actions';
import { formatDay, PARTS, slotDay, ymd } from '../engine/calendar';
import { districtName } from '../engine/campaign';
import { fundsLabel, placeOf } from '../engine/core';
import { reelectionChance, takeOffice, TUNING, upcoming } from '../engine/sim';
import { actionEndDay, booked } from '../engine/schedule';
import type { GameState } from '../engine/types';
import { debtRatio, driversOf, finances } from '../world/model';
import { bodyName, cap, hallName, isNation, isState, memberTitle, placeDef, stateDef, unitName } from '../world/places';
import { AnimatedStat, money } from './bits';
import type { SaveInfo } from './App';
import { modalOpen } from './dialogs';
import { downloadCareer } from './files';
import { macrosFor } from '../world/macro';
import { tierOf } from '../world/places';
import { LegacyCard } from './Legacy';
import { TermTable } from './views/Numbers';
import { PendingModal } from './Pending';
import type { Settings, Speed } from './settings';
import { CalendarView } from './views/Calendar';
import { CampaignView } from './views/Campaign';
import { CityHallView, type HallOpen, type HallTab } from './views/CityHall';
import { InboxView } from './views/Inbox';
import { PeopleView } from './views/People';
import { YouView } from './views/You';
import { TeamView } from './views/Team';

export type Update = (s: GameState) => void;
type Tab = 'inbox' | 'calendar' | 'hall' | 'people' | 'you' | 'team' | 'campaign' | 'legacy';

const TABS: { id: Tab; name: string; key: string }[] = [
  { id: 'inbox', name: 'Inbox', key: '1' },
  { id: 'calendar', name: 'Calendar', key: '2' },
  { id: 'hall', name: 'City Hall', key: '3' },
  { id: 'people', name: 'People', key: '4' },
  { id: 'you', name: 'You', key: '5' },
  { id: 'team', name: 'My team', key: '6' },
  { id: 'campaign', name: 'Campaign', key: '7' },
  { id: 'legacy', name: 'Legacy', key: '8' },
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
  saveInfo?: SaveInfo;
  toast?: string;
}

export function Game({ state, update, running, onContinue, onStep, settings, setSettings, onQuit, saveInfo, toast }: Props) {
  const [tab, setTab] = useState<Tab>('inbox');
  const [showSettings, setShowSettings] = useState(false);
  const [hallTab, setHallTab] = useState<HallTab>('city');
  const [hallOpen, setHallOpen] = useState<HallOpen | undefined>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (state.pending || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      const t = TABS.find((x) => x.key === e.key);
      if (t) setTab(t.id);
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
  const fin = finances(place, state.city, driversOf(state.city));
  const blocked = !!state.pending || !!state.gameOver || !!state.career.elect;
  const st = isState(place);
  const body = bodyName(place);
  const nation = isNation(place);
  const tabs = TABS.map((t) => (t.id === 'hall' ? { ...t, name: cap(hallName(place)).replace(/^The /, '') } : t));
  const deals = (state.offers ?? []).filter((o) => o.accepted).length;
  const shown: Tab = tab;
  const vacant = (state.team ? Object.values(state.team.posts).filter((a) => !a).length : 0) + (state.staff?.openings.filter((o) => o.candidates.length).length ?? 0);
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
        <AnimatedStat label="War chest" value={s.funds} format={(v) => fundsLabel(state, v)} quiet={running} step={200} popFormat={(d) => `${d > 0 ? '+' : '−'}${fundsLabel(state, Math.abs(d))}`} />
        <AnimatedStat label="Integrity" value={s.integrity} format={(v) => v.toFixed(0)} meter quiet={running} step={1} />
      </div>

      <nav className="sidenav">
        {tabs.map((t) => (
          <button key={t.id} className={shown === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <span>{t.name}</span>
            {t.id === 'inbox' && unread > 0 && <span className="badge">{unread}</span>}
            {t.id === 'hall' && agenda > 0 && <span className="badge" title="Votes coming up">{agenda}</span>}
            {t.id === 'hall' && pol.requests.length + deals > 0 && <span className="badge ask" title="Requests and deals waiting on you">{pol.requests.length + deals}</span>}
            {t.id === 'you' && state.training && <span className="badge ask" title="A course in progress">●</span>}
            {t.id === 'campaign' && state.race && <span className="badge live">LIVE</span>}
            {t.id === 'team' && vacant > 0 && <span className="badge ask">{vacant}</span>}
            <kbd>{t.key}</kbd>
          </button>
        ))}
        <div className="sidenav-foot">
          <SaveMark info={saveInfo} running={running} onExport={() => downloadCareer(state)} />
          <button className="link" title="Your career is saved. Come back to it from the home screen." onClick={onQuit}>Home</button>
        </div>
      </nav>

      <main className="main">
        {shown === 'inbox' && <InboxView state={state} update={update} />}
        {shown === 'hall' && <CityHallView state={state} update={update} tab={hallTab} setTab={setHallTab} open={hallOpen} setOpen={setHallOpen} />}
        {shown === 'you' && <YouView state={state} update={update} />}
        {shown === 'people' && <PeopleView state={state} />}
        {shown === 'campaign' && <CampaignView state={state} />}
        {shown === 'calendar' && <CalendarView state={state} update={update} />}
        {shown === 'team' && <TeamView state={state} update={update} />}
        {shown === 'legacy' && (
          <section className="panel legacy-panel">
            <div className="eyebrow">If you left office today</div>
            <h2>How you will be remembered</h2>
            <p className="muted">Judged on what changed while you held the job, not only on whether you kept it.</p>
            <LegacyCard state={state} />
            {state.seat === 'mayor' && <TermTable state={state} />}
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
          {!booked(state).length && <p className="muted small">Nothing booked. Add something in Calendar.</p>}
          {booked(state).slice(0, 6).map((a) => (
            <div key={a.slot} className="sched">
              <div className="sched-top">
                <strong>{actionDef(a.defId).name}</strong>
                <span className="muted small">{formatDay(slotDay(a.slot), false)}{a.slots < 3 ? `, ${PARTS[a.slot % 3]!.toLowerCase()}` : a.slots > 3 ? ` – ${formatDay(actionEndDay(a), false)}` : ''}</span>
              </div>
            </div>
          ))}
        </section>
        <section>
          <h3>{cap(place.name)}</h3>
          <RailNumbers state={state} balance={fin.balance} />
        </section>
      </aside>

      {toast && <div className="toast pop-in" role="status">{toast}</div>}
      {state.pending && <PendingModal state={state} update={update} />}
      {won && !state.pending && (
        <div className="modal-back">
          <div className="modal pop-in chapter" role="dialog" aria-modal="true">
            <div className="eyebrow">Chapter complete</div>
            <h2 className="headline">{won.title}-elect of {won.name}</h2>
            <p className="lead">From {mayor ? `${place.title.toLowerCase()} of ${place.name}` : `a seat for ${districtName(state, state.player.districtId)}`} to {won.title.toLowerCase()} of {won.name}.</p>
            <p className="muted">{won.id === place.id ? 'On 1 January the dials are yours: propose, decree, sign or veto.' : `On 1 January you leave ${place.name} behind. ${isNation(won) ? 'The whole country' : 'A whole state'}, new dials, and a ${bodyName(won)} of ${(won.caucuses ?? won.districts).reduce((a, d) => a + (d.seats ?? 1), 0)} seats.`}</p>
            <div className="row-gap">
              <button autoFocus className="btn primary big" onClick={() => update(takeOffice(state))}>Take the oath</button>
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
            <button autoFocus className="btn primary" onClick={onQuit}>Back to the home screen</button>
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

/** The numbers that matter for this office: a town's prices and streets, a state's jobs and poverty, the country's growth and prices. */
function RailNumbers({ state, balance }: { state: GameState; balance: number }) {
  const tier = tierOf(placeOf(state));
  const budget = <div className="mini"><span>Budget</span><b className={balance >= 0 ? 'good-text' : 'bad-text'}>{balance >= 0 ? '+' : ''}{money(balance)}/yr</b></div>;
  if (tier === 'local' || !state.city.macro) {
    return (
      <>
        <div className="mini"><span>Home prices</span><b>{state.city.price.toFixed(0)}</b></div>
        <div className="mini"><span>Economy</span><b>{state.city.ind.economy.toFixed(0)}</b></div>
        <div className="mini"><span>Safety</span><b>{state.city.ind.safety.toFixed(0)}</b></div>
        {budget}
      </>
    );
  }
  const ids = tier === 'nation' ? ['gdp', 'jobless', 'inflation'] : ['jobs', 'jobless', 'poverty'];
  const base = state.career.base?.macro ?? state.city.macro0 ?? state.city.macro;
  return (
    <>
      {macrosFor(tier).filter((d) => ids.includes(d.id)).map((d) => {
        const now = state.city.macro![d.id] ?? 0;
        const was = base[d.id] ?? now;
        const better = (d.better === 'up' ? 1 : -1) * (now - was);
        return (
          <div key={d.id} className="mini" title={`${d.line} When you took office: ${d.fmt(was)}.`}>
            <span>{d.name}</span>
            <b className={better > 0.15 ? 'good-text' : better < -0.15 ? 'bad-text' : ''}>{d.fmt(now)}</b>
          </div>
        );
      })}
      {budget}
    </>
  );
}

/** Whether the career is safely saved. A failed save says so, and offers a copy to keep. */
function SaveMark({ info, running, onExport }: { info?: SaveInfo; running: boolean; onExport: () => void }) {
  if (!info) return null;
  if (!info.ok) {
    return (
      <div className="save-mark bad" role="alert">
        <strong>Not saved</strong>
        <span className="small">{info.message}</span>
        <button className="btn small" onClick={onExport}>Download a copy</button>
      </div>
    );
  }
  const t = new Date(info.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <div className="save-mark" title="Saved in this browser. While the days run, it saves every few seconds.">
      <span className="small muted">{running ? 'Saving as you play' : `Saved ${t}`}</span>
      <button className="link small" onClick={onExport} title="Download this career as a file, to keep or move to another browser">Download</button>
    </div>
  );
}
