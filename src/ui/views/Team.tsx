// My team: the staff you hire and pay yourself, and (in an executive office) the people you appoint to run departments.
import { FOCUS } from '../../engine/backing';
import { useState } from 'react';
import { formatDay } from '../../engine/calendar';
import { fundsLabel, placeOf } from '../../engine/core';
import { appoint, APPOINT_COST, appointError, competenceRange, postsOf, postTitle } from '../../engine/team';
import { ownSkill, skillName } from '../../engine/skills';
import { BANDS, CATEGORIES, CONTACT_REL, qualityRange, rankName, rankOf, roleDef, ROLES, rolesFor, staffCap, staffOf, type Band, type Category, type RoleId } from '../../engine/staff';
import { benefits, closeJob, contactOffer, dismiss, hire, hireError, invite, inviteError, openError, openJob, payroll, salaryLabel } from '../../engine/staffing';
import type { Appointee, GameState } from '../../engine/types';
import { GROUPS, INDICATORS } from '../../world/groups';
import { isState, theBody } from '../../world/places';
import { play } from '../audio';
import type { Update } from '../Game';
import { PartyTab } from './Party';
import { Briefcase, Flag } from 'lucide-react';
import { PageTabs, usePageTab } from '../kit';
import { Face } from '../art';

const loyaltyWord = (l: number) => (l >= 0.75 ? 'Loyal' : l >= 0.5 ? 'Steady' : 'Restless');

export function TeamView({ state, update }: { state: GameState; update: Update }) {
  const [tab, setTab] = usePageTab<'staff' | 'party'>('team', 'staff');
  const st = staffOf(state);
  return (
    <>
      <PageTabs label="My team" value={tab} onChange={setTab} tabs={[
        { id: 'staff', name: 'Staff', icon: Briefcase, count: st.hired.length || undefined },
        { id: 'party', name: 'Party', icon: Flag },
      ]} />
      {tab === 'staff' ? (
        <div className="team-page tab-body" key="staff">
          <Staff state={state} update={update} />
          <Contacts state={state} update={update} />
          {state.team && <Appointees state={state} update={update} />}
        </div>
      ) : <div className="tab-body" key="party"><PartyTab state={state} update={update} /></div>}
    </>
  );
}

/** Create new position: what kind, which job, how senior. */
function Creator({ state, update, onDone }: { state: GameState; update: Update; onDone: () => void }) {
  const [cat, setCat] = useState<Category>();
  const [role, setRole] = useState<RoleId>();
  const rank = rankOf(state);
  const r = role ? roleDef(role) : undefined;
  return (
    <section className="panel creator">
      <div className="creator-head">
        <h2>Create new position</h2>
        <button className="btn small ghost" onClick={onDone}>Cancel</button>
      </div>
      <div className="creator-steps">
        <div>
          <div className="eyebrow">1 · What kind</div>
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`choice${cat === c.id ? ' on' : ''}`} onClick={() => { play('click'); setCat(c.id); setRole(undefined); }}>
              <strong>{c.name}</strong>
              <span className="muted small">{c.note}</span>
            </button>
          ))}
        </div>
        <div>
          <div className="eyebrow">2 · Which job</div>
          {!cat && <p className="muted small">Pick a kind first.</p>}
          {cat && ROLES.filter((x) => x.category === cat).map((x) => {
            const locked = rank < x.minRank;
            const have = staffOf(state).hired.filter((h) => h.role === x.id).length;
            return (
              <button key={x.id} className={`choice${role === x.id ? ' on' : ''}`} disabled={locked} onClick={() => { play('click'); setRole(x.id); }}>
                <strong>{x.name}{have ? <span className="muted small"> · you have {have}</span> : null}</strong>
                <span className="muted small">{locked ? `Open to a ${rankName(x.minRank)} and above.` : x.note}</span>
              </button>
            );
          })}
        </div>
        <div>
          <div className="eyebrow">3 · How senior</div>
          {!r && <p className="muted small">Then pick the job.</p>}
          {r && BANDS.map((b, i) => {
            const err = openError(state, r.id);
            return (
              <button key={b.name} className="choice" disabled={!!err} title={err} onClick={() => { play('stamp'); update(openJob(state, r.id, i as Band)); onDone(); }}>
                <strong>{b.name} <span className="muted small">about {salaryLabel(state, { salary: b.salary })} a month</span></strong>
                <span className="muted small">{['Cheap and keen. Expect one or two stars, now and then three.', 'Has done the job before. Usually two to four stars.', 'The best you can get. Three stars and up, and they do the most.'][i]}</span>
              </button>
            );
          })}
          {r && openError(state, r.id) && <p className="bad-text small">{openError(state, r.id)}.</p>}
          {r?.term && <p className="muted small">A {r.term}-month contract: they leave when it is done.</p>}
          {r && staffOf(state).hired.some((h) => h.role === r.id) && <p className="muted small">A second person in the same job adds about 60% of what the first does; a third, about a third.</p>}
        </div>
      </div>
    </section>
  );
}

function Staff({ state, update }: { state: GameState; update: Update }) {
  const [creating, setCreating] = useState(false);
  const st = staffOf(state);
  const cap = staffCap(state);
  const used = st.hired.length + st.openings.length;
  const monthly = payroll(state);
  return (
    <div className="team staff">
      <section className="panel staff-head">
        <div>
          <div className="eyebrow">Your own staff</div>
          <h2>{st.hired.length ? `${st.hired.length} on the payroll` : 'Nobody on the payroll yet'}</h2>
          <p className="muted small">
            You start with no positions. Create one, choose how senior it is, and résumés come in within a week. Salaries come out of your war chest on the 1st of every month. The more a job pays, the better the applicants and the more they do for you.
          </p>
          {!creating && <button className="btn primary" disabled={used >= cap} title={used >= cap ? `Your office has room for ${cap} positions` : undefined} onClick={() => { play('click'); setCreating(true); }}>Create new position</button>}
        </div>
        <div className="staff-tiles">
          <div><span className="muted small">Payroll</span><strong>{fundsLabel(state, monthly)}<small> a month</small></strong></div>
          <div><span className="muted small">War chest</span><strong>{fundsLabel(state, state.stats.funds)}</strong></div>
          <div><span className="muted small">Positions</span><strong>{used} of {cap}</strong></div>
        </div>
      </section>
      {creating && <Creator state={state} update={update} onDone={() => setCreating(false)} />}
      {used > 0 && (
        <div className="staff-grid">
          {st.openings.map((o) => {
            const r = roleDef(o.role);
            return (
              <section key={o.id} className="panel staff-card">
                <div className="eyebrow">{r.name} · {BANDS[o.band]!.name.toLowerCase()} · open</div>
                {o.candidates.length ? (
                  <>
                    <p className="muted small">Résumés are in. Open until {formatDay(o.until, false)}.</p>
                    {o.candidates.map((c) => {
                      const [lo, hi] = qualityRange(c);
                      const err = hireError(state, o.id, c.id);
                      return (
                        <div key={c.id} className="applicant">
                          <div className="applicant-top">
                            <strong className="with-face"><Face name={c.name} party="I" size={28} ring={false} />{c.name}</strong>
                            <span className="stars small" title={`Somewhere between ${lo} and ${hi} of 5`}>
                              {'★'.repeat(lo)}<span className="stars-maybe">{'★'.repeat(hi - lo)}</span><span className="stars-empty">{'★'.repeat(5 - hi)}</span>
                            </span>
                          </div>
                          <div className="muted small">
                            {c.gender === 'woman' ? 'She asks' : 'He asks'} {salaryLabel(state, c)} a month{c.ties ? ` · trusted by ${GROUPS[c.ties].name.toLowerCase()}` : ''}{c.focus ? ` · ${FOCUS[c.focus].name.toLowerCase()}: ${FOCUS[c.focus].line.toLowerCase()}` : ''}
                          </div>
                          <div className="small perks-line">{lo === hi ? '' : 'At least: '}{benefits(state, c, lo).join(' · ')}</div>
                          <button className="btn small" disabled={!!err} title={err ?? 'The first month is paid today'} onClick={() => { play('stamp'); update(hire(state, o.id, c.id)); }}>Hire</button>
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <>
                    <h3>Waiting for résumés</h3>
                    <p className="muted small">They are due {formatDay(o.ready, false)}.</p>
                  </>
                )}
                <button className="btn small ghost" onClick={() => { play('click'); update(closeJob(state, o.id)); }}>Close the position</button>
              </section>
            );
          })}
          {st.hired.map((s) => (
            <section key={s.id} className="panel staff-card filled">
              <div className="staff-who"><Face name={s.name} party="I" size={48} ring={false} /><div><div className="eyebrow">{roleDef(s.role).name}</div>
              <h3>{s.name}</h3></div></div>
              <Stars n={s.quality} />
              <div className="muted small">
                {BANDS[s.band]!.name} · {salaryLabel(state, s)} a month · {s.until ? `contract ends ${formatDay(s.until, false)}` : `since ${formatDay(s.since ?? 0, false)}`}
                {s.from ? ` · from ${s.from}` : ''}
              </div>
              <ul className="perks">{benefits(state, s).map((b) => <li key={b}>{b}</li>)}</ul>
              <button className="btn small ghost" title="They are owed a month's severance" onClick={() => { play('click'); update(dismiss(state, s.id)); }}>Let go</button>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/** Former colleagues: no posting needed, and you know exactly how good they are. */
function Contacts({ state, update }: { state: GameState; update: Update }) {
  const list = [...(state.contacts ?? [])].sort((a, b) => b.level - a.level || b.rel - a.rel);
  const [pick, setPick] = useState<Record<string, RoleId>>({});
  return (
    <section className="panel contacts">
      <div className="eyebrow">People you served with</div>
      {list.length === 0 ? (
        <p className="muted small">
          Everyone you serve with is good at something: the Legislation page shows what each colleague is known for. When you move up to a bigger office, the ones you got on with
          will come and work for you if you ask, with no posting and no guessing.
        </p>
      ) : (
        <table className="tbl">
          <thead><tr><th>Name</th><th>From</th><th>Known for</th><th>You and them</th><th>Bring them in as</th><th /></tr></thead>
          <tbody>
            {list.map((c) => {
              const roles = rolesFor(c.skill);
              const role = pick[c.id] ?? roles.find((r) => !openError(state, r)) ?? roles[0]!;
              const err = inviteError(state, c.id, role);
              return (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td className="muted small">{c.from}</td>
                  <td>{skillName(c.skill)} <b>{c.level}</b><span className="muted small">/20</span> <span className="muted small">(yours: {Math.floor(ownSkill(state, c.skill))})</span></td>
                  <td className={c.rel >= CONTACT_REL ? 'good' : 'muted'}>{c.rel >= 40 ? 'Close' : c.rel >= CONTACT_REL ? 'On good terms' : c.rel > -15 ? 'Barely knew each other' : 'Bad blood'}</td>
                  <td>
                    <select value={role} onChange={(e) => setPick({ ...pick, [c.id]: e.target.value as RoleId })}>
                      {roles.map((r) => <option key={r} value={r}>{roleDef(r).name}</option>)}
                    </select>
                  </td>
                  <td>
                    <button className="btn small" disabled={!!err} title={err ?? benefits(state, contactOffer(c, role)).join(' · ')} onClick={() => { play('stamp'); update(invite(state, c.id, role)); }}>
                      Hire · {salaryLabel(state, contactOffer(c, role))}/mo
                    </button>
                    {err && <div className="muted small">{err}</div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Appointees({ state, update }: { state: GameState; update: Update }) {
  const place = placeOf(state);
  const team = state.team!;
  const err = appointError(state);
  return (
    <div className="team">
      <h2 className="team-title">{isState(place) || place.level ? 'Your cabinet' : 'Your department heads'}</h2>
      <p className="muted">
        Your people decide how much of every dollar turns into results: each star above three lifts their services, each below drags them. Naming someone costs {APPOINT_COST} political capital
        {isState(place) ? `, and ${theBody(place)} must confirm them: an angry one will refuse.` : '.'}
      </p>
      {postsOf(place).map((p) => {
        const a = team.posts[p.id];
        const effect = a ? (a.competence - 3) * 2 : -4;
        return (
          <section key={p.id} className="panel dept-card">
            <div className="dept-head">
              <div>
                <div className="eyebrow">{postTitle(place, p.id)}</div>
                {a ? (
                  <>
                    <h2>{a.name}</h2>
                    <Stars n={a.competence} />
                    <div className="muted small">{loyaltyWord(a.loyalty)} · since {formatDay(a.since, false)}</div>
                  </>
                ) : (
                  <>
                    <h2 className="bad-text">Nobody in the job</h2>
                    <div className="muted small">The work drifts until you name someone.</div>
                  </>
                )}
              </div>
              <div className="dept-target">
                <div className="muted small">{p.ind.map((i) => INDICATORS[i].name).join(', ')}</div>
                <div className={`ind-value ${effect > 0 ? 'good' : effect < 0 ? 'bad' : ''}`}>{effect > 0 ? '+' : effect < 0 ? '−' : ''}{Math.abs(effect)}</div>
              </div>
            </div>
            <div className="cands">
              {(team.shortlist[p.id] ?? []).map((c) => (
                <Candidate key={c.id} c={c} disabled={!!err} title={err} onHire={() => { play('click'); update(appoint(state, p.id, c.id)); }} />
              ))}
              {!(team.shortlist[p.id] ?? []).length && <p className="muted small">Nobody else will take the job right now.</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <div className="stars" role="img" aria-label={`${n} of 5`}>
      {'★'.repeat(n)}
      <span className="stars-empty">{'★'.repeat(5 - n)}</span>
    </div>
  );
}

function Candidate({ c, disabled, title, onHire }: { c: Appointee; disabled: boolean; title?: string; onHire: () => void }) {
  const [lo, hi] = competenceRange(c);
  return (
    <div className="cand-card">
      <strong className="with-face"><Face name={c.name} party="I" size={28} ring={false} />{c.name}</strong>
      <div className="stars small" title={lo === hi ? `About ${lo} of 5` : `Somewhere between ${lo} and ${hi} of 5`}>
        {'★'.repeat(lo)}
        <span className="stars-maybe">{'★'.repeat(hi - lo)}</span>
        <span className="stars-empty">{'★'.repeat(5 - hi)}</span>
        <span className="muted small"> {lo === hi ? lo : `${lo}–${hi}`}</span>
      </div>
      <div className="muted small">{loyaltyWord(c.loyalty)}</div>
      <button className="btn small" disabled={disabled} title={title ?? `Appoint (${APPOINT_COST} capital)`} onClick={onHire}>Appoint</button>
    </div>
  );
}
