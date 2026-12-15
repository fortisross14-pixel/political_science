// City Hall → Promises: everything you are on the hook for, in one place. The program you ran on,
// your promises to voters, deals with interest groups, pledges to lobbies from the campaign, and
// the votes you and other lawmakers owe each other.
import { formatDay } from '../../engine/calendar';
import { fundsLabel, placeOf } from '../../engine/core';
import { lobbyName } from '../../engine/lobby';
import type { GameState } from '../../engine/types';
import { leverDef } from '../../world/levers';
import { placeDef } from '../../world/places';
import { changeLabel } from '../../world/politics';
import type { Update } from '../Game';
import { ProgramPanel } from './Program';
import { Promises } from './Promises';


export function PromiseBook({ state, update }: { state: GameState; update: Update }) {
  const place = placeOf(state);
  const deals = (state.offers ?? []).filter((o) => o.accepted);
  const pledges = (state.lobbyPledges ?? []).filter((p) => p.status !== 'void');
  const owed = Object.entries(state.deals ?? {}).filter(([, d]) => d.iOwe > 0 || d.theyOwe > 0);
  const name = (id: string) => state.members.find((m) => m.id === id)?.name ?? id;
  const cur = (leverId: string) => state.city.settings[leverId] ?? leverDef(leverId).def;
  const bill = (b?: { leverId: string; to: number }) => (b ? changeLabel(b.leverId, cur(b.leverId), b.to) : 'their next proposal');
  return (
    <div className="promise-book">
      <ProgramPanel state={state} update={update} />
      <Promises state={state} update={update} />
      <div className="tab-cols">
        <section className="panel">
          <h2>To interest groups</h2>
          <p className="muted small">Deals you took in office, and pledges from the campaign. Keep them and every group trusts your word more.</p>
          {!deals.length && !pledges.length && <p className="muted small">None.</p>}
          {deals.map((o) => {
            const done = cur(o.leverId) === o.to;
            return (
              <div key={`o${o.id}`} className="bk-row tight">
                <div className="bk-main">
                  <strong className="small">{lobbyName(place, o.lobbyId)}</strong>
                  <span className="small">{o.block ? 'Stop: ' : ''}{changeLabel(o.leverId, o.from, o.to)}</span>
                  <span className="muted small">They gave {fundsLabel(state, o.funds)}{o.pc ? ` and ${o.pc} capital` : ''} · due {formatDay(o.deadline, false)}</span>
                </div>
                <span className={`tag ${done ? 'good' : state.day > o.deadline - 30 ? 'bad' : ''}`}>{done ? 'Done' : 'Open'}</span>
              </div>
            );
          })}
          {pledges.map((p) => (
            <div key={`p${p.id}`} className="bk-row tight">
              <div className="bk-main">
                <strong className="small">{lobbyName(placeDef(p.placeId), p.lobbyId)}</strong>
                <span className="small">{changeLabel(p.leverId, p.from, p.to)}</span>
                <span className="muted small">{p.weight === 'core' ? 'Core' : 'Secondary'} campaign pledge · {placeDef(p.placeId).name}</span>
              </div>
              <span className={`tag ${p.status === 'kept' ? 'good' : p.status === 'broken' ? 'bad' : ''}`}>{p.status === 'kept' ? 'Kept' : p.status === 'broken' ? 'Broken' : 'Open'}</span>
            </div>
          ))}
        </section>
        <section className="panel">
          <h2>Votes owed</h2>
          <p className="muted small">Deals with other lawmakers: the bill each side has to vote for.</p>
          {!owed.length && <p className="muted small">Nobody owes anybody.</p>}
          {owed.map(([id, d]) => (
            <div key={id} className="bk-row tight">
              <div className="bk-main">
                <strong className="small">{name(id)}</strong>
                {d.iOwe > 0 && <span className="small">You owe {d.iOwe} vote{d.iOwe > 1 ? 's' : ''}: for {bill(d.theirs)}</span>}
                {d.theyOwe > 0 && <span className="small">They owe you {d.theyOwe}: for {d.mine ? bill(d.mine) : 'your next proposal'}</span>}
              </div>
              <span className={`tag ${d.iOwe > 0 ? 'bad' : 'good'}`}>{d.iOwe > 0 ? 'You owe' : 'They owe'}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
