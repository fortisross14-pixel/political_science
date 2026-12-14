// The two things to know before putting a measure forward, at a glance: what it will likely cost
// (a range, never one number) and who it pleases and angers most (the biggest movers, with size).
import { topBackers, type Backer } from '../engine/segments';
import type { CostRange } from '../engine/budgetRisk';
import type { Forecast } from '../engine/impact';
import type { GameState } from '../engine/types';
import { money } from './bits';
import { Arrows } from './DistrictArrows';

const people = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n / 10) * 10}`);

/** "$1.2M–$1.6M a year · $400k–$600k to set up", or what it raises. */
export function CostBox({ r, revised }: { r: CostRange; revised?: number }) {
  const spends = r.year < -0.5;
  const raises = r.year > 0.5;
  const setup = r.setup > 0.5;
  if (!spends && !raises && !setup) return <div className="cost-box quiet"><span className="cost-k">Budget</span><b>No real cost</b><span className="muted small">Rules and paperwork only.</span></div>;
  const yr = (a: number, b: number) => `${money(Math.abs(a))}–${money(Math.abs(b))}`;
  return (
    <div className={`cost-box ${raises && !setup ? 'raises' : ''}`}>
      <span className="cost-k">{raises ? 'Raises' : 'Estimated cost'}</span>
      {(spends || raises) && <b>{yr(r.yearLow, r.yearHigh)} <span className="muted small">a year</span></b>}
      {setup && <b>{yr(r.setupLow, r.setupHigh)} <span className="muted small">to {spends || raises ? 'set up' : 'build or set up'}</span></b>}
      <span className="muted small">
        A first estimate: it can move while the bill is studied, and run over once it is law.
        {revised !== undefined && revised !== 1 && <b className={revised > 1 ? ' bad-text' : ' good-text'}> Revised {revised > 1 ? 'up' : 'down'} {Math.round(Math.abs(revised - 1) * 100)}% so far.</b>}
      </span>
    </div>
  );
}

function BackerRow({ b }: { b: Backer }) {
  return (
    <li className="backer">
      <Arrows x={b.effect} />
      <span className="backer-name">{b.names.join(' · ')}</span>
      <span className="backer-size muted small" title={`${Math.round(b.share * 100)}% of everyone`}>{people(b.pop)} people</span>
    </li>
  );
}

/** The three kinds of resident it pleases most and the three it angers most. */
export function Backers({ state, forecasts }: { state: GameState; forecasts: Forecast[] }) {
  const { pro, con } = topBackers(state, forecasts);
  if (!pro.length && !con.length) return <div className="backers"><p className="muted small">Nobody is moved much either way: few will notice it.</p></div>;
  return (
    <div className="backers">
      <div className="backers-col">
        <h4 className="good-text">Most for it</h4>
        {pro.length ? <ul>{pro.map((b) => <BackerRow key={b.ids.join('.')} b={b} />)}</ul> : <p className="muted small">No group gains much.</p>}
      </div>
      <div className="backers-col">
        <h4 className="bad-text">Most against it</h4>
        {con.length ? <ul>{con.map((b) => <BackerRow key={b.ids.join('.')} b={b} />)}</ul> : <p className="muted small">No group loses much.</p>}
      </div>
    </div>
  );
}
