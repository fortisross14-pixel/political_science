import { useState } from 'react';
import { ISSUES, WARDS } from '../data/watertown';
import { newGame } from '../engine/sim';
import type { GameState, Party } from '../engine/types';

const PARTIES: { id: Party; name: string; line: string }[] = [
  { id: 'D', name: 'Democrat', line: 'Allies among the council Democrats.' },
  { id: 'R', name: 'Republican', line: 'The mayor’s party. Allies among the council Republicans.' },
  { id: 'I', name: 'Independent', line: 'No allies yet, no party to answer to.' },
];

function leanLabel(lean: number) {
  if (lean < 0.25) return 'Swing';
  if (lean < 0.45) return 'Leans R';
  return 'Solid R';
}

export function Start({ onStart }: { onStart: (s: GameState) => void }) {
  const [name, setName] = useState('');
  const [party, setParty] = useState<Party>('D');
  const [ward, setWard] = useState('mill');

  return (
    <div className="start">
      <header className="start-head">
        <div className="eyebrow">Watertown, New York · January 2027</div>
        <h1>Political Science</h1>
        <p>Every career starts on a city council. Win your ward’s trust, cast your votes, and prepare for the next step.</p>
      </header>

      <div className="start-grid">
        <section className="panel">
          <h2>You</h2>
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Council Member …" maxLength={28} />
          </label>
          <div className="field">
            <span>Party</span>
            <div className="choice-row">
              {PARTIES.map((p) => (
                <button key={p.id} className={`choice party-${p.id} ${party === p.id ? 'on' : ''}`} onClick={() => setParty(p.id)}>
                  <strong>{p.name}</strong>
                  <small>{p.line}</small>
                </button>
              ))}
            </div>
          </div>
          <button
            className="btn primary big"
            disabled={!name.trim()}
            onClick={() => onStart(newGame(name.trim(), party, ward))}
          >
            Take the oath →
          </button>
        </section>

        <section className="panel">
          <h2>Your ward</h2>
          <div className="ward-grid">
            {WARDS.map((w) => {
              const top = ISSUES.slice().sort((a, b) => w.salience[b.id] - w.salience[a.id])[0]!;
              const stance = w.opinion[top.id] >= 0 ? top.pos : top.neg;
              return (
                <button key={w.id} className={`ward-card ${ward === w.id ? 'on' : ''}`} onClick={() => setWard(w.id)}>
                  <div className="ward-card-top">
                    <strong>{w.name}</strong>
                    <span className="tag">{leanLabel(w.lean)}</span>
                  </div>
                  <small>{w.blurb}</small>
                  <div className="ward-card-issue">
                    Cares most: <b>{stance}</b>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
