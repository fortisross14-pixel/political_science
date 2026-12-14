// F04: the career as a timeline, year by year, newest first. Facts only, one line each.
import { useState } from 'react';
import { ymd } from '../engine/calendar';
import type { Chron, ChronKind } from '../engine/chronicle';
import { formerNow } from '../engine/chronicle';
import type { GameState } from '../engine/types';
import { INDICATORS } from '../world/groups';
import { placeDef } from '../world/places';
import type { IndicatorId } from '../world/types';

const KIND: Record<ChronKind, string> = {
  office: 'Office', race: 'Election', law: 'Law', works: 'Built', promise: 'Promise', story: 'Story',
  ally: 'Ally', enemy: 'Enemy', scandal: 'Scandal', comeback: 'Comeback',
};
/** Laws are many and small: shown only when asked for. */
const QUIET: ChronKind[] = ['law'];

export function Timeline({ state }: { state: GameState }) {
  const [all, setAll] = useState(false);
  const list = (state.chronicle ?? []).filter((c) => all || !QUIET.includes(c.kind));
  const years = new Map<number, Chron[]>();
  for (const c of [...list].reverse()) {
    const y = ymd(c.day).y;
    years.set(y, [...(years.get(y) ?? []), c]);
  }
  const laws = (state.chronicle ?? []).filter((c) => c.kind === 'law').length;
  return (
    <div className="timeline">
      <div className="timeline-head">
        <h3>Your career, year by year</h3>
        {laws > 0 && (
          <label className="small check-inline">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Show the {laws} policy change{laws > 1 ? 's' : ''} you made
          </label>
        )}
      </div>
      {!list.length && <p className="muted small">Nothing yet. What you build, pass, promise and win will be written here.</p>}
      {[...years.entries()].map(([y, items]) => (
        <div key={y} className="tl-year">
          <div className="tl-y">{y}</div>
          <ul>
            {items.map((c, i) => (
              <li key={i} className={c.tone ? `tl-${c.tone}` : ''}>
                <span className="tl-kind">{KIND[c.kind]}</span>
                <span>{c.text}</span>
                {c.placeId !== state.placeId && <span className="muted small"> · {placeDef(c.placeId).name}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <Former state={state} />
    </div>
  );
}

/** The places you used to govern, as they stand now. */
function Former({ state }: { state: GameState }) {
  const list = (state.former ?? []).filter((f) => f.placeId !== state.placeId);
  if (!list.length) return null;
  return (
    <>
      <h3>Places you used to govern</h3>
      {list.map((f) => {
        const now = formerNow(f, state.day);
        const top = (Object.keys(f.ind) as IndicatorId[])
          .map((k) => ({ k, gain: (f.ind[k] ?? 0) - (f.start[k] ?? 0), now: (now[k] ?? 0) - (f.start[k] ?? 0) }))
          .filter((x) => Math.abs(x.gain) >= 2)
          .sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain))
          .slice(0, 3);
        return (
          <div key={f.placeId} className="former">
            <strong>{placeDef(f.placeId).name}</strong> <span className="muted small">{f.title}, left {ymd(f.left).y}</span>
            {f.works.length > 0 && <div className="small">Built: {f.works.map((w) => w.replace(/^Opened: |^Finished: /, '')).join(', ')}</div>}
            {top.map((x) => (
              <div key={x.k} className="small">
                {INDICATORS[x.k].name}: {x.gain > 0 ? '+' : ''}{x.gain.toFixed(0)} when you left, {x.now > 0 ? '+' : ''}{x.now.toFixed(0)} now
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}
