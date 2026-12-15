// You: who you are, what you are good at, what that buys you, and how to get better.
import { gradeOf } from '../../engine/card';
import { areasOf } from '../../world/levers';
import { StanceBar } from '../AreaWindow';
import { formatDay } from '../../engine/calendar';
import { fundsScale, placeOf } from '../../engine/core';
import { enroll, trainingError } from '../../engine/sim';
import {
  ageOn, appealMult, COURSE_CAP, courseGain, courtShield, dealMult, fameMult, fundraiseMult, GENDERS, lobbyMult, ownSkill, parOf, profileOf, shown, skill, SKILL_MAX, SKILLS, skillName, stageMult, STRENGTHS,
  strengthsOf, trainingDef, TRAININGS,
} from '../../engine/skills';
import type { GameState } from '../../engine/types';
import { memberTitle } from '../../world/places';
import { play } from '../audio';
import type { Update } from '../Game';
import { ClipboardList, Gauge, GraduationCap, Sparkles } from 'lucide-react';
import { Hint, PageTabs, TabBody, usePageTab } from '../kit';
import { Badge } from '../art';

const pctOf = (m: number) => `${m >= 1 ? '+' : '−'}${Math.abs(Math.round((m - 1) * 100))}%`;
const dollars = (n: number) => `$${n.toLocaleString()}`;
const trim = (x: number) => String(Math.round(x * 100) / 100);

/** Twenty boxes: your own skill in ink, what your staff add in pen blue, and a mark where your office expects you to be. */
export function SkillBar({ value, own = value, par, max = SKILL_MAX }: { value: number; own?: number; par?: number; max?: number }) {
  return (
    <span className="skill-bar" role="img" aria-label={`${shown(value)} of ${max}${par ? `; your office expects ${par}` : ''}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={`${i < shown(own) ? 'on' : i < shown(value) ? 'staff' : ''}${par === i + 1 ? ' par' : ''}`} />)}
    </span>
  );
}

export function YouView({ state, update }: { state: GameState; update: Update }) {
  const place = placeOf(state);
  const p = state.player;
  const prof = profileOf(p.profile);
  const tr = state.training;
  const par = parOf(state);
  const staffAdds = (id: Parameters<typeof skill>[1]) => skill(state, id) - ownSkill(state, id);
  const strong = strengthsOf(state);
  const effects: [string, number, string][] = [
    ['Meeting voters', appealMult(state), 'Rallies, canvasses, office hours, town halls. Charisma and negotiation.'],
    ['Getting known', fameMult(state), 'How fast a district learns your name. Attractiveness and charisma.'],
    ['Fundraisers', fundraiseMult(state), 'What a dinner brings in. Charisma and oratory.'],
    ['Lobbying colleagues', lobbyMult(state), 'How far a coffee or a hard conversation moves a vote. Charisma and attractiveness.'],
    ['Deals with interest groups', dealMult(state), 'What they pay for the same promise. Intelligence and negotiation.'],
    ['On stage', stageMult(state), 'Press conferences, interviews, fewer gaffes. Oratory and charisma.'],
  ];
  const [tab, setTab] = usePageTab<'skills' | 'record' | 'effects' | 'train'>('you', 'skills');
  return (
    <div className="you">
      <section className="panel you-card">
        <Badge name={p.name} party={p.party} size={72} />
        <div>
          <h2>{p.name}</h2>
          <p className="muted">{state.seat === 'mayor' ? place.title : memberTitle(place)} · {p.party === 'D' ? 'Democrat' : p.party === 'R' ? 'Republican' : 'Independent'}</p>
          <p className="small">{ageOn(state, state.day)} years old{p.gender ? ` · ${GENDERS.find((g) => g.id === p.gender)?.name.toLowerCase()}` : ''}{prof ? ` · ${prof.name.toLowerCase()} before politics` : ''}</p>
        </div>
      </section>
      <PageTabs label="You" value={tab} onChange={setTab} tabs={[
        { id: 'skills', name: 'Skills', icon: Sparkles },
        { id: 'record', name: 'Your record', icon: ClipboardList },
        { id: 'effects', name: 'What skills do', icon: Gauge },
        { id: 'train', name: 'Courses', icon: GraduationCap, alert: !!tr },
      ]} />
      <TabBody id={tab}>
      {tab === 'skills' && (
      <section className="panel">
        <div className="skills">
          {SKILLS.map((s) => (
            <div key={s.id} className="skill-row" title={s.note}>
              <strong>{s.name}{strong.includes(s.id) && <span className="tag strength" title="One of your three strengths: it learns at full speed, all the way to 20">strength</span>}</strong>
              <SkillBar value={skill(state, s.id)} own={ownSkill(state, s.id)} par={par} />
              <b className={shown(skill(state, s.id)) >= par ? '' : 'bad-text'} title={`${ownSkill(state, s.id).toFixed(1)} of your own${staffAdds(s.id) ? `, ${staffAdds(s.id).toFixed(1)} from your staff` : ''}`}>
                {shown(skill(state, s.id))}
                {staffAdds(s.id) >= 1 && <span className="skill-staff"> {shown(ownSkill(state, s.id))}+{shown(skill(state, s.id)) - shown(ownSkill(state, s.id))}</span>}
              </b>
              <span className="muted small">{s.note}</span>
            </div>
          ))}
        </div>
        <Hint label="How skills work"><p className="small">
          Skills run from 1 to 20. Your office expects about <b>{par}</b> (the blue mark), and every office above it expects three more: each point over or under moves the things that skill touches.
          You get better by doing the work and by taking courses, slowly once you are past 14. Your {STRENGTHS} best skills are your strengths and can reach 20; the rest learn at half speed, and no
          course takes them past {COURSE_CAP}. What you lack, your staff can add (in blue).
        </p></Hint>
      </section>
      )}

      {tab === 'record' && (
      <section className="panel record-table">
        <h2>What you are known for</h2>
        <Hint><p className="small">
          It starts blank. Proposing something moves it a little; getting it passed, and delivered on time and as promised, moves it a lot. Failures and broken promises pull it down. Where you stand comes from
          the side your measures take. Voters who care about an area and lean your way like you more for it, and the record follows you to every office you run for.
        </p></Hint>
        <table className="tbl">
          <thead><tr><th>Area</th><th>Grade</th><th>Progressive ← → Conservative</th><th>Where you stand</th><th>So far</th></tr></thead>
          <tbody>
            {areasOf(place).map((a) => {
              const g = gradeOf(state, a.id);
              const c = g.card;
              return (
                <tr key={a.id}>
                  <td><strong>{a.name}</strong></td>
                  <td><b className={`rec-grade ${g.score === undefined ? 'na' : g.score >= 72 ? 'good' : g.score < 48 ? 'bad' : ''}`}>{g.letter}</b></td>
                  <td><StanceBar lean={g.lean} blank={g.score === undefined} /></td>
                  <td className={g.score === undefined ? 'muted small' : 'small'}>{g.stance}</td>
                  <td className="muted small">
                    {c ? [c.passed ? `${c.passed} passed` : '', c.delivered ? `${c.delivered} delivered${c.late ? ` (${c.late} late)` : ''}` : '', c.failed ? `${c.failed} failed` : '', !c.passed && !c.delivered && !c.failed ? 'votes and proposals only' : ''].filter(Boolean).join(' · ') : 'nothing yet'}
                    {Math.abs(g.results) >= 1 ? ` · the area itself ${g.results > 0 ? 'up' : 'down'} ${Math.abs(g.results).toFixed(0)} on your watch` : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      )}

      {tab === 'effects' && (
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
      )}

      {tab === 'train' && (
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
              const gain = courseGain(state, t.skill);
              return (
                <div key={t.id} className={`course ${tr?.id === t.id ? 'on' : ''}`}>
                  <div>
                    <strong>{t.name}</strong>
                    <div className="muted small">{t.note}</div>
                    <div className="small">{skillName(t.skill)} {gain > 0 ? <>{trim(now)} → <b className="good-text">{trim(Math.min(SKILL_MAX, now + gain))}</b></> : <>{trim(now)}: nothing more a course can teach</>} · {t.sessions} {t.slot}s · {dollars(t.cost)}{fundsScale(state) > 1 ? ' of your own' : ''}</div>
                  </div>
                  <button className="btn small" disabled={!!err} title={err} onClick={() => { play('click'); update(enroll(state, t.id)); }}>{tr?.id === t.id ? 'Enrolled' : 'Enroll'}</button>
                </div>
              );
            })}
          </div>
        </section>
      )}
      </TabBody>
    </div>
  );
}
