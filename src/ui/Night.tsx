// Election night: districts report in waves, the needle swings, and you spend your volunteer teams.
import { useEffect, useRef, useState } from 'react';
import { counted, districtCalled, districtName, evOf, nightAdvance, nightMobilize, nightTotals, shownShares } from '../engine/campaign';
import { placeDef } from '../world/places';
import type { GameState } from '../engine/types';
import { play } from './audio';
import { Face, NightScene } from './art';
import type { Update } from './Game';
import { CAND_COLORS, EvBar, postal, tilePos } from './views/Campaign';

const STEP_MS = 1400;

export function NightModal({ state, update }: { state: GameState; update: Update }) {
  const [auto, setAuto] = useState(false);
  const [final, setFinal] = useState<GameState | undefined>();
  const calledRef = useRef<Set<string>>(new Set());
  const night = state.night!;
  const race = state.race!;
  const place = placeDef(race.placeId);
  const { reported, current, needle, ev, need } = nightTotals(state);
  const last = (n: string) => n.split(' ').pop()!;
  const clock = 20 * 60 + night.step * 30;
  const hour = Math.floor(clock / 60) % 24;
  const time = `${hour % 12 === 0 ? 12 : hour % 12}:${String(clock % 60).padStart(2, '0')} ${hour >= 12 ? 'pm' : 'am'}`;

  const advance = () => {
    const next = nightAdvance(state);
    if (!next.night) {
      setAuto(false);
      setFinal(next);
      play('stamp');
      setTimeout(() => play(next.career.history[next.career.history.length - 1]?.result === 'won' ? 'pass' : 'fail'), 150);
      return;
    }
    for (const w of next.night.districts) {
      if (districtCalled(next.night, w) !== undefined && !calledRef.current.has(w.id)) {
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
        <div className={`modal night-final pop-in ${won ? 'won' : 'lost'}`} role="dialog" aria-modal="true">
          <NightScene placeId={race.placeId} day={final.day} mood={won ? 'won' : 'lost'} />
          <div className="night-final-face"><Face name={final.player.name} party={final.player.party} size={84} /></div>
          <div className="eyebrow">Election night · final</div>
          <div className={`stamp big ${won ? 'passed' : 'failed'}`}>{won ? 'YOU WIN' : 'DEFEATED'}</div>
          <h2>{h.ev !== undefined ? `${h.ev} electoral votes · ` : ''}{(h.share * 100).toFixed(1)}% of the vote</h2>
          <p className="muted">{final.inbox[0]?.line}</p>
          <button autoFocus className="btn primary big" onClick={() => update(final)}>Continue</button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-back">
      <div className="modal night pop-in" role="dialog" aria-modal="true">
        <NightScene placeId={race.placeId} day={state.day} mood="live" />
        <div className="night-head">
          <div>
            <div className="eyebrow">Election night · {race.office === 'mayor' ? `${place.title} of ${place.name}` : 'Your seat'}</div>
            <h2 className="night-clock">{time}</h2>
            <div className="muted">{Math.round(reported * 100)}% reported</div>
          </div>
          <Needle value={needle} />
        </div>
        {ev && <EvBar ev={ev} need={need} names={race.candidates.map((c) => (c.player ? 'You' : last(c.name)))} />}
        <div className="night-totals">
          {race.candidates.map((c, i) => (
            <div key={c.id} className="tot">
              <div className="tot-top">
                <span className="tot-who"><Face name={c.player ? state.player.name : c.name} party={c.player ? state.player.party : c.party} size={30} /><span className="swatch" style={{ background: CAND_COLORS[i] }} /> {c.player ? 'You' : c.name}</span>
                <b>{reported > 0 ? `${(current[i]! * 100).toFixed(1)}%` : '—'}</b>
              </div>
              <div className="meter"><i style={{ width: `${current[i]! * 100}%`, background: CAND_COLORS[i] }} /></div>
            </div>
          ))}
        </div>
        <div className={`wardmap ${ev ? 'compact' : 'night-map'}`}>
          {night.districts.map((w) => {
            const k = counted(night, w);
            const called = districtCalled(night, w);
            if (ev) {
              const can = night.tokens > 0 && k < 1;
              const sh = shownShares(night, w);
              return (
                <button key={w.id} disabled={!can} className={`wtile mini ${called !== undefined ? 'called solid' : ''} ${night.mobilized.includes(w.id) ? 'sent' : ''}`} title={`${districtName(state, w.id)} · ${evOf(state, w.id)} electoral votes · ${k <= 0 ? 'not counting yet' : `${Math.round(k * 100)}% counted, you ${(sh[0]! * 100).toFixed(0)}%`}${can ? ' · click to send volunteers' : ''}`} style={{ ...tilePos(w.id), borderColor: called !== undefined ? CAND_COLORS[called] : undefined, background: called !== undefined ? CAND_COLORS[called] : k > 0 ? `color-mix(in srgb, ${CAND_COLORS[sh[0]! >= sh[1]! ? 0 : 1]} ${Math.round(8 + k * 18)}%, var(--panel))` : undefined }} onClick={() => { play('click'); update(nightMobilize(state, w.id)); }}>
                  <strong>{postal(w.id)}</strong>
                  <span>{k <= 0 ? '·' : called !== undefined ? evOf(state, w.id) : `${(sh[0]! * 100).toFixed(0)}%`}</span>
                </button>
              );
            }
            return (
              <div key={w.id} className={`wtile ${called !== undefined ? 'called' : ''}`} style={{ borderColor: called !== undefined ? CAND_COLORS[called] : undefined }}>
                <strong>{districtName(state, w.id)}</strong>
                {k <= 0 ? <div className="muted small">Polls closed, not counting yet</div> : (
                  <>
                    <div className="wtile-big">{(shownShares(night, w)[0]! * 100).toFixed(0)}%</div>
                    <div className="muted small">{Math.round(k * 100)}% counted</div>
                  </>
                )}
                {called !== undefined && <div className="call" style={{ color: CAND_COLORS[called] }}>{called === 0 ? 'CALLED: YOU' : `CALLED: ${race.candidates[called]!.name.split(' ').pop()}`}</div>}
                {night.tokens > 0 && k < 1 && (
                  <button className="btn small" title="More of your voters still to be counted here" onClick={() => { play('click'); update(nightMobilize(state, w.id)); }}>
                    Send volunteers{night.mobilized.includes(w.id) ? ' again' : ''}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="modal-foot">
          <span className="muted">{night.tokens} volunteer team{night.tokens === 1 ? '' : 's'} left. {ev ? 'Click a state still counting to send one. ' : ''}They help most where little is counted yet.</span>
          <div className="row-gap">
            <button className="btn" onClick={() => setAuto(!auto)}>{auto ? 'Pause' : 'Auto'}</button>
            <button autoFocus className="btn primary big" onClick={advance}>Next half hour</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Needle({ value }: { value: number }) {
  return (
    <div className="needle">
      <svg viewBox="0 0 120 70">
        <path d="M10 62 A50 50 0 0 1 60 12" fill="none" stroke={CAND_COLORS[1]} strokeWidth="10" />
        <path d="M60 12 A50 50 0 0 1 110 62" fill="none" stroke={CAND_COLORS[0]} strokeWidth="10" />
        <g style={{ transform: `rotate(${-90 + value * 180}deg)`, transformOrigin: '60px 62px', transition: 'transform 500ms ease-out' }}>
          <line x1="60" y1="62" x2="60" y2="18" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx="60" cy="62" r="5" fill="var(--ink)" />
      </svg>
      <div className="needle-label">{value > 0.995 ? 'You win' : value < 0.005 ? 'You lose' : `${Math.round(value * 100)}% you win`}</div>
    </div>
  );
}
