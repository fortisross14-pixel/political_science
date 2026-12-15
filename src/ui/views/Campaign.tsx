// Your standing district by district, and the race when there is one.
import { formatDay } from '../../engine/calendar';
import { decided, districtIntention, districtName, electoral, evOf, openingDay, raceIntention, winChance } from '../../engine/campaign';
import { districtApproval, placeOf } from '../../engine/core';
import type { GameState, Race } from '../../engine/types';
import { isNation, placeDef, unitName } from '../../world/places';
import type { Update } from '../Game';
import { RaceExtras } from './Program';
import { BackersPanel } from './Backers';
import { MovesPanel } from './Moves';

// You write in pen blue; your main opponent is stamp red.
export const CAND_COLORS = ['#1d3fb8', '#c2281f', '#8a5a00', '#6b3fa0'];
// The 50 states and D.C. on a 12-column tile grid, roughly where they sit on the map.
const TILE_ROWS = [
  'AK . . . . . . . . . . ME',
  '. . . . . WI . . . VT NH .',
  'WA ID MT ND MN IL MI . NY MA . .',
  'OR NV WY SD IA IN OH PA NJ CT RI .',
  'CA UT CO NE MO KY WV VA MD DE . .',
  '. AZ NM KS AR TN NC SC DC . . .',
  '. . . OK LA MS AL GA . . . .',
  'HI . . TX . . . . FL . . .',
];
const TILE_POS: Record<string, { gridColumn: number; gridRow: number }> = {};
TILE_ROWS.forEach((row, r) => row.split(' ').forEach((code, c) => { if (code !== '.') TILE_POS[code] = { gridColumn: c + 1, gridRow: r + 1 }; }));
export const tilePos = (id: string) => TILE_POS[id.slice(3).toUpperCase()] ?? {};
/** "us-ny" → "NY": the short name that fits on a small tile. */
export const postal = (id: string) => id.slice(3).toUpperCase();

/** Electoral votes so far: you from the left, your opponent from the right, and the line to cross. */
export function EvBar({ ev, need, total = 538, names }: { ev: number[]; need: number; total?: number; names: string[] }) {
  return (
    <div className="evbar-wrap">
      <div className="evbar-nums">
        <span style={{ color: CAND_COLORS[0] }}><b>{ev[0]}</b> {names[0]}</span>
        <span className="muted small">{need} to win</span>
        <span style={{ color: CAND_COLORS[1] }}>{names[1]} <b>{ev[1]}</b></span>
      </div>
      <div className="evbar" role="img" aria-label={`${ev[0]} electoral votes to ${ev[1]}; ${need} needed`}>
        <i style={{ width: `${(ev[0]! / total) * 100}%`, background: CAND_COLORS[0] }} />
        <i className="right" style={{ width: `${(ev[1]! / total) * 100}%`, background: CAND_COLORS[1] }} />
        <span className="evbar-mid" />
      </div>
    </div>
  );
}

export function CampaignView({ state, update }: { state: GameState; update: Update }) {
  return (
    <>
      {state.race ? <RaceView state={state} race={state.race} /> : <Standing state={state} />}
      <MovesPanel state={state} update={update} />
      <BackersPanel state={state} update={update} />
      <RaceExtras state={state} update={update} />
    </>
  );
}

function Standing({ state }: { state: GameState }) {
  const place = placeOf(state);
  const up = state.career.target ? placeDef(state.career.target) : undefined;
  const compact = isNation(place);
  const exec = state.seat === 'mayor';
  const next = `${state.seat === 'mayor' ? 'You are up for re-election' : 'Your seat is up'} on ${formatDay(state.term.electionDay)}.` +
    (up ? ` The race for ${up.title.toLowerCase()}${up.id !== place.id ? ` of ${up.name}` : ''} is in November ${state.career.mayorYear}${state.day < openingDay(state) ? `; it opens ${formatDay(openingDay(state))}` : ''}.` : '');
  return (
    <div className="two">
      <section className="panel">
        <div className="eyebrow">Across {place.name}</div>
        <h2>How each {unitName(place)} sees you</h2>
        <div className={`wardmap ${compact ? 'compact' : ''}`}>
          {place.districts.map((d) => {
            const o = state.opinion[d.id]!;
            const a = districtApproval(state, d.id);
            if (compact) {
              const v = exec ? a : o.rec * 100;
              return (
                <div key={d.id} className={`wtile mini ${d.id === state.player.districtId && !exec ? 'home' : ''}`} title={`${d.name}: ${v.toFixed(0)}% ${exec ? 'approve of you' : 'know you'} · ${d.ev} electoral votes`} style={{ ...tilePos(d.id), background: `color-mix(in srgb, ${exec ? (a >= 50 ? 'var(--good)' : 'var(--bad)') : 'var(--gold)'} ${Math.round(exec ? Math.min(45, Math.abs(a - 50) * 2.5) : o.rec * 45)}%, var(--panel))` }}>
                  <strong>{postal(d.id)}</strong>
                  <span>{v.toFixed(0)}%</span>
                </div>
              );
            }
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
            <strong>{h.title ?? (h.office === 'mayor' ? place.title : 'Council')} {h.year}</strong>
            <span className="muted small">{(h.share * 100).toFixed(1)}%{h.ev !== undefined ? ` · ${h.ev} electoral votes` : ''}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

function RaceView({ state, race }: { state: GameState; race: Race }) {
  const place = placeDef(race.placeId);
  const now = decided(raceIntention(state, race));
  const ec = race.ec ? electoral(state, race) : undefined;
  const last = (n: string) => n.split(' ').pop()!;
  return (
    <div className="campaign">
      <section className="panel race-head">
        <div>
          <div className="eyebrow">{race.office === 'mayor' ? `${place.title} of ${place.name}` : 'Your seat'} · Election {formatDay(race.electionDay)}</div>
          <h2>{Math.round(winChance(state, race) * 100)}% chance to win</h2>
          {ec && <p className="small">Presidents are chosen state by state: win a state, take all its electoral votes.</p>}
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
          <h2>{ec ? 'If the election were today' : race.districts.length > 1 ? 'Where you stand' : 'Your seat'}</h2>
          {ec && <EvBar ev={ec.ev} need={ec.need} total={ec.total} names={race.candidates.map((c) => (c.player ? 'You' : last(c.name)))} />}
          <div className={`wardmap ${ec ? 'compact' : ''}`}>
            {race.districts.map((id) => {
              const d = decided(districtIntention(state, race, id).shares);
              const lead = d.indexOf(Math.max(...d));
              const margin = Math.max(...d) - [...d].sort((a, b) => b - a)[1]!;
              if (ec) {
                return (
                  <div key={id} className={`wtile mini ${margin < 0.04 ? 'tossup' : ''}`} title={`${districtName(state, id)}: you ${(d[0]! * 100).toFixed(0)}%, ${last(race.candidates[1]!.name)} ${(d[1]! * 100).toFixed(0)}% · ${Math.round(state.opinion[id]!.rec * 100)}% know you`} style={{ ...tilePos(id), borderColor: CAND_COLORS[lead], background: `color-mix(in srgb, ${CAND_COLORS[lead]} ${Math.round(Math.min(45, 6 + margin * 260))}%, var(--panel))` }}>
                    <strong>{postal(id)}</strong>
                    <span>{evOf(state, id)}</span>
                  </div>
                );
              }
              return (
                <div key={id} className="wtile" style={{ borderColor: CAND_COLORS[lead], background: `color-mix(in srgb, ${CAND_COLORS[lead]} ${Math.round(6 + margin * 100)}%, var(--panel))` }}>
                  <strong>{districtName(state, id)}</strong>
                  <div className="wtile-big">{(d[0]! * 100).toFixed(0)}%</div>
                  <div className="small">{lead === 0 ? 'You lead' : `${race.candidates[lead]!.name.split(' ').pop()} leads`}</div>
                  <div className="muted small">know you {Math.round(state.opinion[id]!.rec * 100)}%</div>
                </div>
              );
            })}
          </div>
          {ec && <p className="muted small">Each tile is a state and its electoral votes, in the color of whoever leads. A dashed edge means it is within four points. Hover for the numbers.</p>}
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
