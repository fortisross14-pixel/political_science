import { ISSUES } from '../../data/watertown';
import { playerWard } from '../../engine/sim';
import type { GameState } from '../../engine/types';
import { Sparkline } from '../bits';

export function WardView({ state }: { state: GameState }) {
  const w = playerWard(state);
  const issues = ISSUES.slice().sort((a, b) => w.salience[b.id] - w.salience[a.id]);
  return (
    <div className="two">
      <section className="panel">
        <div className="eyebrow">Your ward · pop. {w.population.toLocaleString()}</div>
        <h2>{w.name}</h2>
        <p className="lead">{w.blurb}</p>
        <h3>Approval, week by week</h3>
        <Sparkline points={state.history.map((h) => h.approval)} height={90} />
        <div className="kv">
          <div><span>Today</span><b>{state.stats.approval.toFixed(0)}%</b></div>
          <div><span>Your record</span><b>{state.record >= 0 ? '+' : ''}{state.record.toFixed(1)}</b></div>
        </div>
        <p className="muted small">Your record is what voters remember: how you voted and what you did. It fades slowly.</p>
      </section>
      <section className="panel">
        <h2>What your ward wants</h2>
        {issues.map((i) => {
          const o = w.opinion[i.id];
          return (
            <div key={i.id} className="issue">
              <div className="issue-top">
                <strong>{i.name}</strong>
                <span className="muted small">cares {w.salience[i.id] >= 0.75 ? 'a lot' : w.salience[i.id] >= 0.5 ? 'some' : 'a little'}</span>
              </div>
              <div className="axis">
                <span className="small muted">{i.neg}</span>
                <div className="axis-track"><i style={{ left: `${((o + 2) / 4) * 100}%`, opacity: 0.35 + w.salience[i.id] * 0.65 }} /></div>
                <span className="small muted">{i.pos}</span>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
