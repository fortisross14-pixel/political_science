// Your standing district by district, and the race when there is one.
import { formatDay } from '../../engine/calendar';
import { decided, districtIntention, districtName, openingDay, raceIntention, winChance } from '../../engine/campaign';
import { districtApproval, placeOf } from '../../engine/core';
import type { GameState, Race } from '../../engine/types';
import { placeDef } from '../../world/places';

export const CAND_COLORS = ['var(--gold)', '#e05d5d', '#5b8def', '#9b7be0'];

export function CampaignView({ state }: { state: GameState }) {
  return state.race ? <RaceView state={state} race={state.race} /> : <Standing state={state} />;
}

function Standing({ state }: { state: GameState }) {
  const place = placeOf(state);
  const up = state.career.target ? placeDef(state.career.target) : undefined;
  const next = `${state.seat === 'mayor' ? 'You are up for re-election' : 'Your seat is up'} on ${formatDay(state.term.electionDay)}.` +
    (up ? ` The race for ${up.title.toLowerCase()}${up.id !== place.id ? ` of ${up.name}` : ''} is in November ${state.career.mayorYear}${state.day < openingDay(state) ? `; it opens ${formatDay(openingDay(state))}` : ''}.` : '');
  return (
    <div className="two">
      <section className="panel">
        <div className="eyebrow">Across {place.name}</div>
        <h2>How each district sees you</h2>
        <div className="wardmap">
          {place.districts.map((d) => {
            const o = state.opinion[d.id]!;
            const a = districtApproval(state, d.id);
            return (
              <div key={d.id} className={`wtile ${d.id === state.player.districtId && state.seat === 'council' ? 'home' : ''}`}>
                <strong>{d.name}</strong>
                <div className="wtile-big">{state.seat === 'mayor' ? `${a.toFixed(0)}%` : `${Math.round(o.rec * 100)}%`}</div>
                <div className="muted small">{state.seat === 'mayor' ? 'approve of you' : 'know you'}</div>
                <div className={`small ${o.fav > 0.08 ? 'good-text' : o.fav < -0.05 ? 'bad-text' : ''}`}>{o.fav > 0.08 ? 'Like you' : o.fav < -0.05 ? 'Cool on you' : 'Neutral'}</div>
              </div>
            );
          })}
        </div>
      </section>
      <section className="panel">
        <h2>Your career</h2>
        <p className="lead">{next}</p>
        {!state.career.history.length && <p className="muted">No elections yet since you took office.</p>}
        {state.career.history.map((h, i) => (
          <div key={i} className="past">
            <span className={`tag ${h.result === 'won' ? 'good' : 'bad'}`}>{h.result === 'won' ? 'Won' : 'Lost'}</span>
            <strong>{h.office === 'mayor' ? place.title : 'Council'} {h.year}</strong>
            <span className="muted small">{(h.share * 100).toFixed(1)}%</span>
          </div>
        ))}
      </section>
    </div>
  );
}

function RaceView({ state, race }: { state: GameState; race: Race }) {
  const place = placeDef(race.placeId);
  const now = decided(raceIntention(state, race));
  return (
    <div className="campaign">
      <section className="panel race-head">
        <div>
          <div className="eyebrow">{race.office === 'mayor' ? `${place.title} of ${place.name}` : 'Your seat'} · Election {formatDay(race.electionDay)}</div>
          <h2>{Math.round(winChance(state, race) * 100)}% chance to win</h2>
          <p className="muted">{Math.max(0, race.electionDay - state.day)} days to go · {race.tokens} volunteer teams ready{race.debateDay && race.debateDay > state.day ? ` · debate ${formatDay(race.debateDay, false)}` : ''}</p>
        </div>
        <div className="field">
          {race.candidates.map((c, i) => (
            <div key={c.id} className="cand" title={c.blurb}>
              <span className="swatch" style={{ background: CAND_COLORS[i] }} />
              <strong>{c.player ? 'You' : c.name}</strong>
              <span className="cand-pct">{(now[i]! * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
      </section>
      <div className="two">
        <section className="panel">
          <h2>{race.districts.length > 1 ? 'Where you stand' : 'Your seat'}</h2>
          <div className="wardmap">
            {race.districts.map((id) => {
              const d = decided(districtIntention(state, race, id).shares);
              const lead = d.indexOf(Math.max(...d));
              const margin = Math.max(...d) - [...d].sort((a, b) => b - a)[1]!;
              return (
                <div key={id} className="wtile" style={{ borderColor: CAND_COLORS[lead], background: `color-mix(in srgb, ${CAND_COLORS[lead]} ${Math.round(10 + margin * 120)}%, var(--bg2))` }}>
                  <strong>{districtName(state, id)}</strong>
                  <div className="wtile-big">{(d[0]! * 100).toFixed(0)}%</div>
                  <div className="small">{lead === 0 ? 'You lead' : `${race.candidates[lead]!.name.split(' ').pop()} leads`}</div>
                  <div className="muted small">know you {Math.round(state.opinion[id]!.rec * 100)}%</div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <h2>Polls</h2>
          <PollChart race={race} />
          <h3>On the trail</h3>
          {race.log.slice(0, 6).map((l, i) => <div key={i} className="logline"><span className="muted small">{formatDay(l.day, false)}</span> {l.text}</div>)}
          {!race.log.length && <p className="muted small">Your opponents haven’t made a move yet.</p>}
        </section>
      </div>
    </div>
  );
}

function PollChart({ race }: { race: Race }) {
  const polls = race.polls.slice(-30);
  if (polls.length < 2) return <p className="muted small">The first polls come out on Monday.</p>;
  const W = 100;
  const H = 50;
  const y = (v: number) => H - v * H * 1.6;
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: 140 }}>
      <line x1="0" x2={W} y1={y(0.5)} y2={y(0.5)} className="spark-mid" />
      {race.candidates.map((_, c) => (
        <polyline key={c} points={polls.map((p, i) => `${(i / (polls.length - 1)) * W},${y(decided(p.shares)[c]!)}`).join(' ')} fill="none" stroke={CAND_COLORS[c]} strokeWidth={c === 0 ? 2.5 : 1.5} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
