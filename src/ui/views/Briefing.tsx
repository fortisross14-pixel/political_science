// F01: the briefing, the page you land on. The top three things, why, by when, and a button
// that takes you there. Everything else is one line below, and the inbox keeps the archive.
import { QuarterlyStory } from '../QuarterlyStory';
import { briefing, type BriefItem, type Go } from '../../engine/briefing';
import { formatDay, ymd } from '../../engine/calendar';
import { placeOf } from '../../engine/core';
import type { GameState } from '../../engine/types';
import { cap } from '../../world/places';
import { ImpactRows } from './Inbox';
import { Promises } from './Promises';
import { ProgramPanel } from './Program';
import { WorkRow } from '../WorkRow';
import type { Update } from '../Game';
import { Activity, Coffee, Flag, Inbox, LayoutDashboard, Target } from 'lucide-react';
import { PageHead, PageTabs, TabBody, usePageTab } from '../kit';

export function BriefingView({ state, go, update, disabled }: { disabled: boolean; state: GameState; go: (g: Go) => void; update: Update }) {
  const b = briefing(state);
  const place = placeOf(state);
  const when = (d: number) => formatDay(d, ymd(d).y !== ymd(state.day).y);
  const left = b.next.day - state.day;
  const [tab, setTab] = usePageTab<'now' | 'program' | 'desk' | 'lately'>('briefing', 'now');
  const building = state.city.works.filter((w) => w.done > state.day).sort((x, y) => x.done - y.done);
  return (
    <div className="briefing">
      <PageHead icon={LayoutDashboard} title={b.priorities.length === 3 ? 'Three things that matter now' : b.priorities.length ? 'What matters now' : 'All quiet'} line={formatDay(state.day)} placeId={state.placeId} day={state.day}>
        <div className="head-chip" title={`${b.next.label}: ${when(b.next.day)}`}>
          <b>{left > 400 ? `${Math.round(left / 365)} yrs` : `${left} days`}</b>
          <span>to {b.next.label.toLowerCase()} · odds {Math.round(b.next.odds * 100)}%</span>
        </div>
      </PageHead>
      <PageTabs label="Briefing" value={tab} onChange={setTab} tabs={[
        { id: 'now', name: 'Now', icon: Target, count: b.priorities.length || undefined },
        { id: 'program', name: 'Program', icon: Flag },
        { id: 'desk', name: 'On your desk', icon: Inbox, count: b.more.length + building.length || undefined },
        { id: 'lately', name: 'What changed', icon: Activity, count: b.recent.length || undefined },
      ]} />
      <TabBody id={tab}>
        {tab === 'now' && (
          <>
            {!b.priorities.length && <section className="panel empty-state"><Coffee size={28} aria-hidden="true" /><p>Nothing needs you. {cap(place.name)} runs itself today: press Continue, or plan a week on the Calendar.</p></section>}
            <ol className="brief-top">
              {b.priorities.map((it, i) => <Priority key={it.id} n={i + 1} it={it} when={when} go={go} />)}
            </ol>
            <QuarterlyStory state={state} update={update} disabled={disabled} openCalendar={() => go({ tab: 'calendar' })} />
          </>
        )}
        {tab === 'program' && (
          <>
            <ProgramPanel state={state} update={update} />
            <Promises state={state} update={update} />
            {!state.program && state.seat !== 'mayor' && <section className="panel empty-state"><Flag size={28} aria-hidden="true" /><p>No program yet. You set one when you run.</p></section>}
          </>
        )}
        {tab === 'desk' && (
          <section className="panel">
            {!b.more.length && !building.length && <p className="muted small">Nothing else on your desk.</p>}
            {b.more.map((it) => (
              <button key={it.id} className={`brief-line ${it.tone ?? ''}`} onClick={() => it.go && go(it.go)} disabled={!it.go}>
                <strong>{it.title}</strong>
                {it.when !== undefined && <span className="muted small">{when(it.when)}</span>}
              </button>
            ))}
            {building.length > 0 && (
              <>
                <h3>Being built</h3>
                {building.slice(0, 8).map((w, i) => <WorkRow key={`${w.leverId}-${i}`} state={state} w={w} />)}
              </>
            )}
          </section>
        )}
        {tab === 'lately' && (
          <section className="panel">
            {!b.recent.length && <p className="muted small">Nothing measurable in the last two weeks.</p>}
            {b.recent.map((m) => (
              <div key={m.id} className="brief-recent">
                <div className="small"><strong>{m.title}</strong> <span className="muted">· {formatDay(m.day, false)}</span></div>
                {m.impact?.length ? <ImpactRows rows={m.impact.slice(0, 3)} title="" /> : <p className="muted small">{m.line}</p>}
              </div>
            ))}
            <button className="link small" onClick={() => go({ tab: 'inbox' })}>All messages</button>
          </section>
        )}
      </TabBody>
    </div>
  );
}

function Priority({ n, it, when, go }: { n: number; it: BriefItem; when: (d: number) => string; go: (g: Go) => void }) {
  return (
    <li className={`panel brief-item ${it.tone ?? ''}`}>
      <span className="brief-n" aria-hidden="true">{n}</span>
      <div className="brief-body">
        <div className="brief-title">{it.title}</div>
        <div className="muted small">{it.why}</div>
      </div>
      <div className="brief-side">
        {it.when !== undefined && <span className="small">by {when(it.when)}</span>}
        {it.go && <button className="btn primary small" onClick={() => go(it.go!)}>{it.act ?? 'Go'}</button>}
      </div>
    </li>
  );
}
