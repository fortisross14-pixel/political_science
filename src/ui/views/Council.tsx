import { BLOC_NAMES, WARDS } from '../../data/watertown';
import { billDef } from '../../data/bills';
import { formatDay } from '../../engine/calendar';
import { leanLabel, scheduleAction, sponsorName, wardView, whipCount, actionError } from '../../engine/sim';
import type { GameState } from '../../engine/types';
import type { Update } from '../Game';
import { WardViewTag, WhipBar } from '../bits';

const PARTY: Record<string, string> = { D: 'Dem', R: 'Rep', I: 'Ind' };

export function CouncilView({ state, update }: { state: GameState; update: Update; goActions: () => void }) {
  const open = state.bills.filter((b) => b.status === 'committee').sort((a, b) => a.voteDay - b.voteDay);
  const past = state.bills.filter((b) => b.status !== 'committee').sort((a, b) => b.voteDay - a.voteDay).slice(0, 8);
  const lobbyErr = actionError(state, 'lobby');
  const coffeeErr = actionError(state, 'coffee');

  return (
    <div className="council">
      <section className="panel">
        <h2>Upcoming votes</h2>
        {!open.length && <p className="muted">Nothing on the agenda yet. Draft a bill in Actions.</p>}
        {open.map((b) => {
          const def = billDef(b.defId);
          const whip = whipCount(state, b);
          return (
            <details key={b.uid} className="bill">
              <summary>
                <div className="bill-sum">
                  <div>
                    <strong>{def.title}</strong> <WardViewTag v={wardView(state, b.defId)} />
                    <div className="muted small">{sponsorName(state, b.sponsor)} · vote {formatDay(b.voteDay, false)}</div>
                  </div>
                  <WhipBar rows={whip.rows} expected={whip.expectedYes} />
                </div>
              </summary>
              <p className="muted">{def.line}</p>
              <table className="tbl">
                <tbody>
                  {whip.rows.sort((x, y) => Math.abs(x.p - 0.5) - Math.abs(y.p - 0.5)).map(({ member: m, p }) => (
                    <tr key={m.id}>
                      <td>{m.name}</td>
                      <td className="muted">{BLOC_NAMES[m.bloc]}</td>
                      <td><span className={`lean l-${leanLabel(p).replace(' ', '-').toLowerCase()}`}>{leanLabel(p)}</span></td>
                      <td className="right">
                        <button className="btn small" disabled={!!lobbyErr} title={lobbyErr ?? '1 day · 10 capital'}
                          onClick={() => update(scheduleAction(state, 'lobby', { memberId: m.id, billUid: b.uid }))}>
                          Lobby
                        </button>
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
          <h2>Your colleagues</h2>
          <table className="tbl">
            <thead><tr><th>Member</th><th>Ward</th><th>Bloc</th><th>With you</th><th>Deals</th><th /></tr></thead>
            <tbody>
              {state.members.map((m) => (
                <tr key={m.id}>
                  <td className="nowrap"><strong>{m.name}</strong> <span className={`pty p-${m.party}`}>{PARTY[m.party]}</span></td>
                  <td className="muted">{WARDS.find((w) => w.id === m.wardId)?.name}</td>
                  <td className="muted">{BLOC_NAMES[m.bloc]}</td>
                  <td><Rel v={m.relationship} /></td>
                  <td className="small">
                    {(state.deals[m.id]?.iOwe ?? 0) > 0 && <span className="tag gold" title="You promised a Yes on their next bill">You owe</span>}{' '}
                    {(state.deals[m.id]?.theyOwe ?? 0) > 0 && <span className="tag good" title="They promised a Yes on your next bill">Owes you</span>}
                  </td>
                  <td className="right">
                    <button className="btn small" disabled={!!coffeeErr} title={coffeeErr ?? '1 day'}
                      onClick={() => update(scheduleAction(state, 'coffee', { memberId: m.id }))}>Coffee</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Recent votes</h2>
          {!past.length && <p className="muted">No votes yet.</p>}
          {past.map((b) => (
            <div key={b.uid} className="past">
              <span className={`tag ${b.status === 'passed' ? 'good' : 'bad'}`}>{b.status === 'passed' ? 'Passed' : 'Failed'} {b.result?.yes}–{b.result?.no}</span>
              <strong>{billDef(b.defId).title}</strong>
              <span className="muted small">you: {b.playerVote}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function Rel({ v }: { v: number }) {
  const pct = (v + 100) / 2;
  return (
    <div className="rel" title={`${Math.round(v)}`}>
      <div className="rel-track"><i style={{ left: `${pct}%` }} className={v > 20 ? 'good' : v < -20 ? 'bad' : ''} /></div>
    </div>
  );
}
