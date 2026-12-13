// Who lives here: the six groups and the districts.
import { formatDay } from '../../engine/calendar';
import { districtApproval, electorate, placeOf } from '../../engine/core';
import { requestWho } from '../../engine/sim';
import { cap, isNation, placeDef, unitName } from '../../world/places';
import type { GameState } from '../../engine/types';
import { GROUP_IDS, GROUPS, INDICATORS } from '../../world/groups';
import { districtShares, shares } from '../../world/model';
import { askLabel } from '../../world/politics';
import type { IndicatorId } from '../../world/types';
import { Bar, pct, signed, Sparkline } from '../bits';

export function PeopleView({ state }: { state: GameState }) {
  const place = placeOf(state);
  const city = state.city;
  const sh = shares(place, city);
  const mine = electorate(state);
  const pol = state.politics;
  return (
    <div className="people">
      <section className="panel">
        <div className="eyebrow">{state.seat === 'mayor' ? `Everyone in ${place.name}` : `All of ${place.name}; your ${unitName(place)}’s mix is in the last column`}</div>
        <h2>Six groups</h2>
        <table className="tbl people-tbl">
          <thead>
            <tr><th>Group</th><th>Share</th><th>Mood</th><th>Approve of you</th><th>Care most about</th>{state.seat === 'council' && <th>Your {unitName(place)}</th>}</tr>
          </thead>
          <tbody>
            {GROUP_IDS.map((g) => {
              const G = GROUPS[g];
              const d = (sh[g] - place.shares[g]) * 100;
              const cares = Object.entries(G.care).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i]) => INDICATORS[i as IndicatorId].name.toLowerCase());
              return (
                <tr key={g}>
                  <td><strong>{G.name}</strong><div className="muted small">{G.line}</div></td>
                  <td className="nowrap">{pct(sh[g])} {Math.abs(d) >= 0.3 && <span className={`small ${d > 0 ? 'good-text' : 'bad-text'}`}>{signed(d, 1)}</span>}</td>
                  <td><Meter v={city.mood[g]} /></td>
                  <td><Meter v={pol.approval[g]} /></td>
                  <td className="muted small">{cares.join(', ')}</td>
                  {state.seat === 'council' && <td>{pct(mine[g])}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="two">
        <section className="panel">
          <h2>{cap(unitName(place))}s</h2>
          <table className="tbl">
            <thead><tr><th>{cap(unitName(place))}</th><th>Mostly</th><th>Approval</th><th>Know you</th></tr></thead>
            <tbody>
              {place.districts.map((d) => {
                const ds = districtShares(place, city, d.id);
                const top = GROUP_IDS.slice().sort((a, b) => ds[b] - ds[a]).slice(0, 2).map((g) => GROUPS[g].short.toLowerCase());
                return (
                  <tr key={d.id} className={d.id === state.player.districtId && state.seat === 'council' ? 'home-row' : ''}>
                    <td><strong>{d.name}</strong>{d.id === state.player.districtId && state.seat === 'council' && <span className="tag gold"> yours</span>}</td>
                    <td className="muted small">{top.join(', ')}{isNation(place) ? ` · ${d.ev} electoral votes` : d.town ? ` · ${placeDef(d.town).name}` : ''}</td>
                    <td><Meter v={districtApproval(state, d.id)} /></td>
                    <td>{pct(state.opinion[d.id]!.rec)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>What they are asking for</h2>
          {!pol.requests.length && <p className="muted">Nobody is asking for anything right now.</p>}
          {pol.requests.map((r) => (
            <div key={r.id} className="past">
              <strong>{requestWho(state, r)}</strong>
              <span>{askLabel(r.leverId, r.from, r.to)}</span>
              <span className="muted small">until {formatDay(r.deadline, false)}</span>
            </div>
          ))}
          <h3>Your approval, week by week</h3>
          <Sparkline points={state.history.map((h) => h.approval)} height={80} />
        </section>
      </div>
    </div>
  );
}

function Meter({ v }: { v: number }) {
  return (
    <div className="meter-row">
      <Bar value={v / 100} tone="auto" />
      <span>{v.toFixed(0)}%</span>
    </div>
  );
}
