// You: who you are, what you are good at, what that buys you, and how to get better.
import { formatDay } from '../../engine/calendar';
import { fundsScale, placeOf } from '../../engine/core';
import { enroll, trainingError } from '../../engine/sim';
import {
  ageOn, appealMult, courtShield, dealMult, fameMult, fundraiseMult, GENDERS, lobbyMult, profileOf, skill, SKILL_MAX, SKILLS, skillName, stageMult, trainingDef, trainingGain, TRAININGS,
  ownSkill,
} from '../../engine/skills';
import type { GameState } from '../../engine/types';
import { memberTitle } from '../../world/places';
import { play } from '../audio';
import type { Update } from '../Game';

const pctOf = (m: number) => `${m >= 1 ? '+' : '−'}${Math.abs(Math.round((m - 1) * 100))}%`;
const dollars = (n: number) => `$${n.toLocaleString()}`;

export function SkillBar({ value, max = SKILL_MAX }: { value: number; max?: number }) {
  return (
    <span className="skill-bar" role="img" aria-label={`${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < Math.floor(value) ? 'on' : i < value ? 'half' : ''} />)}
    </span>
  );
}

export function YouView({ state, update }: { state: GameState; update: Update }) {
  const place = placeOf(state);
  const p = state.player;
  const prof = profileOf(p.profile);
  const tr = state.training;
  const effects: [string, number, string][] = [
    ['Meeting voters', appealMult(state), 'Rallies, canvasses, office hours, town halls. Charisma and negotiation.'],
    ['Getting known', fameMult(state), 'How fast a district learns your name. Attractiveness and charisma.'],
    ['Fundraisers', fundraiseMult(state), 'What a dinner brings in. Charisma and oratory.'],
    ['Lobbying colleagues', lobbyMult(state), 'How far a coffee or a hard conversation moves a vote. Charisma and attractiveness.'],
    ['Deals with interest groups', dealMult(state), 'What they pay for the same promise. Intelligence and negotiation.'],
    ['On stage', stageMult(state), 'Press conferences, interviews, fewer gaffes. Oratory and charisma.'],
  ];
  return (
    <div className="you">
      <section className="panel">
        <div className="eyebrow">{state.seat === 'mayor' ? place.title : memberTitle(place)} · {p.party === 'D' ? 'Democrat' : p.party === 'R' ? 'Republican' : 'Independent'}</div>
        <h2>{p.name}</h2>
        <p className="lead">{ageOn(state, state.day)} years old{p.gender ? ` · ${GENDERS.find((g) => g.id === p.gender)?.name.toLowerCase()}` : ''}{prof ? ` · ${prof.name.toLowerCase()} before politics` : ''}</p>
        {prof && <p className="muted small">{prof.note}</p>}
        <div className="skills">
          {SKILLS.map((s) => (
            <div key={s.id} className="skill-row" title={s.note}>
              <strong>{s.name}</strong>
              <SkillBar value={skill(state, s.id)} />
              <b title={skill(state, s.id) > ownSkill(state, s.id) ? `${ownSkill(state, s.id)} of your own, the rest from your staff` : undefined}>
                {Math.round(skill(state, s.id) * 10) / 10}
                {skill(state, s.id) > ownSkill(state, s.id) && <span className="skill-staff"> +staff</span>}
              </b>
              <span className="muted small">{s.note}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Five is ordinary. Each point above or below moves the things that skill touches. Staff you hire on the My team page add to these.</p>
      </section>

      <div className="two">
        <section className="panel">
          <h2>What your skills are doing</h2>
          {effects.map(([name, m, line]) => (
            <div key={name} className="effect-row" title={line}>
              <span>{name}<span className="muted small"> · {line.split('. ')[1]}</span></span>
              <b className={m > 1.02 ? 'good-text' : m < 0.98 ? 'bad-text' : 'muted'}>{Math.abs(m - 1) < 0.005 ? 'as normal' : pctOf(m)}</b>
            </div>
          ))}
          <div className="effect-row" title="Bills you write in an area start with more (or fewer) votes, and work better once passed.">
            <span>Your own bills<span className="muted small"> · knowledge of the area, oratory and intelligence</span></span>
            <b className="muted">see each measure</b>
          </div>
          {Math.abs(courtShield(state)) > 0.05 && (
            <div className="effect-row"><span>Decrees in court<span className="muted small"> · legal knowledge</span></span><b className={courtShield(state) > 0 ? 'good-text' : 'bad-text'}>{courtShield(state) > 0 ? 'struck down less often' : 'struck down more often'}</b></div>
          )}
        </section>

        <section className="panel">
          <h2>Improve yourself</h2>
          {tr ? (
            <p className="lead">You are taking the <b>{trainingDef(tr.id).name.toLowerCase()}</b>: {tr.left} session{tr.left === 1 ? '' : 's'} left, done by {formatDay(tr.end, false)}. Its {trainingDef(tr.id).slot}s are taken on your calendar.</p>
          ) : (
            <p className="muted small">One course at a time. It takes the same part of every weekday until it is done, costs money from your own pocket, and wears you out a little.</p>
          )}
          <div className="courses">
            {TRAININGS.map((t) => {
              const err = trainingError(state, t.id);
              const now = ownSkill(state, t.skill);
              const gain = trainingGain(now);
              return (
                <div key={t.id} className={`course ${tr?.id === t.id ? 'on' : ''}`}>
                  <div>
                    <strong>{t.name}</strong>
                    <div className="muted small">{t.note}</div>
                    <div className="small">{skillName(t.skill)} {now} → <b className="good-text">{Math.min(SKILL_MAX, now + gain)}</b> · {t.sessions} {t.slot}s · {dollars(t.cost)}{fundsScale(state) > 1 ? ' of your own' : ''}</div>
                  </div>
                  <button className="btn small" disabled={!!err} title={err} onClick={() => { play('click'); update(enroll(state, t.id)); }}>{tr?.id === t.id ? 'Enrolled' : 'Enroll'}</button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
