// What only a governor or a president answers for: the headline numbers, how they have moved
// since the oath, the wars, and the term year by year.
import { useState } from 'react';
import { formatDay, ymd } from '../../engine/calendar';
import { placeOf } from '../../engine/core';
import { numberRows } from '../../engine/numbers';
import type { GameState } from '../../engine/types';
import { authorizeChance, isCommander, LEVEL_NAMES, orderCost, orderError, settleChance, warOrder, type War, type WarOrder } from '../../engine/wars';
import { macroRanks, macrosFor } from '../../world/macro';
import { isNation, tierOf } from '../../world/places';
import { rivalsOf } from '../../world/rivals';
import { play } from '../audio';
import { money } from '../bits';
import type { Update } from '../Game';
import { TrendChart } from '../TrendChart';

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** A small line of the last months, with no axes: the tile next to it carries the number. */
function Spark({ values, good }: { values: number[]; good?: boolean }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 78 + 1},${22 - ((v - lo) / span) * 20}`).join(' ');
  return (
    <svg className={`spark ${good === undefined ? '' : good ? 'good' : 'bad'}`} viewBox="0 0 80 24" aria-hidden="true">
      <polyline points={pts} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function NumbersPanel({ state }: { state: GameState }) {
  const place = placeOf(state);
  const rows = numberRows(state);
  const [sel, setSel] = useState(rows[0]?.def.id);
  if (!rows.length) return null;
  const nation = isNation(place);
  const ranks = nation ? {} : macroRanks(place, state.city, rivalsOf(place));
  const trail = state.trail ?? [];
  const series = (id: string) => trail.filter((t) => t.macro?.[id] !== undefined).map((t) => ({ day: t.day, v: t.macro![id]! }));
  const cur = rows.find((r) => r.def.id === sel) ?? rows[0]!;
  const since = state.career.base ? formatDay(state.career.base.day, false) : 'the start';
  const boss = state.seat === 'mayor';
  const cycle = state.city.cycle ?? 0;
  return (
    <section className="panel numbers">
      <div className="eyebrow">{nation ? 'The nation’s numbers' : 'The state’s numbers'} · {cycle > 0.35 ? 'the economy is booming' : cycle < -0.45 ? 'the economy is in a slump' : 'the economy is steady'}</div>
      <h2>{boss ? `What ${nation ? 'the presidency' : 'the governorship'} is judged on` : `What ${nation ? 'the president' : 'the governor'} is judged on`}</h2>
      <p className="muted small">
        {nation ? 'No mayor or governor moves these.' : 'No mayor moves these, and Washington moves them only from afar.'} Each follows the measures in force and the business cycle; changes are counted from {since}
        {boss ? ', the day you took the oath' : ''}.
      </p>
      <div className="num-tiles" style={{ gridTemplateColumns: `repeat(${rows.length === 5 ? 5 : 4}, 1fr)` }}>
        {rows.map((r) => {
          const d = r.now - r.start;
          const plain = r.def.id === 'credit';
          const rank = ranks[r.def.id];
          return (
            <button key={r.def.id} className={`num-tile${sel === r.def.id ? ' on' : ''}`} onClick={() => setSel(r.def.id)} title={r.def.line}>
              <span className="ind-name">{r.def.name}</span>
              <span className="num-main">
                <span className="tile-value">{r.def.fmt(r.now)}</span>
                <Spark values={series(r.def.id).slice(-18).map((p) => p.v)} good={r.good ? true : r.bad ? false : undefined} />
              </span>
              <span className={`small ${r.good ? 'good-text' : r.bad ? 'bad-text' : 'muted'}`}>
                {plain ? (r.def.fmt(r.start) === r.def.fmt(r.now) ? 'unchanged' : `was ${r.def.fmt(r.start)}`) : Math.abs(d) < 0.05 ? 'unchanged' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(Math.abs(d) >= 10 ? 0 : 1)} since ${boss ? 'the oath' : 'the term began'}`}
              </span>
              {rank && <span className="small muted">{ordinal(rank.rank)} of {rank.of} states</span>}
            </button>
          );
        })}
      </div>
      <div className="num-detail">
        <div>
          <strong>{cur.def.name}</strong>
          <p className="muted small">{cur.def.line} {cur.def.better === 'up' ? 'Higher is better.' : 'Lower is better.'}</p>
        </div>
        <TrendChart points={series(cur.def.id)} height={130} label={cur.def.name} />
      </div>
    </section>
  );
}

/** The term so far, one row a year. */
export function TermTable({ state }: { state: GameState }) {
  const place = placeOf(state);
  const defs = macrosFor(tierOf(place));
  const base = state.career.base;
  if (!defs.length || !base?.macro || !state.city.macro) return null;
  const years = state.career.years ?? [];
  const rows: { label: string; macro: Record<string, number>; approval?: number }[] = [
    { label: `Oath, ${ymd(base.day).y}`, macro: base.macro },
    ...years.map((y) => ({ label: `End of ${y.year}`, macro: y.macro, approval: y.approval })),
    { label: 'Today', macro: state.city.macro, approval: state.stats.approval },
  ];
  return (
    <section className="panel term-table">
      <div className="eyebrow">Your {isNation(place) ? 'presidency' : 'term'} in numbers</div>
      <h2>Year by year</h2>
      <table className="tbl">
        <thead><tr><th />{defs.map((d) => <th key={d.id}>{d.name}</th>)}<th>Approval</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.label} className={i === rows.length - 1 ? 'today' : ''}>
              <td><strong>{r.label}</strong></td>
              {defs.map((d) => {
                const v = r.macro[d.id];
                const first = rows[0]!.macro[d.id];
                const gain = v === undefined || first === undefined || i === 0 ? 0 : (d.better === 'up' ? 1 : -1) * (v - first) * d.weight;
                return <td key={d.id} className={gain > 1.5 ? 'good-text' : gain < -1.5 ? 'bad-text' : ''}>{v === undefined ? '·' : d.fmt(v)}</td>;
              })}
              <td>{r.approval === undefined ? '·' : `${r.approval.toFixed(0)}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Green is better than the day you took the oath, red is worse. Historians read this table, not your speeches.</p>
    </section>
  );
}

const howItGoes = (w: War) => (w.progress >= 75 ? 'Close to victory' : w.progress >= 58 ? 'Going well' : w.progress >= 42 ? 'Stalemate' : w.progress >= 25 ? 'Going badly' : 'Close to defeat');

/** War and peace: only the president has this page. */
export function WorldTab({ state, update }: { state: GameState; update: Update }) {
  const world = state.world;
  const city = state.city;
  const commander = isCommander(state);
  const months = (w: War) => Math.max(1, Math.round((state.day - w.started) / 30));
  const order = (w: War, o: WarOrder, label: string, hint: string) => {
    const err = orderError(state, w.id, o);
    return (
      <button key={o} className={`btn small${o === 'withdraw' ? ' ghost' : ''}`} disabled={!!err} title={err ?? `${hint} · ${orderCost(o)} political capital`} onClick={() => { play('stamp'); update(warOrder(state, w.id, o)); }}>
        {label}
      </button>
    );
  };
  return (
    <div className="world">
      <section className="panel">
        <div className="eyebrow">Commander in chief</div>
        <h2>{world?.wars.length ? (world.wars.length > 1 ? 'The country is fighting two wars' : 'The country is at war') : 'The country is at peace'}</h2>
        <p className="muted small">Crises abroad come to you and nobody else. They come sooner when the country looks weak: low standing in the world, or forces that are run down or stretched.</p>
        <div className="tiles">
          <div className="tile"><div className="ind-name">World standing</div><div className="tile-value">{city.ind.standing.toFixed(0)}</div><div className="muted small">of 100 · alliances, trust, respect</div></div>
          <div className="tile"><div className="ind-name">Military strength</div><div className="tile-value">{(city.macro?.military ?? 70).toFixed(0)}</div><div className="muted small">of 100 · follows defense funding and what you build</div></div>
          <div className="tile"><div className="ind-name">Forces committed</div><div className={`tile-value ${(city.strain ?? 0) >= 2 ? 'bad' : ''}`}>{(city.strain ?? 0) >= 2 ? 'Stretched' : (city.strain ?? 0) > 0 ? 'Engaged' : 'At home'}</div><div className="muted small">a second war would stretch them further</div></div>
          <div className="tile"><div className="ind-name">Crises you stayed out of</div><div className="tile-value">{world?.avoided ?? 0}</div><div className="muted small">each cost standing, and no lives</div></div>
        </div>
      </section>

      {(world?.wars ?? []).map((w) => (
        <section key={w.id} className="panel war">
          <div className="eyebrow">Against {w.foe} · since {formatDay(w.started, false)} · {months(w)} month{months(w) > 1 ? 's' : ''}{w.authorized ? ' · authorized by Congress' : ' · on your authority alone'}</div>
          <h2>{w.name[0]!.toUpperCase() + w.name.slice(1)}</h2>
          <div className="war-grid">
            <div>
              <div className="war-row"><span>How it is going</span><b>{howItGoes(w)}</b></div>
              <div className="war-track" title="Left is defeat, right is victory"><i style={{ width: `${w.progress}%` }} /><span className="war-mid" /></div>
              <div className="war-row"><span>Public support</span><b className={w.support < 35 ? 'bad-text' : w.support > 60 ? 'good-text' : ''}>{w.support.toFixed(0)}%</b></div>
              <div className="meter"><i style={{ width: `${w.support}%` }} /></div>
            </div>
            <div className="tiles war-tiles">
              <div className="tile"><div className="ind-name">Commitment</div><div className="tile-value small-value">{LEVEL_NAMES[w.level]}</div></div>
              <div className="tile"><div className="ind-name">Americans killed</div><div className={`tile-value ${w.casualties > 1000 ? 'bad' : ''}`}>{Math.round(w.casualties).toLocaleString()}</div></div>
              <div className="tile"><div className="ind-name">Spent so far</div><div className="tile-value">{money(w.cost)}</div></div>
            </div>
          </div>
          {commander && (
            <div className="war-orders">
              {order(w, 'escalate', w.level === 2 ? 'Send ground troops' : 'Escalate', w.level === 2 && !w.authorized ? 'Without a vote, Congress will be furious' : 'More force: faster progress, more deaths, more money')}
              {order(w, 'drawdown', w.level === 1 ? 'End the mission' : 'Draw down', 'Fewer deaths and less money; slower progress')}
              {order(w, 'negotiate', `Seek a settlement · ${Math.round(settleChance(state, w) * 100)}%`, 'Talks end it if the other side thinks it is losing')}
              {!w.authorized && order(w, 'authorize', `Ask Congress to authorize · ${Math.round(authorizeChance(state, w.support) * 100)}%`, 'Shared responsibility, and a calmer Congress')}
              {order(w, 'withdraw', 'Withdraw', 'It ends today. How people take it depends on whether they still believed in it')}
            </div>
          )}
        </section>
      ))}

      {!!world?.past.length && (
        <section className="panel">
          <h2>Wars behind you</h2>
          <table className="tbl">
            <thead><tr><th>War</th><th>Years</th><th>How it ended</th><th>Americans killed</th><th>Cost</th></tr></thead>
            <tbody>
              {world.past.map((p) => (
                <tr key={p.name + p.started}>
                  <td><strong>{p.name[0]!.toUpperCase() + p.name.slice(1)}</strong></td>
                  <td>{ymd(p.started).y}–{ymd(p.ended).y}</td>
                  <td className={p.outcome === 'won' ? 'good-text' : p.outcome === 'lost' ? 'bad-text' : ''}>{{ won: 'Victory', settled: 'A settlement', withdrew: 'Withdrawal', lost: 'Defeat' }[p.outcome]}</td>
                  <td>{p.casualties.toLocaleString()}</td>
                  <td>{money(p.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
