import { WARDS } from '../../data/watertown';
import { formatDay } from '../../engine/calendar';
import { CAMPAIGN, decided, raceIntention, wardIntention, winChance } from '../../engine/campaign';
import type { GameState, Race } from '../../engine/types';

/** A schematic Watertown: wards on a 3×3 grid, roughly where they sit. */
export const WARD_GRID: Record<string, [number, number]> = {
  northside: [1, 2],
  drum: [1, 3],
  thompson: [2, 1],
  downtown: [2, 2],
  mill: [2, 3],
  ives: [3, 1],
  arsenal: [3, 2],
};

export const CAND_COLORS = ['var(--gold)', '#e05d5d', '#5b8def', '#9b7be0'];

export function CampaignView({ state }: { state: GameState }) {
  const race = state.race;
  return race ? <RaceView state={state} race={race} /> : <Standing state={state} />;
}

function Standing({ state }: { state: GameState }) {
  const nextRace = state.cityHall ? `You are up for re-election on ${formatDay(state.term.electionDay)}.` : state.day < CAMPAIGN.openingDay ? `The mayor’s seat is up in November ${CAMPAIGN.mayorYear}. The race opens ${formatDay(CAMPAIGN.openingDay)}.` : `Your council seat is up ${formatDay(state.term.electionDay)}.`;
  return (
    <div className="two">
      <section className="panel">
        <div className="eyebrow">Across Watertown</div>
        <h2>How the city sees you</h2>
        <p className="muted">Each ward: how many know you, and whether they like you. Votes, press and projects move it.</p>
        <div className="wardmap">
          {WARDS.map((w) => {
            const o = state.wardOpinion[w.id]!;
            const [r, c] = WARD_GRID[w.id]!;
            const tone = o.fav > 0.08 ? 'good' : o.fav < -0.05 ? 'bad' : '';
            return (
              <div key={w.id} className={`wtile ${w.id === state.player.wardId ? 'home' : ''}`} style={{ gridRow: r, gridColumn: c }}>
                <strong>{w.name}</strong>
                <div className="wtile-big">{state.cityHall ? `${Math.round(state.cityHall.approval[w.id]!)}%` : `${Math.round(o.rec * 100)}%`}</div>
                <div className="muted small">{state.cityHall ? 'approve of you' : 'know you'}</div>
                <div className={`small ${tone}-text`}>{o.fav > 0.08 ? 'Like you' : o.fav < -0.05 ? 'Cool on you' : 'Neutral'}</div>
              </div>
            );
          })}
        </div>
      </section>
      <section className="panel">
        <h2>Your career</h2>
        <p className="lead">{nextRace}</p>
        {state.career.history.length === 0 && <p className="muted">No elections yet since you took office.</p>}
        {state.career.history.map((h, i) => (
          <div key={i} className="past">
            <span className={`tag ${h.result === 'won' ? 'good' : 'bad'}`}>{h.result === 'won' ? 'Won' : 'Lost'}</span>
            <strong>{h.office === 'mayor' ? 'Mayor' : 'City council'} {h.year}</strong>
            <span className="muted small">{(h.share * 100).toFixed(1)}%</span>
          </div>
        ))}
      </section>
    </div>
  );
}

function RaceView({ state, race }: { state: GameState; race: Race }) {
  const now = decided(raceIntention(state, race).shares);
  const chance = winChance(state, race);
  return (
    <div className="campaign">
      <section className="panel race-head">
        <div>
          <div className="eyebrow">{race.office === 'mayor' ? 'Mayor of Watertown' : 'City council'} · Election {formatDay(race.electionDay)}</div>
          <h2>{Math.round(chance * 100)}% chance to win</h2>
          <p className="muted">{Math.max(0, race.electionDay - state.day)} days to go · {race.tokens} get-out-the-vote teams ready{race.debateDay && race.debateDay > state.day ? ` · debate ${formatDay(race.debateDay, false)}` : ''}</p>
        </div>
        <div className="field">
          {race.candidates.map((c, i) => (
            <div key={c.id} className="cand">
              <span className="swatch" style={{ background: CAND_COLORS[i] }} />
              <strong>{c.player ? 'You' : c.name}</strong>
              <span className="cand-pct">{(now[i]! * 100).toFixed(0)}%</span>
            </div>
          ))}
        </div>
      </section>

      <div className="two">
        <section className="panel">
          <h2>{race.wards.length > 1 ? 'Ward by ward' : 'Your ward'}</h2>
          <div className="wardmap">
            {race.wards.map((id) => {
              const w = WARDS.find((x) => x.id === id)!;
              const d = decided(wardIntention(state, race, id).shares);
              const lead = d.indexOf(Math.max(...d));
              const margin = Math.max(...d) - [...d].sort((a, b) => b - a)[1]!;
              const [r, c] = race.wards.length > 1 ? WARD_GRID[id]! : [2, 2];
              return (
                <div key={id} className="wtile" style={{ gridRow: r, gridColumn: c, borderColor: CAND_COLORS[lead], background: `color-mix(in srgb, ${CAND_COLORS[lead]} ${Math.round(10 + margin * 120)}%, var(--bg2))` }}>
                  <strong>{w.name}</strong>
                  <div className="wtile-big">{(d[0]! * 100).toFixed(0)}%</div>
                  <div className="small">{lead === 0 ? 'You lead' : `${race.candidates[lead]!.name.split(' ')[1] ?? race.candidates[lead]!.name} leads`}</div>
                  <div className="muted small">know you {Math.round(state.wardOpinion[id]!.rec * 100)}%</div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <h2>Polls</h2>
          <PollChart race={race} />
          <h3>On the trail</h3>
          {race.log.slice(0, 6).map((l, i) => (
            <div key={i} className="logline">
              <span className="muted small">{formatDay(l.day, false)}</span> {l.text}
            </div>
          ))}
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
  const lines = race.candidates.map((_, c) =>
    polls.map((p, i) => `${(i / (polls.length - 1)) * W},${H - decided(p.shares)[c]! * H * 1.6}`).join(' '),
  );
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: 140 }}>
      <line x1="0" x2={W} y1={H - 0.5 * H * 1.6} y2={H - 0.5 * H * 1.6} className="spark-mid" />
      {lines.map((pts, c) => (
        <polyline key={c} points={pts} fill="none" stroke={CAND_COLORS[c]} strokeWidth={c === 0 ? 2.5 : 1.5} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
