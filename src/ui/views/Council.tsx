// The council: members, the agenda, and how close they are to acting against you.
import { formatDay } from '../../engine/calendar';
import { districtName } from '../../engine/campaign';
import { actionError, pendingProposals, proposalTitle, scheduleAction, sponsorName, TUNING, whip } from '../../engine/sim';
import { placeOf } from '../../engine/core';
import { cap, isNation, isState, theBody, unitName } from '../../world/places';
import type { GameState, Member } from '../../engine/types';
import { leanWord, WhipBar } from '../bits';
import type { Update } from '../Game';

const PARTY: Record<string, string> = { D: 'Dem', R: 'Rep', I: 'Ind' };
const stance = (m: Member) => `${m.econ < -0.25 ? 'spends' : m.econ > 0.25 ? 'saves' : 'moderate'} · ${m.soc < -0.25 ? 'progressive' : m.soc > 0.25 ? 'conservative' : 'centrist'}`;

export function CouncilView({ state, update }: { state: GameState; update: Update }) {
  const open = pendingProposals(state);
  const past = state.proposals.filter((p) => p.status !== 'pending' && p.status !== 'desk').sort((a, b) => b.voteDay - a.voteDay).slice(0, 8);
  const lobbyErr = actionError(state, 'lobby');
  const coffeeErr = actionError(state, 'coffee');
  const pol = state.politics;
  const mayor = state.seat === 'mayor';
  const place = placeOf(state);
  const st = isState(place);
  const mood = pol.anger >= TUNING.angerRemoval ? 'Moving to remove you' : pol.anger >= TUNING.angerCensure ? 'Censured you' : pol.anger >= TUNING.angerWarn ? 'Openly hostile' : pol.anger >= 20 ? 'Irritated' : 'Calm';

  return (
    <div className="council">
      {mayor && (
        <section className="panel anger-panel">
          <div>
            <div className="eyebrow">{cap(theBody(place))}’s patience</div>
            <h2 className={pol.anger >= TUNING.angerWarn ? 'bad-text' : ''}>{mood}</h2>
            <p className="muted small">Decrees and vetoes raise it; time cools it. {pol.decrees} decree{pol.decrees === 1 ? '' : 's'}, {pol.vetoes} veto{pol.vetoes === 1 ? '' : 'es'} so far.</p>
          </div>
          <div className="anger-meter" role="img" aria-label={`Anger ${Math.round(pol.anger)} of 100`}>
            <i style={{ width: `${pol.anger}%` }} />
            <span style={{ left: `${TUNING.angerWarn}%` }}>warning</span>
            <span style={{ left: `${TUNING.angerCensure}%` }}>censure</span>
            <span style={{ left: `${TUNING.angerRemoval}%` }}>removal</span>
          </div>
        </section>
      )}

      <section className="panel">
        <h2>On the agenda</h2>
        {!open.length && <p className="muted">Nothing is before {theBody(place)}. {mayor ? 'Send a change from Policies.' : 'Sponsor a change from Policies.'}</p>}
        {open.map((p) => {
          const w = whip(state, p);
          return (
            <details key={p.uid} className="bill">
              <summary>
                <div className="bill-sum">
                  <div>
                    <strong>{proposalTitle(p)}</strong>
                    <div className="muted small">{sponsorName(state, p.sponsor)} · vote {formatDay(p.voteDay, false)}</div>
                  </div>
                  <WhipBar rows={w.rows} expected={w.expectedYes} you={!mayor} total={w.total} need={w.majority} />
                </div>
              </summary>
              <table className="tbl">
                <tbody>
                  {w.rows.slice().sort((x, y) => Math.abs(x.p - 0.5) - Math.abs(y.p - 0.5)).map(({ member: m, p: chance }) => (
                    <tr key={m.id}>
                      <td>{m.name}</td>
                      <td className="muted small">{districtName(state, m.districtId)}</td>
                      <td><span className={`lean l-${leanWord(chance).replace(' ', '-').toLowerCase()}`}>{leanWord(chance)}</span></td>
                      <td className="right">
                        <button className="btn small" disabled={!!lobbyErr} title={lobbyErr ?? '1 day · 10 capital'} onClick={() => update(scheduleAction(state, 'lobby', { memberId: m.id, uid: p.uid }))}>Lobby</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          );
        })}
      </section>

      <div className="two council-two">
        <section className="panel">
          <h2>Members</h2>
          <table className="tbl">
            <thead><tr><th>{isNation(place) ? 'Caucus leader' : st ? 'Delegation leader' : 'Member'}</th><th>{isNation(place) ? 'Caucus' : cap(unitName(place))}</th>{st && <th>Seats</th>}<th>Leans</th><th>With you</th><th>Deals</th><th /></tr></thead>
            <tbody>
              {state.members.map((m) => (
                <tr key={m.id}>
                  <td className="nowrap"><strong>{m.name}</strong> <span className={`pty p-${m.party}`}>{PARTY[m.party]}</span></td>
                  <td className="muted small">{districtName(state, m.districtId)}</td>
                  {st && <td>{m.seats}</td>}
                  <td className="muted small">{stance(m)}</td>
                  <td><div className="rel" title={`${Math.round(m.rel)}`}><div className="rel-track"><i style={{ left: `${(m.rel + 100) / 2}%` }} /></div></div></td>
                  <td className="small">
                    {(state.deals[m.id]?.iOwe ?? 0) > 0 && <span className="tag gold" title="You promised a Yes on their next proposal">You owe</span>}{' '}
                    {(state.deals[m.id]?.theyOwe ?? 0) > 0 && <span className="tag good" title="They promised a Yes on your next proposal">Owes you</span>}
                  </td>
                  <td className="right"><button className="btn small" disabled={!!coffeeErr} title={coffeeErr ?? '1 day'} onClick={() => update(scheduleAction(state, 'coffee', { memberId: m.id }))}>Coffee</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Recent votes</h2>
          {!past.length && <p className="muted">No votes yet.</p>}
          {past.map((p) => (
            <div key={p.uid} className="past">
              <span className={`tag ${p.status === 'passed' ? 'good' : 'bad'}`}>{p.status === 'passed' ? 'Passed' : p.status === 'vetoed' ? 'Vetoed' : 'Failed'}{p.result ? ` ${p.result.yes}–${p.result.no}` : ''}</span>
              <strong className="small">{proposalTitle(p)}</strong>
              {p.playerVote && <span className="muted small">you: {p.playerVote}</span>}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
