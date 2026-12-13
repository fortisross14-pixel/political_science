// Choose a state, a place, a seat and who you are.
import { useState } from 'react';
import { newGame } from '../engine/sim';
import type { GameState, Party, Seat } from '../engine/types';
import { GROUP_IDS, GROUPS } from '../world/groups';
import { leverDef } from '../world/levers';
import { startSettings } from '../world/model';
import { PLACES, STATES } from '../world/places';

const PARTIES: { id: Party; name: string }[] = [{ id: 'D', name: 'Democrat' }, { id: 'R', name: 'Republican' }, { id: 'I', name: 'Independent' }];
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

export function Start({ onStart }: { onStart: (s: GameState) => void }) {
  const [name, setName] = useState('');
  const [party, setParty] = useState<Party>('D');
  const [seat, setSeat] = useState<Seat>('council');
  const [stateId, setStateId] = useState('NY');
  const [placeId, setPlaceId] = useState('maple-hollow');
  const place = PLACES.find((p) => p.id === placeId)!;
  const [districtId, setDistrictId] = useState(place.districts[0]!.id);
  const st = STATES.find((s) => s.id === stateId)!;
  const settings = startSettings(place);
  const top = GROUP_IDS.slice().sort((a, b) => place.shares[b] - place.shares[a]).slice(0, 3);
  const pickPlace = (id: string) => {
    setPlaceId(id);
    setDistrictId(PLACES.find((p) => p.id === id)!.districts[0]!.id);
  };
  const pickState = (id: string) => {
    setStateId(id);
    pickPlace(PLACES.find((p) => p.state === id)!.id);
  };

  return (
    <div className="start">
      <header className="start-head">
        <div className="eyebrow">January 2027</div>
        <h1>Political Science</h1>
        <p>Pick a place. Own its dials: taxes, police, zoning, schools. Keep the people and the council with you, and climb.</p>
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
          </div>
          <p className="muted small">{st.line}{Object.keys(st.locks).length ? ` State law limits ${Object.keys(st.locks).map((id) => leverDef(id).name.toLowerCase()).join(', ')}.` : ''}</p>
          <div className="place-list">
            {PLACES.filter((p) => p.state === stateId).map((p) => (
              <button key={p.id} className={`place-card ${placeId === p.id ? 'on' : ''}`} onClick={() => pickPlace(p.id)}>
                <div className="place-top">
                  <strong>{p.name}</strong>
                  <span className="stars" title={`Difficulty ${p.difficulty} of 3`}>{stars(p.difficulty)}</span>
                </div>
                <small>{p.archetype} · {p.pop.toLocaleString()} people</small>
                <span className="place-tension">{p.tension}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="eyebrow">{place.archetype} · {st.name}</div>
          <h2>{place.name}</h2>
          <p className="lead">{place.blurb}</p>
          <div className="facts">
            <div><span>Home prices</span><b>{place.price}</b><small>100 is affordable</small></div>
            <div><span>Economy</span><b>{place.ind.economy}</b><small>of 100</small></div>
            <div><span>Safety</span><b>{place.ind.safety}</b><small>of 100</small></div>
            <div><span>Cohesion</span><b>{place.ind.cohesion}</b><small>of 100</small></div>
          </div>
          <p className="muted small">Mostly {top.map((g) => `${GROUPS[g].name.toLowerCase()} (${Math.round(place.shares[g] * 100)}%)`).join(', ')}.</p>
          <p className="muted small">
            Today: property tax <b>{leverDef('propertyTax').options[settings.propertyTax!]!.label.toLowerCase()}</b>, zoning <b>{leverDef('zoning').options[settings.zoning!]!.label.toLowerCase()}</b>, policing <b>{leverDef('policing').options[settings.policing!]!.label.toLowerCase()}</b>.
          </p>
          {seat === 'council' && (
            <>
              <h3>Your district</h3>
              <div className="district-list">
                {place.districts.map((d) => {
                  const lead = GROUP_IDS.slice().sort((a, b) => place.shares[b] * (d.skew[b] ?? 1) - place.shares[a] * (d.skew[a] ?? 1))[0]!;
                  return (
                    <button key={d.id} className={`district-btn ${districtId === d.id ? 'on' : ''}`} onClick={() => setDistrictId(d.id)}>
                      <strong>{d.name}</strong>
                      <small>mostly {GROUPS[lead].short.toLowerCase()}</small>
                    </button>
                  );
                })}
              </div>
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
                <strong>Council member</strong>
                <small>The full career. Vote on every change, build your name, run for {place.title.toLowerCase()} in 2028.</small>
              </button>
              <button className={`choice ${seat === 'mayor' ? 'on' : ''}`} onClick={() => setSeat('mayor')}>
                <strong>{place.title}</strong>
                <small>Straight to governing. Every dial is yours from day one.</small>
              </button>
            </div>
          </div>
          <button className="btn primary big" disabled={!name.trim()} onClick={() => onStart(newGame({ name: name.trim(), party, placeId, districtId, seat }))}>
            Take the oath →
          </button>
        </section>
      </div>
    </div>
  );
}
