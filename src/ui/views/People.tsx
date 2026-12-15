// Who lives here: the districts on top, and the six groups, for the whole place or one district.
import { useState } from 'react';
import { formatDay } from '../../engine/calendar';
import { districtApproval, electorate, placeOf } from '../../engine/core';
import { requestWho } from '../../engine/sim';
import { cap, isNation, placeDef, unitName } from '../../world/places';
import type { GameState } from '../../engine/types';
import { GROUP_IDS, GROUPS, INDICATORS } from '../../world/groups';
import { districtShares, shares } from '../../world/model';
import { askLabel } from '../../world/politics';
import type { GroupId, IndicatorId } from '../../world/types';
import { Bar, pct, signed, Sparkline } from '../bits';
import { postal, tilePos } from './Campaign';
import { Slices } from './Slices';
import { Hand, Map as MapIcon, MapPin, PieChart, TrendingUp, Users } from 'lucide-react';
import { Hint, PageTabs, TabBody, usePageTab } from '../kit';
import { placeMap, ShapeMap } from '../Maps';
import { approvalStyle } from '../viz';

export function PeopleView({ state }: { state: GameState }) {
  const place = placeOf(state);
  const city = state.city;
  const all = shares(place, city);
  const mine = electorate(state);
  const pol = state.politics;
  const unit = unitName(place);
  const council = state.seat === 'council';
  const home = council ? state.player.districtId : undefined;
  const [sel, setSel] = useState<string>();
  const district = place.districts.find((d) => d.id === sel);
  const here = district ? districtShares(place, city, district.id) : all;
  const weighted = (v: Record<GroupId, number>) => GROUP_IDS.reduce((a, g) => a + here[g] * v[g], 0) / GROUP_IDS.reduce((a, g) => a + here[g], 0);
  const mostly = (id: string) => {
    const ds = districtShares(place, city, id);
    return GROUP_IDS.slice().sort((a, b) => ds[b] - ds[a]).slice(0, 2).map((g) => GROUPS[g].short.toLowerCase()).join(', ');
  };
  const compact = isNation(place);
  const [tab, setTab] = usePageTab<'map' | 'slices' | 'groups' | 'asks' | 'trend'>('people', 'map');
  const map = placeMap(place.id);

  return (
    <div className="people">
      <PageTabs label="People" value={tab} onChange={setTab} tabs={[
        { id: 'map', name: `${cap(unit)}s`, icon: MapIcon },
        { id: 'slices', name: 'Who approves', icon: PieChart },
        { id: 'groups', name: 'Six groups', icon: Users },
        { id: 'asks', name: 'Asking for', icon: Hand, count: pol.requests.length || undefined },
        { id: 'trend', name: 'Trend', icon: TrendingUp },
      ]} />
      {tab !== 'map' && (
        <div className="scope-chip">
          <MapPin size={14} aria-hidden="true" /> {district ? district.name : `All of ${place.name}`}
          {district && <button className="link small" onClick={() => setSel(undefined)}>show all</button>}
        </div>
      )}
      <TabBody id={tab}>
      {tab === 'map' && (
      <section className="panel">
        <h2>Pick a {unit} to see who lives there</h2>
        {map && !compact && (
          <ShapeMap ariaLabel={`Approval by ${unit}`} className="race-map people-shape" {...map}
            fill={(id) => (place.districts.some((d) => d.id === id) ? approvalStyle(districtApproval(state, id)).background : undefined)}
            selected={sel} onSelect={(id) => setSel(sel === id ? undefined : id)}
            title={(id) => { const d = place.districts.find((x) => x.id === id); return d ? `${d.name}: ${districtApproval(state, id).toFixed(0)}% approve` : id; }}
            label={(id) => (place.districts.some((d) => d.id === id) ? `${districtApproval(state, id).toFixed(0)}%` : '')} />
        )}
        {compact ? (
          <>
            <div className="district-pick-row">
              <button className={`district-pick all ${!district ? 'on' : ''}`} onClick={() => setSel(undefined)}>
                <strong>All of {place.name}</strong>
                <span className="muted small">{state.stats.approval.toFixed(0)}% approve of you</span>
              </button>
              {district && (
                <div className="district-pick on static">
                  <strong>{district.name}</strong>
                  <span className="muted small">{districtApproval(state, district.id).toFixed(0)}% approve · {pct(state.opinion[district.id]!.rec)} know you · {district.ev} electoral votes</span>
                </div>
              )}
            </div>
            <div className="wardmap compact people-map">
              {place.districts.map((d) => {
                const a = districtApproval(state, d.id);
                return (
                  <button key={d.id} className={`wtile mini ${sel === d.id ? 'picked' : ''} ${d.id === home ? 'home' : ''}`} title={`${d.name}: ${a.toFixed(0)}% approve of you`}
                    style={{ ...tilePos(d.id), background: `color-mix(in srgb, ${a >= 50 ? 'var(--good)' : 'var(--bad)'} ${Math.round(Math.min(45, Math.abs(a - 50) * 2.5))}%, var(--panel))` }}
                    onClick={() => setSel(sel === d.id ? undefined : d.id)}>
                    <strong>{postal(d.id)}</strong>
                    <span>{a.toFixed(0)}%</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="district-picks">
            <button className={`district-pick all ${!district ? 'on' : ''}`} onClick={() => setSel(undefined)}>
              <strong>All of {place.name}</strong>
              <span className="muted small">everyone</span>
              <PickMeter v={council ? weightedApproval(state) : state.stats.approval} />
            </button>
            {place.districts.map((d) => (
              <button key={d.id} className={`district-pick ${sel === d.id ? 'on' : ''}`} onClick={() => setSel(sel === d.id ? undefined : d.id)}>
                <strong>{d.name}{d.id === home && <span className="tag gold"> yours</span>}</strong>
                <span className="muted small">{mostly(d.id)}{d.town ? ` · ${placeDef(d.town).name}` : ''}</span>
                <PickMeter v={districtApproval(state, d.id)} />
                <span className="muted small">{pct(state.opinion[d.id]!.rec)} know you</span>
              </button>
            ))}
          </div>
        )}
      </section>
      )}

      {tab === 'slices' && <Slices state={state} sel={sel} onPick={setSel} />}

      {tab === 'groups' && (
      <section className="panel">
        <div className="eyebrow">
          {district
            ? `${district.name}: ${districtApproval(state, district.id).toFixed(0)}% approve of you · ${pct(state.opinion[district.id]!.rec)} know you · mood ${weighted(city.mood).toFixed(0)}`
            : council ? `All of ${place.name}; your ${unit}’s mix is in the last column` : `Everyone in ${place.name}`}
        </div>
        <h2>Six groups{district ? ` in ${district.name}` : ''}</h2>
        <table className="tbl people-tbl">
          <thead>
            <tr>
              <th>Group</th><th>{district ? 'Share here' : 'Share'}</th>{district && <th>In all of {place.name}</th>}
              <th>Mood</th><th>Approve of you</th><th>Care most about</th>{council && !district && <th>Your {unit}</th>}
            </tr>
          </thead>
          <tbody>
            {GROUP_IDS.slice().sort((a, b) => (district ? here[b] - here[a] : 0)).map((g) => {
              const G = GROUPS[g];
              const d = (all[g] - place.shares[g]) * 100;
              const gap = (here[g] - all[g]) * 100;
              const cares = Object.entries(G.care).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i]) => INDICATORS[i as IndicatorId].name.toLowerCase());
              return (
                <tr key={g}>
                  <td><strong>{G.name}</strong><div className="muted small">{G.line}</div></td>
                  {district ? (
                    <>
                      <td className="nowrap"><b>{pct(here[g])}</b> {Math.abs(gap) >= 1 && <span className="small muted">{signed(gap, 0)} pts</span>}</td>
                      <td className="muted">{pct(all[g])}</td>
                    </>
                  ) : (
                    <td className="nowrap">{pct(all[g])} {Math.abs(d) >= 0.3 && <span className={`small ${d > 0 ? 'good-text' : 'bad-text'}`}>{signed(d, 1)}</span>}</td>
                  )}
                  <td><Meter v={city.mood[g]} /></td>
                  <td><Meter v={pol.approval[g]} /></td>
                  <td className="muted small">{cares.join(', ')}</td>
                  {council && !district && <td>{pct(mine[g])}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        {district && <Hint>Each group feels the same wherever it lives; what changes from one {unit} to the next is how many of each live there.</Hint>}
      </section>
      )}

      {tab === 'asks' && (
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
        </section>
      )}
      {tab === 'trend' && (
        <section className="panel">
          <h2>Your approval, week by week</h2>
          <Sparkline points={state.history.map((h) => h.approval)} height={120} />
        </section>
      )}
      </TabBody>
    </div>
  );
}

/** Approval across the whole place, district by district, for a legislator whose own number is only their district's. */
function weightedApproval(state: GameState): number {
  const place = placeOf(state);
  const total = place.districts.reduce((a, d) => a + d.weight, 0);
  return place.districts.reduce((a, d) => a + d.weight * districtApproval(state, d.id), 0) / total;
}

function PickMeter({ v }: { v: number }) {
  return (
    <div className="meter-row pick-meter">
      <Bar value={v / 100} tone="auto" />
      <span>{v.toFixed(0)}%</span>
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
