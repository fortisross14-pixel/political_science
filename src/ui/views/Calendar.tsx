import { useState } from 'react';
import { actionDef } from '../../data/actions';
import { billDef } from '../../data/bills';
import { dayOf, isMeetingDay, MONTH_NAMES, weekday, ymd } from '../../engine/calendar';
import type { GameState } from '../../engine/types';

export function CalendarView({ state }: { state: GameState }) {
  const now = ymd(state.day);
  const [cursor, setCursor] = useState({ y: now.y, m: now.m });
  const first = dayOf(cursor.y, cursor.m, 1);
  const days = dayOf(cursor.m === 11 ? cursor.y + 1 : cursor.y, (cursor.m + 1) % 12, 1) - first;
  const lead = (weekday(first) + 6) % 7; // Monday first
  const cells: (number | undefined)[] = [...Array(lead).fill(undefined), ...Array.from({ length: days }, (_, i) => first + i)];
  const shift = (d: number) => {
    const m = cursor.m + d;
    setCursor({ y: cursor.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 });
  };
  const actions = [state.action, ...state.queue].filter(Boolean);

  return (
    <div className="calendar">
      <div className="cal-head">
        <button className="btn ghost" onClick={() => shift(-1)}>←</button>
        <h2>{MONTH_NAMES[cursor.m]} {cursor.y}</h2>
        <button className="btn ghost" onClick={() => shift(1)}>→</button>
        <button className="btn ghost" onClick={() => setCursor({ y: now.y, m: now.m })}>Today</button>
      </div>
      <div className="cal-grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-dow">{d}</div>)}
        {cells.map((d, i) => {
          if (d === undefined) return <div key={i} className="cal-cell empty" />;
          const votes = state.bills.filter((b) => b.voteDay === d);
          const acts = actions.filter((a) => a!.start <= d && a!.end >= d);
          return (
            <div key={i} className={`cal-cell ${d === state.day ? 'today' : ''} ${d < state.day ? 'was' : ''}`}>
              <div className="cal-num">{ymd(d).d}</div>
              {d === state.term.electionDay && <div className="ev ev-election">Election Day</div>}
              {isMeetingDay(d) && <div className="ev ev-meeting">Council{votes.length ? ` · ${votes.length} vote${votes.length > 1 ? 's' : ''}` : ''}</div>}
              {votes.slice(0, 2).map((b) => (
                <div key={b.uid} className={`ev ev-bill ${b.status}`}>{billDef(b.defId).title}</div>
              ))}
              {acts.map((a, j) => <div key={j} className="ev ev-action">{actionDef(a!.defId).name}</div>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
