// What a decision is likely to do, district by district: arrows, never numbers. Open a district
// to see who lives there (four breakdowns) and how each of its 14 segments is likely to take it.
import { useState } from 'react';
import { placeOf } from '../engine/core';
import { arrowsOf, segmentForecast, type Forecast } from '../engine/impact';
import type { GameState } from '../engine/types';
import { DIMS, peopleOf } from '../world/people';

export function Arrows({ x, small }: { x: number; small?: boolean }) {
  const a = arrowsOf(x);
  const label = a === 0 ? 'little or no change' : `${Math.abs(a) === 2 ? 'a lot' : 'a little'} ${a > 0 ? 'better' : 'worse'}`;
  return (
    <span className={`arrows ${a > 0 ? 'up' : a < 0 ? 'down' : 'flat'}${small ? ' small' : ''}`} role="img" aria-label={label} title={label}>
      {a === 0 ? '–' : a > 0 ? '▲'.repeat(a) : '▼'.repeat(-a)}
    </span>
  );
}

/** One line of arrows for a choice: each district's short name and its arrows. */
export function ArrowStrip({ state, f }: { state: GameState; f: Forecast }) {
  const place = placeOf(state);
  if (!Object.keys(f.byDistrict).length) return null;
  return (
    <div className="arrow-strip" aria-label="Likely effect by district">
      {place.districts.map((d) => (
        <span key={d.id} className="arrow-cell" title={d.name}>
          <span className="muted">{short(d.name)}</span> <Arrows x={f.byDistrict[d.id] ?? 0} small />
        </span>
      ))}
    </div>
  );
}

const short = (name: string) => (name.length <= 10 ? name : name.replace(/^The /, '').split(/\s+/).map((w) => w[0]).join('').toUpperCase());

/** The table: each district, its people, and the arrows. With Info, every segment of one district. */
export function DistrictArrows({ state, f, title = 'By district' }: { state: GameState; f: Forecast; title?: string }) {
  const place = placeOf(state);
  const [open, setOpen] = useState<string>();
  if (!Object.keys(f.byDistrict).length) return null;
  const home = state.seat === 'council' ? state.player.districtId : undefined;
  return (
    <div className="district-arrows">
      <h3>{title} <span className="muted small">your standing, if it goes ahead</span></h3>
      {place.districts.map((d) => {
        const p = peopleOf(place, state.city, d.id);
        const isOpen = open === d.id;
        return (
          <div key={d.id} className={`da-row-wrap ${isOpen ? 'open' : ''}`}>
            <button className={`da-row ${d.id === home ? 'home' : ''}`} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? undefined : d.id)}>
              <span className="da-name">{d.name}{d.id === home && <span className="tag">yours</span>}</span>
              <span className="muted small">{p.pop.toLocaleString()} people · {Math.round(p.share.belief[0]! * 100)}% conservative · {Math.round(p.share.belief[2]! * 100)}% liberal</span>
              <Arrows x={f.byDistrict[d.id] ?? 0} />
              <span className="da-info small">{isOpen ? 'Hide' : 'Info'}</span>
            </button>
            {isOpen && <SegmentPanel state={state} f={f} districtId={d.id} />}
          </div>
        );
      })}
      <p className="muted small">▲▲ a lot better · ▲ a little · – about the same · ▼ a little worse · ▼▼ a lot worse. Exact numbers come afterwards, in your inbox; it never lands exactly as forecast.</p>
    </div>
  );
}

/** Who lives in a district and how each segment is likely to take it. */
export function SegmentPanel({ state, f, districtId }: { state: GameState; f?: Forecast; districtId: string }) {
  const seg = f ? segmentForecast(state, f, districtId) : { people: peopleOf(placeOf(state), state.city, districtId), views: undefined };
  return (
    <div className="segments">
      {DIMS.map((dim) => (
        <div key={dim.id} className="seg-dim">
          <div className="seg-head small"><b>{dim.name}</b></div>
          <div className="seg-bar" aria-hidden="true">
            {dim.segs.map((s, k) => <i key={s.id} className={`seg-c${k}`} style={{ width: `${seg.people.share[dim.id][k]! * 100}%` }} />)}
          </div>
          {dim.segs.map((s, k) => (
            <div key={s.id} className="seg-row small">
              <span><i className={`seg-dot seg-c${k}`} /> {s.name}</span>
              <span className="muted">{Math.round(seg.people.share[dim.id][k]! * 100)}%</span>
              {seg.views && <Arrows x={seg.views[s.id]!} small />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
