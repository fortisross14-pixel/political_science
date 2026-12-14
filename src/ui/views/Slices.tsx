// Slice and dice who lives here: pick a district (or everyone), split by one breakdown and
// optionally a second (or by district), and see how many people and how many approve of you.
import { useMemo, useState } from 'react';
import { districtApproval, placeOf } from '../../engine/core';
import { slices, yourLean } from '../../engine/segments';
import { stanceWord } from '../../engine/card';
import type { GameState } from '../../engine/types';
import { DIMS, peopleOf, type DimId } from '../../world/people';
import { cap, unitName } from '../../world/places';
import { Bar, pct } from '../bits';

/** 67,000 · 1.2M */
export const people = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}k` : n.toLocaleString('en-US'));
const tint = (a: number) => `color-mix(in srgb, ${a >= 50 ? 'var(--good)' : 'var(--bad)'} ${Math.round(Math.min(40, Math.abs(a - 50) * 2.2))}%, var(--panel))`;
const short = (name: string) => name.replace('University: ', 'Univ. ').replace('Couples and singles, no children', 'No children').replace('Families with children', 'With children').replace('High school or less', 'High school').replace('Trade or technical', 'Trade');

type Then = DimId | 'district' | '';

export function Slices({ state, sel, onPick }: { state: GameState; sel?: string; onPick: (id?: string) => void }) {
  const place = placeOf(state);
  const unit = unitName(place);
  const [by, setBy] = useState<DimId>('belief');
  const [then, setThen] = useState<Then>('');
  const second: Then = then === by || (then === 'district' && sel) ? '' : then;
  const dimA = DIMS.find((d) => d.id === by)!;
  const dimB = second && second !== 'district' ? DIMS.find((d) => d.id === second)! : undefined;

  const rows = useMemo(() => slices(state, [by], sel), [state, by, sel]);
  const grid = useMemo(() => (dimB ? slices(state, [by, dimB.id], sel) : undefined), [state, by, dimB, sel]);
  const byDistrict = useMemo(() => (second === 'district' ? place.districts.map((d) => ({ d, rows: slices(state, [by], d.id) })) : undefined), [state, by, second, place]);
  const total = sel ? peopleOf(place, state.city, sel).pop : place.districts.reduce((a, d) => a + peopleOf(place, state.city, d.id).pop, 0);
  const overall = sel ? districtApproval(state, sel) : rows.reduce((a, r) => a + r.pop * r.approval, 0) / (total || 1);

  // Worth winning over: big slices that are close to the line, everywhere you govern.
  const targets = useMemo(() => {
    const all = place.districts.flatMap((d) => slices(state, [by, by === 'income' ? 'belief' : 'income'], d.id).map((r) => ({ ...r, d })));
    return all.filter((r) => (!sel || r.d.id === sel) && r.approval >= 35 && r.approval <= 55).sort((a, b) => b.pop - a.pop).slice(0, 4);
  }, [state, by, sel, place]);

  return (
    <section className="panel slices">
      <div className="eyebrow">You stand {stanceWord(yourLean(state)).toLowerCase()}: conservatives and liberals take that differently</div>
      <h2>Who approves of you</h2>
      <div className="slice-controls">
        <label className="slice-where">
          <span className="muted small">Where</span>
          <select value={sel ?? ''} onChange={(e) => onPick(e.target.value || undefined)}>
            <option value="">All of {place.name}</option>
            {place.districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <div>
          <span className="muted small">Split by</span>
          <div className="chips" role="group" aria-label="Split by">
            {DIMS.map((d) => <button key={d.id} className={`opt mini ${by === d.id ? 'cur' : ''}`} onClick={() => setBy(d.id)}>{d.name}</button>)}
          </div>
        </div>
        <div>
          <span className="muted small">Then by</span>
          <div className="chips" role="group" aria-label="Then by">
            <button className={`opt mini ${!second ? 'cur' : ''}`} onClick={() => setThen('')}>Nothing</button>
            {DIMS.filter((d) => d.id !== by).map((d) => <button key={d.id} className={`opt mini ${second === d.id ? 'cur' : ''}`} onClick={() => setThen(d.id)}>{d.name}</button>)}
            {!sel && <button className={`opt mini ${second === 'district' ? 'cur' : ''}`} onClick={() => setThen('district')}>{cap(unit)}</button>}
          </div>
        </div>
      </div>

      <p className="muted small">{sel ? place.districts.find((d) => d.id === sel)!.name : `All of ${place.name}`}: <b>{people(total)}</b> people, <b>{overall.toFixed(0)}%</b> approve of you.</p>

      {!second && (
        <div className="slice-rows">
          <div className="slice-row head muted small"><span /><span>People</span><span className="slice-share" /><span>Approve</span></div>
          {rows.map((r) => (
            <div key={r.at.join()} className="slice-row">
              <strong>{r.names[0]}</strong>
              <span className="slice-size"><b>{people(r.pop)}</b> <span className="muted">{pct(r.share)}</span></span>
              <div className="slice-share"><Bar value={r.share} /></div>
              <span className="slice-appr" style={{ background: tint(r.approval) }}>{r.approval.toFixed(0)}%</span>
            </div>
          ))}
        </div>
      )}

      {dimB && grid && (
        <div className="slice-grid-wrap">
          <table className="slice-grid">
            <thead>
              <tr><th />{dimB.segs.map((s) => <th key={s.id}>{short(s.name)}</th>)}</tr>
            </thead>
            <tbody>
              {dimA.segs.map((a, i) => (
                <tr key={a.id}>
                  <th>{short(a.name)}</th>
                  {dimB.segs.map((_, j) => {
                    const c = grid.find((x) => x.at[0] === i && x.at[1] === j)!;
                    return (
                      <td key={j} style={{ background: c.pop ? tint(c.approval) : undefined }}>
                        {c.pop ? <><b>{c.approval.toFixed(0)}%</b><span>{people(c.pop)}</span></> : <span className="muted">none</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {byDistrict && (
        <div className="slice-grid-wrap">
          <table className="slice-grid">
            <thead>
              <tr><th />{dimA.segs.map((s) => <th key={s.id}>{short(s.name)}</th>)}</tr>
            </thead>
            <tbody>
              {byDistrict.map(({ d, rows: rs }) => (
                <tr key={d.id}>
                  <th><button className="link" onClick={() => onPick(d.id)}>{d.name}</button></th>
                  {rs.map((c) => (
                    <td key={c.at.join()} style={{ background: tint(c.approval) }}><b>{c.approval.toFixed(0)}%</b><span>{people(c.pop)}</span></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(dimB || byDistrict) && <p className="muted small">Each square: share who approve of you, and how many people.</p>}

      {targets.length > 0 && (
        <>
          <h3>Worth winning over</h3>
          <p className="muted small">The biggest groups sitting between 35% and 55%: a little for them goes a long way.</p>
          <div className="targets">
            {targets.map((t) => (
              <div key={`${t.d.id}${t.at.join()}`} className="target">
                <strong>{t.names.join(' · ')}</strong>
                <span className="muted small">{t.d.name}</span>
                <span><b>{people(t.pop)}</b> people · <b>{t.approval.toFixed(0)}%</b> approve</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
