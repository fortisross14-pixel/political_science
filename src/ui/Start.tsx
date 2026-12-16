// Choose where to start: a town or city, a whole state, or the country; then a seat and who you are.
import { useEffect, useState } from 'react';
import { newGame } from '../engine/sim';
import type { GameState, Seat } from '../engine/types';
import { GROUP_IDS, GROUPS } from '../world/groups';
import { leverDef } from '../world/levers';
import { startSettings } from '../world/model';
import { isNation, isState, nationPlace, PLACES, statePlace, STATES } from '../world/places';
import { STATE_MAPS, US_MAP } from '../world/geometry';
import { placeMap, ShapeMap, mapName } from './Maps';
import { STATES_51 } from '../world/nation';

const PLAYABLE = STATES.map((s) => s.id);
const US_NAMES: Record<string, string> = Object.fromEntries(STATES_51.map(([code, name]) => [code, name]));
import type { PlaceDef } from '../world/types';
import { Character } from './Character';
import { startLock, stateOpen, STARTER_STATES } from '../engine/unlocks';
import { addUnlocks, loadUnlocks } from './unlocks';

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const people = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)} million` : n.toLocaleString());
const seatsOf = (p: PlaceDef) => (p.caucuses ?? p.districts).reduce((a, d) => a + (d.seats ?? 1), 0);

export function Start({ onStart, onBack }: { onStart: (s: GameState) => void; onBack?: () => void }) {
  const [step, setStep] = useState<'where' | 'who'>('where');
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  const [seat, setSeat] = useState<Seat>('council');
  const [cand, setCand] = useState(false);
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
  const [unlocks, setUnlocks] = useState(loadUnlocks);
  const [zoom, setZoom] = useState<'US' | 'state'>('state');
  const lockOf = (p: PlaceDef, st: Seat) => startLock(unlocks, p, st);
  const seatLock = lockOf(place, seat);
  const anyOpen = (p: PlaceDef) => !lockOf(p, 'council') || !lockOf(p, 'mayor');
  const settings = startSettings(place);
  const top = GROUP_IDS.slice().sort((a, b) => place.shares[b] - place.shares[a]).slice(0, 3);
  const pickPlace = (p: PlaceDef) => {
    setPlaceId(p.id);
    setDistrictId(p.districts[0]!.id);
    if (lockOf(p, seat) && !lockOf(p, seat === 'mayor' ? 'council' : 'mayor')) setSeat(seat === 'mayor' ? 'council' : 'mayor');
  };
  const pickState = (id: string) => {
    setStateId(id);
    const towns = id === 'US' ? [usa] : [...PLACES.filter((p) => p.state === id), statePlace(id)];
    pickPlace(towns.find(anyOpen) ?? towns[0]!);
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

  if (step === 'who')
    return <Character place={place} seat={seat} seatName={seat === 'mayor' ? place.title : cand ? `Candidate for ${legSeat.toLowerCase()}` : legSeat} onBack={() => setStep('where')} onDone={(w) => onStart(newGame({ ...w, placeId: place.id, districtId, seat, candidate: cand && seat === 'council' }))} />;

  return (
    <div className="start">
      <header className="start-head">
        <div className="eyebrow">{onBack && <><button className="link" onClick={onBack}>Home</button> · </>}New career · Step 1 of 2</div>
        <h1>Choose your starting seat</h1>
        <p>Pick a town, then campaign for a seat or take office right away. Win executive races to unlock new starts.</p>
      </header>

      <div className="start-cols">
        <section className="panel">
          <h2>1 · Where</h2>
          {zoom === 'US' || national ? (
            <>
              <p className="muted small">Pick a state on the map.</p>
              <ShapeMap ariaLabel="The United States: the five states you can play are colored" className="start-map" labelSize={1 / 60} {...US_MAP}
                fill={(id) => { const c = id.slice(3).toUpperCase(); return !PLAYABLE.includes(c) ? undefined : stateOpen(unlocks, c) ? (stateId === c ? 'var(--pen)' : 'color-mix(in srgb, var(--pen) 38%, var(--panel))') : 'color-mix(in srgb, var(--ink) 18%, var(--panel))'; }}
                disabled={(id) => !PLAYABLE.includes(id.slice(3).toUpperCase()) || !stateOpen(unlocks, id.slice(3).toUpperCase())}
                onSelect={(id) => { pickState(id.slice(3).toUpperCase()); setZoom('state'); }}
                selected={national ? undefined : `us-${stateId.toLowerCase()}`}
                title={(id) => { const c = id.slice(3).toUpperCase(); const s = STATES.find((x) => x.id === c); return s ? `${s.name}${stateOpen(unlocks, c) ? '' : ' (locked: win the top job of any town to open every state)'}` : US_NAMES[c] ?? c; }}
                label={(id) => (PLAYABLE.includes(id.slice(3).toUpperCase()) ? id.slice(3).toUpperCase() : '')} />
              <div className="state-row compact">
                {STATES.map((s) => (
                  <button key={s.id} className={`state-btn ${stateId === s.id && !national ? 'on' : ''} ${stateOpen(unlocks, s.id) ? '' : 'locked'}`} disabled={!stateOpen(unlocks, s.id)}
                    title={stateOpen(unlocks, s.id) ? s.line : 'Win the top job of any town to open every state'} onClick={() => { pickState(s.id); setZoom('state'); }}>
                    <strong>{stateOpen(unlocks, s.id) ? '' : '🔒 '}{s.name}</strong>
                  </button>
                ))}
                <button className={`state-btn ${national ? 'on' : ''} ${stateOpen(unlocks, 'US') ? '' : 'locked'}`} disabled={!stateOpen(unlocks, 'US')}
                  title={stateOpen(unlocks, 'US') ? undefined : 'Win the presidency to start here'} onClick={() => pickState('US')}>
                  <strong>{stateOpen(unlocks, 'US') ? '' : '🔒 '}The nation</strong>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="map-crumb"><button className="link" onClick={() => setZoom('US')}>‹ All states</button> <b>{st?.name}</b> <span className="muted small">{st?.region}</span></div>
              <ShapeMap ariaLabel={`${st?.name}: its regions and the towns you can start in`} className="start-map" viewBox={STATE_MAPS[stateId]!.viewBox} outline={STATE_MAPS[stateId]!.outline} shapes={STATE_MAPS[stateId]!.regions}
                fill={(id) => `color-mix(in srgb, var(--pen) ${big ? 26 : 6 + 5 * (Object.keys(STATE_MAPS[stateId]!.regions).indexOf(id) % 3)}%, var(--panel))`}
                title={(id) => statePlace(stateId).districts.find((d) => d.id === id)?.name ?? id}
                label={(id) => mapName(statePlace(stateId).districts.find((d) => d.id === id)?.name ?? '')} labelSize={1 / 48}
                dots={PLACES.filter((p) => p.state === stateId).map((p) => ({ id: p.id, at: STATE_MAPS[stateId]!.towns[p.id]!, label: p.name, on: placeId === p.id, locked: !anyOpen(p), onClick: anyOpen(p) ? () => pickPlace(p) : undefined }))} />
            </>
          )}
          <div className="place-list">
            {!national && placeId !== whole.id && <div className="map-picked"><b>{place.name}</b> <span className="stars">{stars(place.difficulty)}</span> <span className="muted small">{place.archetype} · {people(place.pop)} people</span></div>}
            <button className={`place-card whole ${big ? 'on' : ''} ${anyOpen(whole) ? '' : 'locked'}`} disabled={!anyOpen(whole)} onClick={() => pickPlace(whole)}>
              <div className="place-top">
                <strong>{national ? 'The United States' : `The whole state of ${whole.name}`}</strong>
                <span className="stars" title={`Difficulty ${whole.difficulty} of 3`}>{stars(whole.difficulty)}</span>
              </div>
              <small>{whole.archetype} · {people(whole.pop)} people · {national ? 'Congress' : 'a legislature'} of {seatsOf(whole)}</small>
              {!anyOpen(whole) && <small className="lock-note">🔒 {lockOf(whole, 'council')}</small>}
            </button>
          </div>
          <p className="muted small">Every career climbs the same ladder: council member → mayor → governor → president. You begin on the council of a small town in {STARTER_STATES.map((id) => STATES.find((x) => x.id === id)!.name).join(', ').replace(/, ([^,]*)$/, ' or $1')}; win a race for the top job and you can start there, and in every legislature of that level, next time.</p>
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
                <>
                {placeMap(place.id) && (
                  <ShapeMap ariaLabel={`Pick your ${big ? 'region' : 'district'}`} className="start-map small" {...placeMap(place.id)!}
                    fill={(id) => (id === districtId ? 'var(--pen)' : 'color-mix(in srgb, var(--pen) 14%, var(--panel))')}
                    selected={districtId} onSelect={setDistrictId}
                    title={(id) => place.districts.find((d) => d.id === id)?.name ?? id}
                    label={(id) => mapName(place.districts.find((d) => d.id === id)?.name ?? '')} labelSize={big ? 1 / 44 : 1 / 30} />
                )}
                {(() => {
                  const d = place.districts.find((x) => x.id === districtId) ?? place.districts[0]!;
                  const lead = GROUP_IDS.slice().sort((a, b) => place.shares[b] * (d.skew[b] ?? 1) - place.shares[a] * (d.skew[a] ?? 1))[0]!;
                  return <p className="map-picked"><b>{d.name}</b> <span className="muted small">mostly {GROUPS[lead].short.toLowerCase()}{d.seats ? ` · ${d.seats} seats` : ''} · tap the map to change</span></p>;
                })()}
                </>
              )}
            </>
          )}
        </section>

        <section className="panel">
          <h2>2 · Your first office</h2>
          <div className="field">
            <span>Start as</span>
            <div className="choice-row">
              {!nation && (
                <button className={`choice ${seat === 'council' && cand ? 'on' : ''} ${lockOf(place, 'council') ? 'locked' : ''}`} disabled={!!lockOf(place, 'council')} onClick={() => { setSeat('council'); setCand(true); }}>
                  <strong>{lockOf(place, 'council') ? '🔒 ' : ''}Candidate for {legSeat.toLowerCase()}</strong>
                  <small>{lockOf(place, 'council') ?? `Start with no office: four months on the trail for an open seat in your ${big ? 'region' : 'district'}. Win it and the career begins; lose it and it never does.`}</small>
                </button>
              )}
              <button className={`choice ${seat === 'council' && !cand ? 'on' : ''} ${lockOf(place, 'council') ? 'locked' : ''}`} disabled={!!lockOf(place, 'council')} onClick={() => { setSeat('council'); setCand(false); }}>
                <strong>{lockOf(place, 'council') ? '🔒 ' : ''}{legSeat}</strong>
                <small>{lockOf(place, 'council') ?? legLine}</small>
              </button>
              <button className={`choice ${seat === 'mayor' ? 'on' : ''} ${lockOf(place, 'mayor') ? 'locked' : ''}`} disabled={!!lockOf(place, 'mayor')} onClick={() => { setSeat('mayor'); setCand(false); }}>
                <strong>{lockOf(place, 'mayor') ? '🔒 ' : ''}{place.title}</strong>
                <small>{lockOf(place, 'mayor') ?? execLine}</small>
              </button>
            </div>
          </div>
          <button className="btn primary big" disabled={!!seatLock} title={seatLock} onClick={() => setStep('who')}>
            Next: who you are
          </button>
          {!unlocks.includes('*') && (
            <p className="muted small sandbox">
              Just exploring? <button className="link" onClick={() => setUnlocks(addUnlocks(['*']))}>Open every start</button> (a sandbox: nothing is earned).
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
