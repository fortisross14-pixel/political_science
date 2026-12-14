// F01: the briefing, the page you land on. The top three things, why, by when, and a button
// that takes you there. Everything else is one line below, and the inbox keeps the archive.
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

export function BriefingView({ state, go, update }: { state: GameState; go: (g: Go) => void; update: Update }) {
  const b = briefing(state);
  const place = placeOf(state);
  const when = (d: number) => formatDay(d, ymd(d).y !== ymd(state.day).y);
  const left = b.next.day - state.day;
  return (
    <div className="briefing">
      <section className="panel brief-head">
        <div>
          <div className="eyebrow">Briefing · {formatDay(state.day)}</div>
          <h2>{b.priorities.length === 3 ? 'Three things that matter now' : b.priorities.length ? 'What matters now' : 'All quiet'}</h2>
          {!b.priorities.length && <p className="muted">Nothing needs you. {cap(place.name)} runs itself today: press Continue, or plan a week on the Calendar.</p>}
        </div>
        <div className="brief-clock" title={`${b.next.label}: ${when(b.next.day)}`}>
          <span className="brief-big">{left > 400 ? `${Math.round(left / 365)} yrs` : `${left} days`}</span>
          <span className="small muted">to {b.next.label.toLowerCase()} · odds {Math.round(b.next.odds * 100)}%</span>
        </div>
      </section>

      <ol className="brief-top">
        {b.priorities.map((it, i) => <Priority key={it.id} n={i + 1} it={it} when={when} go={go} />)}
      </ol>

      <ProgramPanel state={state} update={update} />
      <Promises state={state} update={update} />

      <div className="two">
        <section className="panel">
          <h3>Also on your desk</h3>
          {!b.more.length && <p className="muted small">Nothing else.</p>}
          {b.more.map((it) => (
            <button key={it.id} className={`brief-line ${it.tone ?? ''}`} onClick={() => it.go && go(it.go)} disabled={!it.go}>
              <strong>{it.title}</strong>
              {it.when !== undefined && <span className="muted small">{when(it.when)}</span>}
            </button>
          ))}
          {b.works.length > 0 && (
            <>
              <h3>Being built</h3>
              {state.city.works.filter((w) => w.done > state.day).sort((x, y) => x.done - y.done).slice(0, 5).map((w, i) => <WorkRow key={`${w.leverId}-${i}`} state={state} w={w} />)}
            </>
          )}
        </section>
        <section className="panel">
          <h3>What changed lately</h3>
          {!b.recent.length && <p className="muted small">Nothing measurable in the last two weeks.</p>}
          {b.recent.map((m) => (
            <div key={m.id} className="brief-recent">
              <div className="small"><strong>{m.title}</strong> <span className="muted">· {formatDay(m.day, false)}</span></div>
              {m.impact?.length ? <ImpactRows rows={m.impact.slice(0, 3)} title="" /> : <p className="muted small">{m.line}</p>}
            </div>
          ))}
          <button className="link small" onClick={() => go({ tab: 'inbox' })}>All messages</button>
        </section>
      </div>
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
