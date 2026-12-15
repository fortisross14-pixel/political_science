// My team → Party: which party you belong to, how well connected you are in it, the work that
// builds connections, and what they buy you: its endorsement and its primary.
import { prospects } from '../../engine/backing';
import { formatDay } from '../../engine/calendar';
import { fundsLabel } from '../../engine/core';
import { changeParty, doPartyAct, joinError, PARTY, PARTY_ACTS, PARTY_NAME, partyActError, partyName, partyTies, primaryChance, primaryLine, tiesLabel } from '../../engine/party';
import type { GameState, Party } from '../../engine/types';
import { play } from '../audio';
import type { Update } from '../Game';

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function PartyTab({ state, update }: { state: GameState; update: Update }) {
  const party = state.player.party;
  const ties = partyTies(state);
  const own = party === 'I' ? undefined : prospects(state).find((p) => p.id === `party-${party}`);
  const pr = primaryLine(state);
  return (
    <div className="tab-cols">
      <section className="panel">
        <div className="eyebrow">Your party</div>
        <h2>{party === 'I' ? 'Independent' : PARTY_NAME[party]}</h2>
        {party === 'I' ? (
          <p className="muted small">No primary to win, and no party machine: no party volunteers, money or loyal voters unless a party chooses to back you anyway.</p>
        ) : (
          <>
            <div className="party-meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ties)} aria-label="Connections in your party">
              <div className="party-bar"><span style={{ width: `${ties}%` }} /></div>
              <b>{Math.round(ties)}</b><span className="muted small">{tiesLabel(ties)}</span>
            </div>
            <dl className="kv">
              <dt>Primary, if you ran for a bigger office today</dt><dd><b>{pct(primaryChance(state))}</b></dd>
              {own && <><dt>Its endorsement in this race</dt><dd>{own.status === 'backing' ? 'Backing you' : own.status === 'against' ? 'Against you' : pct(own.chance)}</dd></>}
              {pr && <><dt>This race</dt><dd>{pr}</dd></>}
            </dl>
            <p className="muted small">A party backs those it knows. With no connections it will not endorse you, and when you run for a bigger office its primary voters pick someone they know. Connections fade if you stop showing up for {PARTY.idle} days.</p>
          </>
        )}
        <h3>Change party</h3>
        <div className="row-gap wrap">
          {(['D', 'R', 'I'] as Party[]).filter((p) => p !== party).map((p) => {
            const err = joinError(state, p);
            return (
              <button key={p} className="btn small ghost" disabled={!!err} title={err} onClick={() => { play('click'); update(changeParty(state, p)); }}>
                {p === 'I' ? `Leave ${partyName(party).replace('the ', '')}` : `Join the ${PARTY_NAME[p]} · ${PARTY.join.pc} capital`}
              </button>
            );
          })}
        </div>
        <p className="muted small">Joining starts you at {PARTY.join.ties} connections. Leaving drops them to zero, and that party’s loyal voters cool a little. Not during a race.</p>
      </section>
      <section className="panel">
        <h2>Build connections</h2>
        <p className="muted small">Each can be done once every {PARTY.every} days.</p>
        {PARTY_ACTS.map((id) => {
          const a = PARTY.acts[id];
          const err = partyActError(state, id);
          const last = state.partyDone?.[id];
          return (
            <div key={id} className="bk-row tight">
              <div className="bk-main">
                <strong className="small">{a.name}</strong>
                <span className="muted small">{a.line}{last !== undefined ? ` Last: ${formatDay(last, false)}.` : ''}</span>
              </div>
              <div className="bk-act wrap">
                <span className="muted small">{[a.energy ? `energy ${a.energy}` : '', a.pc ? `capital ${a.pc}` : '', a.funds ? fundsLabel(state, a.funds) : ''].filter(Boolean).join(' · ')}</span>
                <button className="btn small" disabled={!!err} title={err} onClick={() => { play('click'); update(doPartyAct(state, id)); }}>+{a.ties}{id === 'speech' || id === 'chair' ? '?' : ''}</button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
