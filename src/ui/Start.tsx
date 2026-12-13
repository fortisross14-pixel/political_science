// Choose where to start: a town or city, a whole state, or the country; then a seat and who you are.
import { useState } from 'react';
import { newGame } from '../engine/sim';
import type { GameState, Party, Seat } from '../engine/types';
import { GROUP_IDS, GROUPS } from '../world/groups';
import { leverDef } from '../world/levers';
import { startSettings } from '../world/model';
import { isNation, isState, nationPlace, PLACES, statePlace, STATES } from '../world/places';
import type { PlaceDef } from '../world/types';

const PARTIES: { id: Party; name: string }[] = [{ id: 'D', name: 'Democrat' }, { id: 'R', name: 'Republican' }, { id: 'I', name: 'Independent' }];
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const people = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)} million` : n.toLocaleString());
const seatsOf = (p: PlaceDef) => (p.caucuses ?? p.districts).reduce((a, d) => a + (d.seats ?? 1), 0);

export function Start({ onStart }: { onStart: (s: GameState) => void }) {
  const [name, setName] = useState('');
  const [party, setParty] = useState<Party>('D');
  const [seat, setSeat] = useState<Seat>('council');
  const [stateId, setStateId] = useState('NY');
  const [placeId, setPlaceId] = useState('maple-hollow');
  const usa = nationPlace();
  const national = stateId === 'US';
  const st = STATES.find((s) => s.id === stateId);
  const whole = national ? usa : statePlace(stateId);
  const place: PlaceDef = placeId === whole.id ? whole : (PLACES.find((p) => p.id === placeId) ?? whole);
  const big = isState(place);
  const nation = isNation(place);
  const [districtId, setDistrictId] = useState(place.districts[0]!.id);
  const settings = startSettings(place);
  const top = GROUP_IDS.slice().sort((a, b) => place.shares[b] - place.shares[a]).slice(0, 3);
  const pickPlace = (p: PlaceDef) => {
    setPlaceId(p.id);
    setDistrictId(p.districts[0]!.id);
  };
  const pickState = (id: string) => {
    setStateId(id);
    pickPlace(id === 'US' ? usa : PLACES.find((p) => p.state === id)!);
  };
  const today = (ids: string[]) => ids.map((id) => `${leverDef(id).name.toLowerCase()} ${leverDef(id).options[settings[id]!]!.label.toLowerCase()}`).join(', ');
  const legSeat = nation ? 'U.S. Senator' : big ? 'State senator' : 'Council member';
  const legLine = nation
    ? 'One vote in Congress, answering to one state. Run for president in 2028.'
    : big
      ? 'One vote in the legislature. Vote on every change, sponsor your own, and run for governor in 2030.'
      : `The full career. Vote on every change, build your name, run for ${place.title.toLowerCase()} in 2028.`;
  const execLine = nation
    ? 'The top job. Every national dial, a cabinet to name, and Congress to win over.'
    : big
      ? 'Straight to running the state. The presidential race is in 2028.'
      : 'Straight to governing. Every dial is yours; the governor’s race is in 2030.';

  return (
    <div className="start">
      <header className="start-head">
        <div className="eyebrow">January 2027</div>
        <h1>Political Science</h1>
        <p>Start in a town, a state, or the White House. Own the dials. Keep the people and the lawmakers with you, and climb.</p>
      </header>

      <div className="start-cols">
        <section className="panel">
          <h2>1 · Where</h2>
          <div className="state-row">
            {STATES.map((s) => (
              <button key={s.id} className={`state-btn ${stateId === s.id ? 'on' : ''}`} onClick={() => pickState(s.id)}>
                <strong>{s.name}</strong>
                <small>{s.region}</small>
              </button>
            ))}
            <button className={`state-btn ${national ? 'on' : ''}`} onClick={() => pickState('US')}>
              <strong>The nation</strong>
              <small>Washington, D.C.</small>
            </button>
          </div>
          <div className="place-list">
            {!national && PLACES.filter((p) => p.state === stateId).map((p) => (
              <button key={p.id} className={`place-card ${placeId === p.id ? 'on' : ''}`} onClick={() => pickPlace(p)}>
                <div className="place-top">
                  <strong>{p.name}</strong>
                  <span className="stars" title={`Difficulty ${p.difficulty} of 3`}>{stars(p.difficulty)}</span>
                </div>
                <small>{p.archetype} · {people(p.pop)} people</small>
              </button>
            ))}
            <button className={`place-card whole ${big ? 'on' : ''}`} onClick={() => pickPlace(whole)}>
              <div className="place-top">
                <strong>{national ? 'The United States' : `The whole state of ${whole.name}`}</strong>
                <span className="stars" title={`Difficulty ${whole.difficulty} of 3`}>{stars(whole.difficulty)}</span>
              </div>
              <small>{whole.archetype} · {people(whole.pop)} people · {national ? 'Congress' : 'a legislature'} of {seatsOf(whole)}</small>
            </button>
          </div>
          <p className="muted small">Every start is the same career ladder: council member → mayor → governor → president.</p>
        </section>

        <section className="panel">
          <div className="eyebrow">{place.archetype}{big || !st ? '' : ` · ${st.name}`}</div>
          <h2>{nation ? 'The United States' : place.name}</h2>
          <p className="lead">{place.blurb}</p>
          <p>{place.tension}</p>
          <div className="facts">
            <div><span>Home prices</span><b>{place.price}</b><small>100 is affordable</small></div>
            <div><span>Economy</span><b>{place.ind.economy}</b><small>of 100</small></div>
            <div><span>{nation ? 'World standing' : 'Safety'}</span><b>{nation ? place.ind.standing : place.ind.safety}</b><small>of 100</small></div>
            <div><span>{nation ? 'Trust' : big ? 'Health' : 'Cohesion'}</span><b>{nation ? place.ind.trust : big ? place.ind.health : place.ind.cohesion}</b><small>of 100</small></div>
          </div>
          <p className="muted small">Mostly {top.map((g) => `${GROUPS[g].name.toLowerCase()} (${Math.round(place.shares[g] * 100)}%)`).join(', ')}.</p>
          <p className="muted small">Today: {today(nation ? ['n-income', 'n-tariffs', 'n-coverage'] : big ? ['s-income', 's-sales', 's-zoningLaw'] : ['propertyTax', 'zoning', 'policing'])}.</p>
          {!big && st && Object.keys(st.locks).length > 0 && <p className="muted small">State law limits {Object.keys(st.locks).map((id) => leverDef(id).name.toLowerCase()).join(', ')}.</p>}
          {big && place.locks && <p className="muted small">{Object.values(place.locks)[0]!.why}</p>}
          {seat === 'council' && (
            <>
              <h3>Your {nation ? 'state' : big ? 'region' : 'district'}</h3>
              {nation ? (
                <select value={districtId} onChange={(e) => setDistrictId(e.target.value)} aria-label="Your state">
                  {place.districts.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.ev} electoral votes</option>)}
                </select>
              ) : (
                <div className="district-list">
                  {place.districts.map((d) => {
                    const lead = GROUP_IDS.slice().sort((a, b) => place.shares[b] * (d.skew[b] ?? 1) - place.shares[a] * (d.skew[a] ?? 1))[0]!;
                    return (
                      <button key={d.id} className={`district-btn ${districtId === d.id ? 'on' : ''}`} onClick={() => setDistrictId(d.id)}>
                        <strong>{d.name}</strong>
                        <small>mostly {GROUPS[lead].short.toLowerCase()}{d.seats ? ` · ${d.seats} seats` : ''}</small>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        <section className="panel">
          <h2>2 · Who</h2>
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={28} />
          </label>
          <div className="field">
            <span>Party</span>
            <div className="seg">
              {PARTIES.map((p) => <button key={p.id} className={party === p.id ? 'on' : ''} onClick={() => setParty(p.id)}>{p.name}</button>)}
            </div>
          </div>
          <div className="field">
            <span>Start as</span>
            <div className="choice-row">
              <button className={`choice ${seat === 'council' ? 'on' : ''}`} onClick={() => setSeat('council')}>
                <strong>{legSeat}</strong>
                <small>{legLine}</small>
              </button>
              <button className={`choice ${seat === 'mayor' ? 'on' : ''}`} onClick={() => setSeat('mayor')}>
                <strong>{place.title}</strong>
                <small>{execLine}</small>
              </button>
            </div>
          </div>
          <button className="btn primary big" disabled={!name.trim()} onClick={() => onStart(newGame({ name: name.trim(), party, placeId: place.id, districtId, seat }))}>
            Take the oath →
          </button>
        </section>
      </div>
    </div>
  );
}
