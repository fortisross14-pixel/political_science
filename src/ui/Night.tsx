// Election night: wards report in waves, the needle swings, and you spend your volunteer teams.
import { useEffect, useRef, useState } from 'react';
import { WARDS } from '../data/watertown';
import { counted, nightAdvance, nightMobilize, nightTotals, shownShares, wardCalled } from '../engine/campaign';
import type { GameState } from '../engine/types';
import { play } from './audio';
import type { Update } from './Game';
import { CAND_COLORS, WARD_GRID } from './views/Campaign';

const STEP_MS = 1400;

export function NightModal({ state, update }: { state: GameState; update: Update }) {
  const [auto, setAuto] = useState(false);
  const [final, setFinal] = useState<GameState | undefined>();
  const calledRef = useRef<Set<string>>(new Set());
  const night = state.night!;
  const race = state.race!;
  const { reported, current, needle } = nightTotals(state);
  const clock = 20 * 60 + night.step * 30; // 8:00 pm + 30 min a step
  const time = `${Math.floor(clock / 60) > 12 ? Math.floor(clock / 60) - 12 : Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')} ${clock >= 24 * 60 ? 'am' : 'pm'}`;

  const advance = () => {
    const next = nightAdvance(state);
    if (!next.night) {
      setAuto(false);
      setFinal(next);
      const won = next.career.history[next.career.history.length - 1]?.result === 'won';
      play('stamp');
      setTimeout(() => play(won ? 'pass' : 'fail'), 150);
      return;
    }
    // A sound when a ward is called.
    for (const w of next.night.wards) {
      if (wardCalled(next.night, w) !== undefined && !calledRef.current.has(w.id)) {
        calledRef.current.add(w.id);
        play('chime');
      }
    }
    update(next);
  };

  useEffect(() => {
    if (!auto || final) return;
    const t = setTimeout(advance, STEP_MS);
    return () => clearTimeout(t);
  });

  if (final) {
    const h = final.career.history[final.career.history.length - 1]!;
    const won = h.result === 'won';
    return (
      <div className="modal-back">
        <div className="modal night-final pop-in">
          <div className="eyebrow">Election night · final</div>
          <div className={`stamp big ${won ? 'passed' : 'failed'}`}>{won ? 'YOU WIN' : 'DEFEATED'}</div>
          <h2>{(h.share * 100).toFixed(1)}% of the vote</h2>
          <p className="muted">{final.inbox[0]?.line}</p>
          <button autoFocus className="btn primary big" onClick={() => update(final)}>Continue</button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-back">
      <div className="modal night pop-in" role="dialog" aria-modal="true">
        <div className="night-head">
          <div>
            <div className="eyebrow">Election night · {race.office === 'mayor' ? 'Mayor of Watertown' : 'City council'}</div>
            <h2 className="night-clock">{time}</h2>
            <div className="muted">{Math.round(reported * 100)}% reported</div>
          </div>
          <Needle value={needle} />
        </div>

        <div className="night-totals">
          {race.candidates.map((c, i) => (
            <div key={c.id} className="tot">
              <div className="tot-top">
                <span><span className="swatch" style={{ background: CAND_COLORS[i] }} /> {c.player ? 'You' : c.name}</span>
                <b>{reported > 0 ? `${(current[i]! * 100).toFixed(1)}%` : '—'}</b>
              </div>
              <div className="meter"><i style={{ width: `${current[i]! * 100}%`, background: CAND_COLORS[i] }} /></div>
            </div>
          ))}
        </div>

        <div className="wardmap night-map">
          {night.wards.map((w) => {
            const ward = WARDS.find((x) => x.id === w.id)!;
            const k = counted(night, w);
            const shares = shownShares(night, w);
            const called = wardCalled(night, w);
            const [r, c] = night.wards.length > 1 ? WARD_GRID[w.id]! : [2, 2];
            const canGo = night.tokens > 0 && k < 1;
            return (
              <div key={w.id} className={`wtile ${called !== undefined ? 'called' : ''}`} style={{ gridRow: r, gridColumn: c, borderColor: called !== undefined ? CAND_COLORS[called] : undefined }}>
                <strong>{ward.name}</strong>
                {k <= 0 ? (
                  <div className="muted small">Polls closed, not counting yet</div>
                ) : (
                  <>
                    <div className="wtile-big">{(shares[0]! * 100).toFixed(0)}%</div>
                    <div className="muted small">{Math.round(k * 100)}% counted</div>
                  </>
                )}
                {called !== undefined && <div className="call" style={{ color: CAND_COLORS[called] }}>{called === 0 ? 'CALLED: YOU' : `CALLED: ${race.candidates[called]!.name.split(' ').pop()}`}</div>}
                {canGo && (
                  <button className="btn small" title="Send a get-out-the-vote team: more of your voters still to be counted here" onClick={() => {
                    play('click');
                    update(nightMobilize(state, w.id));
                  }}>
                    Send volunteers{night.mobilized.includes(w.id) ? ' again' : ''}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="modal-foot">
          <span className="muted">{night.tokens} volunteer team{night.tokens === 1 ? '' : 's'} left. They help most where little is counted yet.</span>
          <div className="row-gap">
            <button className="btn" onClick={() => setAuto(!auto)}>{auto ? 'Pause' : 'Auto'}</button>
            <button autoFocus className="btn primary big" onClick={advance}>Next half hour</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A half-circle win-probability gauge. */
function Needle({ value }: { value: number }) {
  const angle = -90 + value * 180;
  return (
    <div className="needle">
      <svg viewBox="0 0 120 70">
        <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="var(--line)" strokeWidth="10" />
        <path d="M10 62 A50 50 0 0 1 60 12" fill="none" stroke="#7a3936" strokeWidth="10" />
        <path d="M60 12 A50 50 0 0 1 110 62" fill="none" stroke="#2f6b52" strokeWidth="10" />
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: '60px 62px', transition: 'transform 700ms cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
          <line x1="60" y1="62" x2="60" y2="18" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx="60" cy="62" r="5" fill="var(--gold)" />
      </svg>
      <div className="needle-label">{value > 0.995 ? 'You win' : value < 0.005 ? 'You lose' : `${Math.round(value * 100)}% you win`}</div>
    </div>
  );
}
