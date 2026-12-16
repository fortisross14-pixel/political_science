import { Navigator, type Destination } from './Navigator';
import { selectPageTab } from './kit';
import { Search } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { actionDef } from '../data/actions';
import { formatDay, PARTS, slotDay, ymd } from '../engine/calendar';
import { districtName } from '../engine/campaign';
import { fundsLabel, placeOf } from '../engine/core';
import { reelectionChance, takeOffice, TUNING, upcoming } from '../engine/sim';
import { actionEndDay, booked } from '../engine/schedule';
import type { GameState } from '../engine/types';
import { modeOf, modeTerms } from '../engine/modes';
import { comeback, comebackError, comebackOptions } from '../engine/comeback';
import { Timeline } from './Timeline';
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
import { WhyApproval } from './WhyApproval';
import type { Settings, Speed } from './settings';
import { CalendarView } from './views/Calendar';
import { BriefingView } from './views/Briefing';
import type { Go } from '../engine/briefing';
import { nextMeeting, weekday } from '../engine/calendar';
import type { RunOpts } from '../engine/sim';
import { CampaignView } from './views/Campaign';
import { CityHallView, type HallOpen, type HallTab } from './views/CityHall';
import { InboxView } from './views/Inbox';
import { BillsView } from './views/Bills';
import { PeopleView } from './views/People';
import { YouView } from './views/You';
import { TeamView } from './views/Team';

import { Award, Banknote, BatteryMedium, Briefcase, CalendarDays, Eye, Flame, Gem, Inbox as InboxIcon, Landmark, LayoutDashboard, Megaphone, PiggyBank, ScrollText, Settings2, ShieldCheck, ThumbsUp, UserRound, Users, Vote, Wallet, type LucideIcon } from 'lucide-react';
import { Face, Skyline } from './art';
import { History, Table2 } from 'lucide-react';
import { PageTabs, usePageTab } from './kit';
import { setMood } from './music';

export type Update = (s: GameState) => void;
export type Tab = 'briefing' | 'inbox' | 'calendar' | 'hall' | 'bills' | 'people' | 'you' | 'team' | 'campaign' | 'legacy';

const TABS: { id: Tab; name: string; key: string; icon: LucideIcon }[] = [
  { id: 'briefing', name: 'Briefing', key: '1', icon: LayoutDashboard },
  { id: 'inbox', name: 'Inbox', key: '2', icon: InboxIcon },
  { id: 'calendar', name: 'Calendar', key: '3', icon: CalendarDays },
  { id: 'hall', name: 'City Hall', key: '4', icon: Landmark },
  { id: 'bills', name: 'Bills', key: '0', icon: ScrollText },
  { id: 'people', name: 'People', key: '5', icon: Users },
  { id: 'you', name: 'You', key: '6', icon: UserRound },
  { id: 'team', name: 'My team', key: '7', icon: Briefcase },
  { id: 'campaign', name: 'Campaign', key: '8', icon: Megaphone },
  { id: 'legacy', name: 'Legacy', key: '9', icon: Award },
];

interface Props {
  state: GameState;
  update: Update;
  running: boolean;
  onContinue: (opts?: Omit<RunOpts, 'quiet'>) => void;
  onStep: () => void;
  settings: Settings;
  setSettings: (p: Partial<Settings>) => void;
  onQuit: () => void;
  saveInfo?: SaveInfo;
  toast?: string;
}

function LegacyView({ state }: { state: GameState }) {
  const [tab, setTab] = usePageTab<'verdict' | 'terms' | 'timeline'>('legacy', 'verdict');
  return (
    <>
      <PageTabs label="Legacy" value={tab} onChange={setTab} tabs={[
        { id: 'verdict', name: 'How you will be remembered', icon: Award },
        { id: 'terms', name: 'Term by term', icon: Table2, hidden: state.seat !== 'mayor' },
        { id: 'timeline', name: 'Timeline', icon: History },
      ]} />
      <section className="panel legacy-panel tab-body" key={tab}>
        {tab === 'verdict' && (
          <>
            <h2>If you left office today</h2>
            <p className="muted">Judged on what changed while you held the job, not only on whether you kept it.</p>
            <LegacyCard state={state} />
          </>
        )}
        {tab === 'terms' && <TermTable state={state} />}
        {tab === 'timeline' && <Timeline state={state} />}
      </section>
    </>
  );
}

export function Game({ state, update, running, onContinue, onStep, settings, setSettings, onQuit, saveInfo, toast }: Props) {
  const [tab, setTabRaw] = useState<Tab>('briefing');
  const [finding, setFinding] = useState(false);
  const [jumpId, setJumpId] = useState(0);
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [runMenu, setRunMenu] = useState(false);
  const [why, setWhy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const mood = state.pending?.kind === 'night' ? 'night' : state.race ? 'campaign' : 'office';
  useEffect(() => setMood(mood), [mood]);
  const [hallTab, setHallTab] = useState<HallTab>('city');
  const [hallOpen, setHallOpen] = useState<HallOpen | undefined>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (state.pending || modalOpen() || e.ctrlKey || e.metaKey || e.altKey || ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === '/') { e.preventDefault(); setFinding(true); return; }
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
  useEffect(() => {
    window.scrollTo(0, 0);
    const nav = document.querySelector<HTMLElement>('.sidenav');
    const selected = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && selected && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft = selected.offsetLeft - (nav.clientWidth - selected.offsetWidth) / 2;
    }
  }, [shown, jumpId]);
  /** Remember steps of the first-session guide that only the screen can see. */
  const mark = (step: string) => {
    if (state.guide && !state.guide.off && !state.guide.done.includes(step)) update({ ...state, guide: { ...state.guide, done: [...state.guide.done, step] } });
  };
  function setTab(t: Tab) {
    setTabRaw(t);
    if (t === 'inbox' && state.inbox.some((m) => m.impact?.length)) mark('see');
  }
  const jump = ([, page, section, hall, area]: Destination) => {
    setFinding(false);
    if (section) selectPageTab(page, section);
    if (hall) setHallTab(hall);
    setHallOpen(area ? { area } : undefined);
    setJumpId(n => n + 1);
    setTab(page);
  };
  /** Follow a link from the briefing or a message. */
  const go = (g: Go) => {
    mark('brief');
    if (g.tab === 'briefing') selectPageTab('briefing', 'now');
    setTab(g.tab);
    if (g.hall) setHallTab(g.hall);
    if (g.area) {
      setTab('hall');
      setHallOpen({ area: g.area, leverId: g.leverId, to: g.to });
    }
  };
  // The end of this week (the next Monday) and the next meeting, for Continue's other modes.
  const monday = state.day + ((8 - weekday(state.day)) % 7 || 7);
  const meeting = nextMeeting(state.day);
  const vacant = (state.team ? Object.values(state.team.posts).filter((a) => !a).length : 0) + (state.staff?.openings.filter((o) => o.candidates.length).length ?? 0);
  const won = state.career.elect ? placeDef(state.career.elect) : undefined;
  const agenda = state.proposals.filter((p) => p.status === 'pending').length;

  return (
    <div className={`game ${running ? 'is-running' : ''}`}>
      <header className="topbar">
        <div className="topbar-art" aria-hidden="true"><Skyline placeId={state.placeId} day={state.day} night /></div>
        <div className="brand">
          <Face name={state.player.name} party={state.player.party} size={40} />
          <div className="brand-text">
          <div className="brand-name">{nation ? 'The United States' : st ? `State of ${place.name}` : `${place.name}, ${stateDef(place.state).id}`}</div>
          <div className="brand-role">{state.player.name} · {state.candidate ? `Candidate${state.candidate.resigned ? `, formerly ${state.candidate.resigned.toLowerCase()}` : `, ${districtName(state, state.player.districtId)}`}` : mayor ? place.title : `${memberTitle(place)}, ${districtName(state, state.player.districtId)}`}</div>
          </div>
        </div>
        <div className="clock">
          <div className="clock-date" key={state.day}>{formatDay(state.day)}</div>
          <div className={`clock-reason ${!running && state.stopReason && state.stopReason !== 'Paused' ? 'flash' : ''}`} key={state.stopReason}>
            {running ? 'Days passing…' : state.pending ? 'Waiting for your decision' : (state.stopReason ?? 'Ready')}
          </div>
        </div>
        <div className="continue-wrap">
          <button className="btn ghost icon" title="Settings" aria-label="Settings" onClick={() => setShowSettings(!showSettings)}><Settings2 size={18} aria-hidden="true" /></button>
          <button className="btn ghost" aria-label="+1 day" title="Advance one day (Shift+Space)" disabled={running || blocked} onClick={onStep}>+1<span className="wide-only"> day</span></button>
          <button className="btn ghost step7" aria-label="+7 days" title="Run seven days; it stops sooner if something needs you" disabled={running || blocked} onClick={() => onContinue({ untilDay: state.day + 7, untilLabel: 'A week later' })}>+7<span className="wide-only"> days</span></button>
          <div className="continue-split">
            <button className={`btn primary continue ${running ? 'running' : ''}`} disabled={blocked} onClick={() => { setRunMenu(false); onContinue(); }}>
              <span>{running ? 'Pause' : 'Continue'}</span>
              <small>{running ? 'Space to pause' : next ? `next: ${next.title}, ${when(next.day)}` : 'Space'}</small>
            </button>
            <button className="btn primary continue-more" disabled={blocked || running} aria-label="More ways to continue" aria-expanded={runMenu} onClick={() => setRunMenu(!runMenu)}>▾</button>
            {runMenu && (
              <div className="run-menu pop-in" role="menu">
                <button role="menuitem" onClick={() => { setRunMenu(false); onContinue(); }}><b>Until something needs you</b><small>Space</small></button>
                <button role="menuitem" onClick={() => { setRunMenu(false); onContinue({ untilDay: monday, untilLabel: 'A new week' }); }}><b>To the end of the week</b><small>Stops on {formatDay(monday, false)}, or sooner if needed</small></button>
                <button role="menuitem" onClick={() => { setRunMenu(false); onContinue({ untilDay: meeting, untilLabel: isState(place) ? `${cap(body)} meets today` : 'Council meets today' }); }}><b>To the next meeting</b><small>{formatDay(meeting, false)}</small></button>
              </div>
            )}
          </div>
          {showSettings && <SettingsPanel state={state} settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
        </div>
      </header>

      <div className="statbar">
        <button className="stat-button" onClick={() => setWhy(true)} title="Why is it where it is?" aria-label={`Approval ${s.approval.toFixed(0)}%: why?`}>
          <AnimatedStat icon={ThumbsUp} label={mayor ? 'Approval · why?' : `${cap(unitName(place))} approval · why?`} value={s.approval} format={(v) => `${v.toFixed(0)}%`} big tone={s.approval >= 55 ? 'good' : s.approval < 40 ? 'bad' : undefined} quiet={running} />
        </button>
        <AnimatedStat icon={Vote} label={state.race ? 'Win chance' : 'Re-election odds'} value={reelectionChance(state) * 100} format={(v) => `${Math.round(v)}%`} quiet={running} step={2} />
        {mayor ? (
          <>
            <AnimatedStat icon={Flame} label={`${cap(body)} anger`} value={pol.anger} format={(v) => v.toFixed(0)} meter tone={pol.anger >= TUNING.angerCensure ? 'bad' : undefined} quiet={running} step={2} />
            {nation ? (
              <AnimatedStat icon={Banknote} label={`Debt · ${fin.balance >= 0 ? '−' : '+'}$${money(Math.abs(fin.balance)).slice(1)}/yr`} value={-state.city.reserve} format={money} tone={debtRatio(state.city) > state.city.s0.debt + 0.6 ? 'bad' : undefined} quiet step={1e15} />
            ) : (
              <AnimatedStat icon={PiggyBank} label={`Reserve · ${fin.balance >= 0 ? '+' : '−'}${money(Math.abs(fin.balance)).slice(1)}/yr`} value={state.city.reserve} format={money} tone={state.city.reserve < 0 ? 'bad' : undefined} quiet step={1e12} />
            )}
          </>
        ) : (
          <AnimatedStat icon={Eye} label={nation ? 'Known nationally' : st ? 'Known statewide' : 'Known citywide'} value={s.recognition} format={(v) => `${v.toFixed(0)}%`} quiet={running} step={1} />
        )}
        <AnimatedStat icon={Gem} label="Political capital" value={s.pc} format={(v) => v.toFixed(0)} meter quiet={running} step={2} />
        <AnimatedStat icon={BatteryMedium} label="Energy" value={s.energy} format={(v) => v.toFixed(0)} meter quiet={running} step={3} />
        <AnimatedStat icon={Wallet} label="War chest" value={s.funds} format={(v) => fundsLabel(state, v)} quiet={running} step={200} popFormat={(d) => `${d > 0 ? '+' : '−'}${fundsLabel(state, Math.abs(d))}`} />
        <AnimatedStat icon={ShieldCheck} label="Integrity" value={s.integrity} format={(v) => v.toFixed(0)} meter quiet={running} step={1} />
      </div>

      <nav className="sidenav">
        <button className="find-button" onClick={() => setFinding(true)}><Search size={17} /><span>Find action</span><kbd>/</kbd></button>
        {tabs.map((t) => (
          <Fragment key={t.id}>
          {['briefing', 'hall', 'you'].includes(t.id) && <div className="nav-group">{t.id === 'briefing' ? 'Daily desk' : t.id === 'hall' ? 'Government' : 'Career'}</div>}
          <button aria-current={shown === t.id ? 'page' : undefined} className={shown === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            <t.icon className="nav-icon" size={18} strokeWidth={2.2} aria-hidden="true" />
            <span>{t.name}</span>
            {t.id === 'briefing' && state.spotlight?.invitation !== undefined && <span className="badge ask" title="Spotlight invitation">★</span>}
            {t.id === 'inbox' && unread > 0 && <span className="badge">{unread}</span>}
            {t.id === 'hall' && agenda > 0 && <span className="badge" title="Votes coming up">{agenda}</span>}
            {t.id === 'hall' && pol.requests.length + deals > 0 && <span className="badge ask" title="Requests and deals waiting on you">{pol.requests.length + deals}</span>}
            {t.id === 'you' && state.training && <span className="badge ask" title="A course in progress">●</span>}
            {t.id === 'campaign' && state.race && <span className="badge live">LIVE</span>}
            {t.id === 'team' && vacant > 0 && <span className="badge ask">{vacant}</span>}
            <kbd>{t.key}</kbd>
          </button>
        </Fragment>))}
        <button className="agenda-launch" aria-expanded={agendaOpen} onClick={() => setAgendaOpen(!agendaOpen)}>Schedule &amp; guide</button>
        <div className="sidenav-foot">
          <SaveMark info={saveInfo} running={running} onExport={() => downloadCareer(state)} />
          <button className="link" title="Your career is saved. Come back to it from the home screen." onClick={onQuit}>Home</button>
        </div>
      </nav>

      {finding && !blocked && <Navigator state={state} close={() => setFinding(false)} jump={jump} />}
      <main className="main" key={shown + jumpId}>
        {shown === 'briefing' && <BriefingView jump={jump} disabled={blocked || running} state={state} go={go} update={update} />}
        {shown === 'inbox' && <InboxView state={state} update={update} go={go} />}
        {shown === 'hall' && <CityHallView state={state} update={update} tab={hallTab} setTab={setHallTab} open={hallOpen} setOpen={(o) => { setHallOpen(o); if (o) mark('area'); }} onBills={() => { setHallOpen(undefined); setTab('bills'); }} />}
        {shown === 'you' && <YouView state={state} update={update} />}
        {shown === 'bills' && <BillsView state={state} update={update} openArea={() => setTab('hall')} />}
        {shown === 'people' && <PeopleView state={state} />}
        {shown === 'campaign' && <CampaignView state={state} update={update} />}
        {shown === 'calendar' && <CalendarView state={state} update={update} />}
        {shown === 'team' && <TeamView state={state} update={update} />}
        {shown === 'legacy' && <LegacyView state={state} />}
      </main>

      <aside className={agendaOpen ? 'rail agenda-open' : 'rail'}>
        <button className="link agenda-launch" onClick={() => setAgendaOpen(false)}>Close schedule</button>
        <Guide state={state} update={update} />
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

      {why && !state.pending && <WhyApproval state={state} onClose={() => setWhy(false)} />}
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
            {comebackOptions(state).length > 0 && (
              <div className="comeback">
                <h3>A next chapter</h3>
                <p className="muted small">Two years out of office, then run again. Your record, your skills and the people who remember you come with you; this office, its staff and most of the war chest do not.</p>
                {comebackOptions(state).map((o) => (
                  <button key={o.placeId} className="choice" onClick={() => update(comeback(state, o))}>
                    <strong>{o.title}</strong>
                    <small>{o.line}</small>
                  </button>
                ))}
              </div>
            )}
            {comebackError(state) && state.lostBy && <p className="muted small">{comebackError(state)}.</p>}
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

function SettingsPanel({ state, settings, setSettings, onClose }: { state: GameState; settings: Settings; setSettings: (p: Partial<Settings>) => void; onClose: () => void }) {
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
      <label className="settings-row">
        <span>Music {Math.round(settings.music * 100)}%</span>
        <input type="range" min={0} max={1} step={0.05} value={settings.music} onChange={(e) => setSettings({ music: Number(e.target.value) })} />
      </label>
      <label className="settings-row check">
        <input type="checkbox" checked={settings.reduceMotion} onChange={(e) => setSettings({ reduceMotion: e.target.checked })} />
        <span>Reduce motion</span>
      </label>
      <div className="settings-row">
        <span>Stop the clock for</span>
        <div className="seg">
          <button className={settings.pauseFor === 'decisions' ? 'on' : ''} onClick={() => setSettings({ pauseFor: 'decisions' })} title="Finished activities, applications and requests go to the inbox and the briefing without stopping the days">Decisions</button>
          <button className={settings.pauseFor === 'everything' ? 'on' : ''} onClick={() => setSettings({ pauseFor: 'everything' })} title="Also stop when an activity is done, applications arrive or a request comes in">Everything</button>
        </div>
      </div>
      <label className="settings-row check">
        <input type="checkbox" checked={settings.guide} onChange={(e) => setSettings({ guide: e.target.checked })} />
        <span>First-steps guide in new careers</span>
      </label>
      <p className="muted small" title={modeTerms(modeOf(state)).join(', ') || 'The game as it was balanced'}>This career: {modeOf(state).name} difficulty{modeTerms(modeOf(state)).length ? ` (${modeTerms(modeOf(state)).join(', ')})` : ''}.</p>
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

/** B03: five first steps, in any order. Each ticks itself off when it has happened. */
const STEPS: { id: string; title: string; line: string; done: (s: GameState) => boolean }[] = [
  { id: 'brief', title: 'Read your briefing', line: 'The Briefing lists what matters now. Press one of its buttons.', done: (s) => !!s.guide?.done.includes('brief') },
  { id: 'book', title: 'Book one activity', line: 'Calendar: pick something and a time. It costs energy, and sometimes money.', done: (s) => booked(s).length > 0 || s.inbox.some((m) => m.kind === 'action' && m.title.endsWith(': done')) },
  { id: 'act', title: 'Change a policy, or vote', line: 'Open an area, pick an option and send it to a vote; on a council, vote at the meeting.', done: (s) => s.proposals.some((p) => p.sponsor === 'player' || !!p.playerVote) || s.politics.decrees > 0 },
  { id: 'see', title: 'See what it changed', line: 'Results come back to the Inbox with before and after.', done: (s) => !!s.guide?.done.includes('see') },
  { id: 'continue', title: 'Continue to the next decision', line: 'Continue (or Space) lets the days pass until something needs you.', done: (s) => s.day > 0 },
];

function Guide({ state, update }: { state: GameState; update: Update }) {
  const g = state.guide;
  if (!g || g.off) return null;
  const left = STEPS.filter((x) => !x.done(state));
  const close = () => update({ ...state, guide: { ...g, off: true } });
  return (
    <section className="guide" aria-label="First steps">
      <h3>First steps · {STEPS.length - left.length} of {STEPS.length}</h3>
      {left.length ? (
        <ol>
          {STEPS.map((x) => (
            <li key={x.id} className={x.done(state) ? 'done' : x === left[0] ? 'now' : ''}>
              <strong>{x.title}</strong>
              {x === left[0] && <span className="small muted">{x.line}</span>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="small">That is the whole loop: see what matters, act, see what it changed, continue. Four things to watch: <b>energy</b> (your time), <b>political capital</b> (your pull), the <b>war chest</b> (campaign money, not the budget) and <b>approval</b>.</p>
      )}
      <button className="link small" onClick={close}>{left.length ? 'Skip the guide' : 'Close'}</button>
    </section>
  );
}
