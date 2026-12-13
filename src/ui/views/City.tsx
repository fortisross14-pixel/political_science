import { INDICATORS } from '../../data/watertown';
import { formatDay } from '../../engine/calendar';
import { indicator, lawContribution, pendingEffects } from '../../engine/sim';
import { DEPTS } from '../../data/cityhall';
import { deptTarget, finances } from '../../engine/mayor';
import { projectDef } from '../../data/projects';
import type { GameState } from '../../engine/types';

export function CityView({ state }: { state: GameState }) {
  const effects = pendingEffects(state).sort((a, b) => a.landed - b.landed || a.fullDay - b.fullDay);
  return (
    <div className="city">
      <section className="panel">
        <div className="eyebrow">City of Watertown · {state.cityHall ? `Mayor ${state.player.name}` : state.mayor.name}</div>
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
                <div className="muted small">
                  {state.cityHall ? (() => {
                    const d = DEPTS.find((x) => x.indicator === i.id)!;
                    const t = deptTarget(state, d.id) + laws;
                    return <>Heading to <b className={t > v + 1 ? 'good-text' : t < v - 1 ? 'bad-text' : ''}>{t.toFixed(0)}</b> · {d.name}</>;
                  })() : laws ? `Laws so far: ${laws > 0 ? '+' : ''}${laws.toFixed(1)}` : i.line}
                </div>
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
      {state.cityHall && <Finances state={state} />}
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

function Finances({ state }: { state: GameState }) {
  const f = finances(state);
  const ch = state.cityHall!;
  const m = (k: number) => `$${(k / 1000).toFixed(2)}M`;
  const rows: [string, number][] = [
    ['Property tax', f.property],
    ['Sales tax', f.sales],
    ['State aid', f.aid],
    ['Fees', f.fees],
  ];
  const out: [string, number][] = [
    ...DEPTS.map((d) => [d.name, ch.depts[d.id].funding] as [string, number]),
    ['Pensions, debt, insurance', f.fixed + f.debt],
    ['Laws you have passed', f.lawCost],
  ];
  const max = Math.max(f.revenue, f.spending);
  return (
    <section className="panel">
      <div className="eyebrow">Property tax {ch.taxRate.toFixed(2)} mills{ch.vetoes ? ` · ${ch.vetoes} veto${ch.vetoes > 1 ? 'es' : ''}` : ''}</div>
      <h2>The money</h2>
      <div className="fin">
        <div>
          <div className="fin-head"><span>Coming in</span><b>{m(f.revenue)}</b></div>
          {rows.map(([k, v]) => <div key={k} className="fin-row"><span>{k}</span><span>{m(v)}</span><i style={{ width: `${(v / max) * 100}%` }} /></div>)}
        </div>
        <div>
          <div className="fin-head"><span>Going out</span><b>{m(f.spending)}</b></div>
          {out.map(([k, v]) => <div key={k} className="fin-row out"><span>{k}</span><span>{m(v)}</span><i style={{ width: `${(v / max) * 100}%` }} /></div>)}
        </div>
      </div>
      <p className={`lead ${f.balance >= 0 ? 'good-text' : 'bad-text'}`}>{f.balance >= 0 ? 'Surplus' : 'Deficit'} of {m(Math.abs(f.balance))} a year · reserve {m(state.city.reserve)}</p>
    </section>
  );
}
