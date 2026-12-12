import { INDICATORS } from '../../data/watertown';
import { formatDay } from '../../engine/calendar';
import { indicator, lawContribution, pendingEffects } from '../../engine/sim';
import { projectDef } from '../../data/projects';
import type { GameState } from '../../engine/types';

export function CityView({ state }: { state: GameState }) {
  const effects = pendingEffects(state).sort((a, b) => a.landed - b.landed || a.fullDay - b.fullDay);
  return (
    <div className="city">
      <section className="panel">
        <div className="eyebrow">City of Watertown · {state.mayor.name}</div>
        <h2>How the city is doing</h2>
        <div className="indicators">
          {INDICATORS.map((i) => {
            const v = indicator(state, i.id);
            const laws = lawContribution(state, i.id);
            return (
              <div key={i.id} className="ind">
                <div className="ind-name">{i.name}</div>
                <div className={`ind-value ${v >= 55 ? 'good' : v < 45 ? 'bad' : ''}`}>{v.toFixed(0)}</div>
                <div className="meter"><i style={{ width: `${v}%` }} /></div>
                <div className="muted small">{laws ? `Laws so far: ${laws > 0 ? '+' : ''}${laws.toFixed(1)}` : i.line}</div>
              </div>
            );
          })}
          <div className="ind">
            <div className="ind-name">Reserve</div>
            <div className={`ind-value ${state.city.reserve < 1000 ? 'bad' : ''}`}>${(state.city.reserve / 1000).toFixed(2)}M</div>
            <div className="muted small">Rainy-day fund. Laws cost money every year.</div>
          </div>
        </div>
      </section>
      {state.projects.length > 0 && (
        <section className="panel">
          <h2>Ward projects</h2>
          {state.projects.map((p, i) => (
            <div key={i} className="past">
              <span className={`tag ${p.done ? 'good' : 'gold'}`}>{p.done ? 'Open' : 'Building'}</span>
              <strong>{projectDef(p.id).name}</strong>
              <span className="muted small">{p.done ? `opened ${formatDay(p.opens, false)}` : `opens ${formatDay(p.opens)}`}</span>
            </div>
          ))}
        </section>
      )}
      <section className="panel">
        <h2>Laws at work</h2>
        <p className="muted small">Laws take time. Each bar shows how much of the effect has landed.</p>
        {!effects.length && <p className="muted">No laws passed yet.</p>}
        {effects.map((e, i) => (
          <div key={i} className="pipe">
            <div className="pipe-top">
              <strong>{e.title}</strong>
              <span className={`chip ${e.delta > 0 ? 'up' : 'down'}`}>{INDICATORS.find((x) => x.id === e.indicator)!.name} {e.delta > 0 ? '+' : '−'}{Math.abs(e.delta)}</span>
              <span className="muted small">{e.landed >= 1 ? 'Fully landed' : e.landed > 0 ? `Full by ${formatDay(e.fullDay, false)}` : `Starts ${formatDay(e.startDay)}`}</span>
            </div>
            <div className="meter"><i style={{ width: `${e.landed * 100}%` }} /></div>
          </div>
        ))}
      </section>
    </div>
  );
}
