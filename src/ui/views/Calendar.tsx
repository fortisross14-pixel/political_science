import { useState } from 'react';
import { actionDef } from '../../data/actions';
import { dayOf, isMeetingDay, MONTH_NAMES, weekday, ymd } from '../../engine/calendar';
import type { GameState } from '../../engine/types';
import { leverDef } from '../../world/levers';

export function CalendarView({ state }: { state: GameState }) {
  const now = ymd(state.day);
  const [cursor, setCursor] = useState({ y: now.y, m: now.m });
  const first = dayOf(cursor.y, cursor.m, 1);
  const days = dayOf(cursor.m === 11 ? cursor.y + 1 : cursor.y, (cursor.m + 1) % 12, 1) - first;
  const lead = (weekday(first) + 6) % 7;
  const cells: (number | undefined)[] = [...Array<undefined>(lead).fill(undefined), ...Array.from({ length: days }, (_, i) => first + i)];
  const shift = (d: number) => {
    const m = cursor.m + d;
    setCursor({ y: cursor.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 });
  };
  const actions = [state.action, ...state.queue].filter(Boolean);
  const pol = state.politics;
  const electionDay = state.race?.electionDay ?? state.term.electionDay;

  return (
    <div className="calendar">
      <div className="cal-head">
        <button className="btn ghost" onClick={() => shift(-1)} aria-label="Previous month">←</button>
        <h2>{MONTH_NAMES[cursor.m]} {cursor.y}</h2>
        <button className="btn ghost" onClick={() => shift(1)} aria-label="Next month">→</button>
        <button className="btn ghost" onClick={() => setCursor({ y: now.y, m: now.m })}>Today</button>
      </div>
      <div className="cal-grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-dow">{d}</div>)}
        {cells.map((d, i) => {
          if (d === undefined) return <div key={i} className="cal-cell empty" />;
          const votes = state.proposals.filter((p) => p.voteDay === d);
          const acts = actions.filter((a) => a!.start <= d && a!.end >= d);
          return (
            <div key={i} className={`cal-cell ${d === state.day ? 'today' : ''} ${d < state.day ? 'was' : ''}`}>
              <div className="cal-num">{ymd(d).d}</div>
              {d === electionDay && <div className="ev ev-election">Election Day</div>}
              {d === state.race?.debateDay && <div className="ev ev-election">Debate</div>}
              {d === pol.removalDay && <div className="ev ev-election">Removal hearing</div>}
              {d === pol.recallDay && <div className="ev ev-election">Recall vote</div>}
              {isMeetingDay(d) && <div className="ev ev-meeting">Council{votes.length ? ` · ${votes.length} vote${votes.length > 1 ? 's' : ''}` : ''}</div>}
              {votes.slice(0, 2).map((p) => <div key={p.uid} className={`ev ev-bill ${p.status}`}>{leverDef(p.leverId).name}</div>)}
              {acts.map((a, j) => <div key={j} className="ev ev-action">{actionDef(a!.defId).name}</div>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
