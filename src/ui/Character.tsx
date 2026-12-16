// Character creation: who you were before politics, and what you are good at.
import { useState } from 'react';
import { GENDERS, minAgeFor, PAR, PROFILES, profileSkills, rankFor, SKILL_IDS, SKILLS, spareFor, START_STRENGTHS, startError, startHigh, startMax, type Gender, type Skills } from '../engine/skills';
import { MODES, modeTerms, type Mode } from '../engine/modes';
import type { Party, Seat } from '../engine/types';
import type { PlaceDef } from '../world/types';
import { SkillBar } from './views/You';

const PARTIES: { id: Party; name: string }[] = [{ id: 'D', name: 'Democrat' }, { id: 'R', name: 'Republican' }, { id: 'I', name: 'Independent' }];

export interface Who { name: string; party: Party; age: number; gender: Gender; profile: string; skills: Skills; mode: Mode }

export function Character({ place, seat, seatName, onBack, onDone }: { place: PlaceDef; seat: Seat; seatName: string; onBack: () => void; onDone: (w: Who) => void }) {
  const youngest = minAgeFor(place.level, seat === 'mayor');
  const [name, setName] = useState('');
  const [party, setParty] = useState<Party>('D');
  const [mode, setMode] = useState<Mode>('standard');
  const modeDef = MODES.find((m) => m.id === mode)!;
  const [age, setAge] = useState(Math.max(34, youngest));
  const [gender, setGender] = useState<Gender>('woman');
  const [profile, setProfile] = useState(PROFILES[0]!.id);
  const [added, setAdded] = useState<Partial<Skills>>({});
  const rank = rankFor(place.level, seat === 'mayor');
  const par = PAR[rank]!;
  const base = profileSkills(profile, rank);
  const prof = PROFILES.find((p) => p.id === profile)!;
  const spent = SKILL_IDS.reduce((a, s) => a + (added[s] ?? 0), 0);
  const spare = spareFor(profile) - spent;
  const value = (s: keyof Skills) => base[s] + (added[s] ?? 0);
  const skills = Object.fromEntries(SKILL_IDS.map((s) => [s, value(s)])) as Skills;
  const pick = (id: string) => {
    setProfile(id);
    setAdded({});
  };
  const okAge = age >= youngest && age <= 85;
  return (
    <div className="start character">
      <header className="start-head">
        <div className="eyebrow"><button className="link" onClick={onBack}>Back to where</button> · Step 2 of 2 · {seatName}, {place.name}</div>
        <h1>Who are you?</h1>
      </header>
      <div className="char-cols">
        <section className="panel">
          <h2>1 · You</h2>
          <label className="field">
            <span>Name</span>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={28} />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Age</span>
              <input type="number" min={youngest} max={85} value={age} onChange={(e) => setAge(Number(e.target.value))} />
            </label>
            <div className="field">
              <span>Gender</span>
              <div className="seg">{GENDERS.map((g) => <button key={g.id} className={gender === g.id ? 'on' : ''} onClick={() => setGender(g.id)}>{g.name}</button>)}</div>
            </div>
          </div>
          {!okAge && <p className="small bad-text">You must be at least {youngest} to hold this office.</p>}
          {okAge && <p className="muted small">The law asks for 30 to be governor or U.S. senator, and 35 to be president. You age as the years pass.</p>}
          <div className="field">
            <span>Party</span>
            <div className="seg">{PARTIES.map((p) => <button key={p.id} className={party === p.id ? 'on' : ''} onClick={() => setParty(p.id)}>{p.name}</button>)}</div>
          </div>
          <div className="field">
            <span>Difficulty</span>
            <div className="seg">{MODES.map((m) => <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)}>{m.name}</button>)}</div>
          </div>
          <p className="muted small">{modeDef.note}{modeTerms(modeDef).length ? ` ${modeTerms(modeDef).join(', ')}.` : ''} Spotlight needs {mode === 'relaxed' ? 2 : mode === 'expert' ? 4 : 3} kinds of work. Difficulty is fixed for this career.</p>
        </section>

        <section className="panel">
          <h2>2 · Before politics</h2>
          <div className="profile-list">
            {PROFILES.map((p) => (
              <button key={p.id} className={`choice profile ${profile === p.id ? 'on' : ''}`} onClick={() => pick(p.id)}>
                <strong>{p.name}</strong>
                <small>{p.note}</small>
                <small className="profile-skills">{Object.entries(p.skills).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${SKILLS.find((s) => s.id === k)!.name} +${v}`).join(' · ')}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="eyebrow">{prof.name}{prof.perk ? ` · ${prof.perk}` : ''}</div>
          <h2>3 · Your skills <span className={`spare ${spare ? 'gold-text' : 'muted'}`}>{spare} point{spare === 1 ? '' : 's'} to place</span></h2>
          <div className="skills build">
            {SKILLS.map((s) => (
              <div key={s.id} className="skill-row" title={s.note}>
                <strong>{s.name}</strong>
                <SkillBar value={value(s.id)} par={par} />
                <span className="skill-step">
                  <button className="btn small" disabled={(added[s.id] ?? 0) <= 0} onClick={() => setAdded({ ...added, [s.id]: (added[s.id] ?? 0) - 1 })} aria-label={`Less ${s.name}`}>−</button>
                  <b>{value(s.id)}</b>
                  <button className="btn small" disabled={spare <= 0 || !!startError(skills, s.id, rank)} title={startError(skills, s.id, rank)} onClick={() => setAdded({ ...added, [s.id]: (added[s.id] ?? 0) + 1 })} aria-label={`More ${s.name}`}>+</button>
                </span>
                <span className="muted small">{s.note}</span>
              </div>
            ))}
          </div>
          <p className="muted small">
            Skills run from 1 to 20. A {seatName.toLowerCase()} is expected to be about <b>{par}</b> (the blue mark). You can start above {startHigh(rank)} in only {START_STRENGTHS} skills,
            and never above {startMax(rank)}. Later, your three best skills can grow all the way to 20 through work and courses; the rest stay modest, and for those you hire advisors.
          </p>
          <button className="btn primary big" disabled={!name.trim() || !okAge} title={!name.trim() ? 'Give yourself a name' : ''} onClick={() => onDone({ name: name.trim(), party, age, gender, profile, skills, mode })}>
            Take the oath
            {spare > 0 && <small>{spare} point{spare === 1 ? '' : 's'} unspent</small>}
          </button>
        </section>
      </div>
    </div>
  );
}
