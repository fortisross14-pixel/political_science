// A measure you design: what is in force now, and a proposal to change it. Every part of the
// design is shown with what it does; the change itself is weighed underneath like any other.
import { useState } from 'react';
import { formatDay } from '../engine/calendar';
import { placeOf } from '../engine/core';
import type { GameState } from '../engine/types';
import { changeId, decodeDesign, defaultDesign, designNow, designSummary, encodeDesign, isChange, levelText, OFF, parseChange, whereShare } from '../world/designs';
import { unavailable } from '../world/levers';
import { theBody, unitName } from '../world/places';
import type { DesignDim, DesignValue, Lever } from '../world/types';
import { play } from './audio';
import type { Update } from './Game';

const baseOf = (id: string) => (isChange(id) ? parseChange(id).base : id);

/** A designed measure in the list: what is in force, and the way in to changing it. */
export function DesignRow({ state, lever, active, onOpen }: { state: GameState; lever: Lever; active: boolean; onOpen: () => void }) {
  const place = placeOf(state);
  const city = state.city;
  const why = unavailable(place, lever);
  const now = designNow(lever, city.settings, city.designs);
  const work = city.works.find((w) => baseOf(w.leverId) === lever.id);
  const pend = state.proposals.find((p) => (p.status === 'pending' || p.status === 'desk') && baseOf(p.leverId) === lever.id);
  const asks = state.politics.requests.filter((r) => baseOf(r.leverId) === lever.id).length;
  return (
    <div className={`lever measure plan-row design-row ${active ? 'active' : ''} ${why ? 'off' : ''}`}>
      <div className="lever-top">
        <div>
          <strong>{lever.name}</strong>
          <span className="muted small"> {lever.line}</span>
        </div>
        <span className={`lever-cost ${now === OFF ? 'muted' : ''}`}>{now === OFF ? 'Not in force' : 'In force'}</span>
      </div>
      {why && <div className="small muted">{why}.</div>}
      {!why && now !== OFF && <div className="design-now small">{designSummary(lever, now, place)}</div>}
      {!why && (
        <div className="plan-row-foot">
          <button className="btn small" disabled={!!work} onClick={onOpen}>{now === OFF ? 'Design it' : 'Propose a change'}</button>
          {work && <span className="small gold-text">Being set up · ready around {formatDay(work.done, false)}</span>}
          {pend && <span className="small gold-text">A change is before {theBody(place)} · vote {formatDay(pend.voteDay, false)}</span>}
          {asks > 0 && <span className="tag gold">{asks} request{asks > 1 ? 's' : ''}</span>}
          <span className="small muted">{lever.design!.dims.map((d) => d.name.toLowerCase()).join(' · ')}</span>
        </div>
      )}
    </div>
  );
}

/** Put a design together. `detail` renders what the change would do and the buttons to propose it. */
export function Designer({ state, base, detail }: { state: GameState; update: Update; base: Lever; detail: (leverId: string) => React.ReactNode }) {
  const place = placeOf(state);
  const city = state.city;
  const now = designNow(base, city.settings, city.designs);
  const [on, setOn] = useState(true);
  const [v, setV] = useState<DesignValue[]>(() => (now === OFF ? defaultDesign(base) : decodeDesign(base, now)));
  const set = (i: number, x: DesignValue) => setV(v.map((y, j) => (j === i ? x : y)));
  const to = on ? encodeDesign(base, v) : OFF;
  const id = to !== now ? changeId(base.id, place.id, now, to) : undefined;
  const empty = base.design!.dims.some((d, i) => d.kind === 'multi' && !(v[i] as number[]).length);

  return (
    <div className="planner designer mw-grid">
      <div className="mw-controls">
        <div className="design-status">
          <div className="design-from"><span className="muted small">In force now</span><b>{designSummary(base, now, place)}</b></div>
          <div className="seg-toggle" role="group" aria-label="In force or not">
            <button className={!on ? 'on' : ''} aria-pressed={!on} onClick={() => { play('click'); setOn(false); }}>{now === OFF ? 'Leave it out' : 'End it'}</button>
            <button className={on ? 'on' : ''} aria-pressed={on} onClick={() => { play('click'); setOn(true); }}>{now === OFF ? 'Bring it in' : 'Keep it, changed'}</button>
          </div>
        </div>

        {on && base.design!.dims.map((d, i) => (
          <section key={d.id} className="design-dim">
            <header>
              <span className="dim-n">{i + 1}</span>
              <h3>{d.name}</h3>
              {d.line && <span className="muted small">{d.line}</span>}
            </header>
            <DimControl state={state} dim={d} value={v[i]!} was={now === OFF ? undefined : decodeDesign(base, now)[i]} onChange={(x) => { play('click'); set(i, x); }} />
          </section>
        ))}

        <div className="design-change">
          <span className="muted small">Your proposal</span>
          <b>{designSummary(base, to, place)}</b>
        </div>
        {empty && <p className="small bad-text">Choose at least one in every list, or end it instead.</p>}
      </div>
      <div className="mw-verdict">
        {id && !empty ? detail(id) : !empty && <p className="muted plan-empty">Change something to see what it would cost, who it would please and anger, and how the vote would go.</p>}
      </div>
    </div>
  );
}

function DimControl({ state, dim, value, was, onChange }: { state: GameState; dim: DesignDim; value: DesignValue; was?: DesignValue; onChange: (x: DesignValue) => void }) {
  const place = placeOf(state);
  if (dim.kind === 'level') {
    const x = value as number;
    const fix = (n: number) => Math.min(dim.max!, Math.max(dim.min!, Math.round(n / dim.step!) * dim.step!));
    return (
      <div className="design-level">
        <input type="range" min={dim.min} max={dim.max} step={dim.step} value={x} aria-label={dim.name} onChange={(e) => onChange(fix(Number(e.target.value)))} />
        <input type="number" className="design-num" min={dim.min} max={dim.max} step={dim.step} value={x} aria-label={`${dim.name}, exact`}
          onChange={(e) => e.target.value !== '' && onChange(fix(Number(e.target.value)))} />
        <span className="level-val"><b>{levelText(dim, x)}</b>{was !== undefined && was !== x && <span className="muted small">now {levelText(dim, was as number)}</span>}</span>
        <span className="level-ends muted small"><span>{levelText(dim, dim.min!)}</span><span>{levelText(dim, dim.max!)}</span></span>
      </div>
    );
  }
  if (dim.kind === 'pick') {
    return (
      <div className="plan-opts pick-grid" role="radiogroup" aria-label={dim.name}>
        {dim.items!.map((it, k) => (
          <button key={it.label} role="radio" aria-checked={value === k} className={`choice ${value === k ? 'on' : ''}`} onClick={() => onChange(k)}>
            <strong>{it.label}{was === k && <span className="tag">now</span>}</strong>
            {it.note && <span className="muted small">{it.note}</span>}
          </button>
        ))}
      </div>
    );
  }
  if (dim.kind === 'multi') {
    const ids = value as number[];
    return (
      <div className="design-multi">
        {dim.items!.map((it, k) => (
          <label key={it.label} className={`design-check ${ids.includes(k) ? 'on' : ''}`}>
            <input type="checkbox" checked={ids.includes(k)} onChange={() => onChange(ids.includes(k) ? ids.filter((x) => x !== k) : [...ids, k].sort((a, b) => a - b))} />
            <span className="dc-box" aria-hidden="true" />
            <span className="dc-text"><strong>{it.label}{was !== undefined && (was as number[]).includes(k) && <span className="tag">now</span>}</strong>{it.note && <span className="muted small">{it.note}</span>}</span>
          </label>
        ))}
      </div>
    );
  }
  // Where: a tile per district, sized by its people; pick any, or every one.
  const ids = value as number[];
  const all = !ids.length;
  const toggle = (k: number) => {
    const cur = all ? place.districts.map((_, j) => j) : ids;
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k].sort((a, b) => a - b);
    onChange(next.length === place.districts.length ? [] : next.length ? next : cur);
  };
  const busiest = place.districts.map((d, k) => ({ k, b: (d.skew.business ?? 1) * (d.skew.young ?? 1) })).sort((a, b) => b.b - a.b);
  const commercial = busiest.filter((x) => x.b > 1.2).map((x) => x.k);
  const share = whereShare(place, dim, ids);
  return (
    <div className="design-where">
      <div className="where-tiles" role="group" aria-label={`Choose ${unitName(place)}s`}>
        {place.districts.map((d, k) => {
          const inIt = all || ids.includes(k);
          return (
            <button key={d.id} className={`where-tile ${inIt ? 'on' : ''}`} style={{ flexGrow: d.weight * 10 }} aria-pressed={inIt} onClick={() => toggle(k)}>
              <b>{d.name}</b>
              <span className="small muted">{Math.round(d.weight * 100)}% of people{(d.skew.business ?? 1) > 1.2 ? ' · shops and offices' : ''}</span>
            </button>
          );
        })}
      </div>
      <div className="small where-presets">
        <button className="link" onClick={() => onChange([])}>Every {unitName(place)}</button>
        {commercial.length > 0 && commercial.length < place.districts.length && (
          <>
            <button className="link" onClick={() => onChange(commercial.sort((a, b) => a - b))}>Business districts only</button>
            <button className="link" onClick={() => onChange(place.districts.map((_, k) => k).filter((k) => !commercial.includes(k)))}>Residential only</button>
          </>
        )}
        <span className="muted">{all ? 'Everywhere' : `${ids.length} of ${place.districts.length}`} · {Math.round(share * 100)}% of {dim.by === 'business' ? 'the business' : 'the people'}</span>
      </div>
    </div>
  );
}
