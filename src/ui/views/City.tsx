// How the place is doing: services, housing, money.
import { placeOf } from '../../engine/core';
import type { GameState } from '../../engine/types';
import { INDICATOR_IDS, INDICATORS } from '../../world/groups';
import { drivers, finances, FUND_IDS, fundNames, housingRates, rentIndex, targets } from '../../world/model';
import { isState, stateDef } from '../../world/places';
import { money, signed } from '../bits';

export function CityView({ state }: { state: GameState }) {
  const place = placeOf(state);
  const city = state.city;
  const drv = drivers(city.settings);
  const T = targets(place, city, drv, { trust: (state.stats.integrity - 60) * 0.2 - state.politics.anger * 0.15 });
  const h = housingRates(place, city, drv);
  const f = finances(place, city, drv);
  const rent = rentIndex(city, drv);
  const gap = h.demandGrowth - h.net;
  const reading = gap > 0.008 ? 'More people want in than homes are being built: prices are climbing.' : gap < -0.008 ? 'Homes are being added faster than demand: prices are easing.' : 'Demand and building are roughly in step: prices are steady.';
  const max = Math.max(f.revenue, f.spending);
  const st = isState(place);
  const inRows: [string, number][] = [[st ? 'Income tax' : 'Property tax', st ? f.income : f.property], ['Sales tax', f.sales], [st ? 'Corporate tax' : 'Business tax', f.business], [st ? 'Federal aid' : `State aid (${stateDef(place.state).name})`, f.aid], [st ? 'Gas tax, gambling, other' : 'Fees and other', f.other]];
  const outRows: [string, number][] = [...FUND_IDS.map((id) => [fundNames(place)[id], f.depts[id]] as [string, number]), ['Policy programs', f.policies], ['Pensions, insurance, debt', f.fixed + f.debt]];

  return (
    <div className="city">
      <section className="panel">
        <div className="eyebrow">{st ? place.name : `${place.name}, ${stateDef(place.state).name}`} · {place.archetype} · {Math.round(city.pop).toLocaleString()} people</div>
        <h2>How the place is doing</h2>
        <div className="indicators">
          {INDICATOR_IDS.map((i) => {
            const v = city.ind[i];
            const t = T[i];
            return (
              <div key={i} className="ind" title={INDICATORS[i].line}>
                <div className="ind-name">{INDICATORS[i].name}</div>
                <div className={`ind-value ${v >= 60 ? 'good' : v < 40 ? 'bad' : ''}`}>{v.toFixed(0)}</div>
                <div className="meter"><i style={{ width: `${v}%` }} /></div>
                <div className="muted small">
                  {Math.abs(t - v) < 1.5 ? 'Holding steady' : <>Heading to <b className={t > v ? 'good-text' : 'bad-text'}>{t.toFixed(0)}</b> {t > v ? '▲' : '▼'}</>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="two">
        <section className="panel">
          <h2>Housing</h2>
          <p className="lead">{reading}</p>
          <div className="tiles">
            <Tile label="Home prices" value={city.price.toFixed(0)} sub={`${signed(city.price - place.price, 0)} since you started · 100 is affordable`} tone={city.price > 140 ? 'bad' : undefined} />
            <Tile label="Demand" value={`${signed(h.demandGrowth * 100, 1)}%`} sub="a year" />
            <Tile label="Homes built" value={`${signed(h.net * 100, 1)}%`} sub="a year, net" />
            <Tile label="Rent pressure" value={rent.toFixed(0)} sub={drv.rentCap ? 'held down by rent rules' : 'follows prices'} tone={rent > 140 ? 'bad' : undefined} />
            <Tile label="Displacement" value={city.displacement.toFixed(0)} sub={city.displacement > 30 ? 'working families are leaving' : 'few are pushed out'} tone={city.displacement > 30 ? 'bad' : undefined} />
            <Tile label="Homelessness" value={city.homeless.toFixed(0)} sub={`${signed(city.homeless - place.homeless, 0)} since you started`} tone={city.homeless > 30 ? 'bad' : undefined} />
          </div>
        </section>

        <section className="panel">
          <div className="eyebrow">Reserve {money(city.reserve)}</div>
          <h2 className={f.balance >= 0 ? 'good-text' : 'bad-text'}>{f.balance >= 0 ? 'Surplus' : 'Deficit'} of {money(Math.abs(f.balance))} a year</h2>
          <div className="fin">
            <div>
              <div className="fin-head"><span>Coming in</span><b>{money(f.revenue)}</b></div>
              {inRows.filter(([, v]) => v > 0).map(([k, v]) => <div key={k} className="fin-row"><span>{k}</span><span>{money(v)}</span><i style={{ width: `${(v / max) * 100}%` }} /></div>)}
            </div>
            <div>
              <div className="fin-head"><span>Going out</span><b>{money(f.spending)}</b></div>
              {outRows.filter(([, v]) => v > 0).map(([k, v]) => <div key={k} className="fin-row out"><span>{k}</span><span>{money(v)}</span><i style={{ width: `${(v / max) * 100}%` }} /></div>)}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: 'bad' | 'good' }) {
  return (
    <div className="tile">
      <div className="ind-name">{label}</div>
      <div className={`tile-value ${tone ?? ''}`}>{value}</div>
      <div className="muted small">{sub}</div>
    </div>
  );
}
