// Campaign tab, 1.7: who could back you and what they bring, lobby offers for a place in your
// platform, the pledges you owe, your volunteers and what lobbies think of your word.
import { useState } from 'react';
import { askEndorsement, BACKING, FOCUS, focusOf, lobbyTrust, nightTeams, pledgeError, pledgeOffers, prospects, seekError, takePledge } from '../../engine/backing';
import { fundsLabel } from '../../engine/core';
import { lobbyName } from '../../engine/lobby';
import { staffer } from '../../engine/staff';
import type { GameState } from '../../engine/types';
import { GROUPS } from '../../world/groups';
import { placeDef } from '../../world/places';
import { changeLabel } from '../../world/politics';
import type { Update } from '../Game';

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function BackersPanel({ state, update }: { state: GameState; update: Update }) {
  const [all, setAll] = useState(false);
  const race = state.race;
  const mine = (state.lobbyPledges ?? []).filter((p) => p.status !== 'void');
  if (!race || !race.candidates.some((c) => c.player)) return mine.length ? <PledgeList state={state} /> : null;
  const pros = prospects(state);
  const offers = pledgeOffers(state);
  const trust = lobbyTrust(state);
  const boss = staffer(state, 'campaign');
  const focus = focusOf(state);
  const backing = pros.filter((p) => p.status === 'backing');
  const open = pros.filter((p) => p.status === 'open').sort((a, b) => b.chance - a.chance);
  const shut = pros.filter((p) => p.status === 'against' || p.status === 'declined');
  return (
    <>
      <section className="panel backers-head">
        <div className="bk-stat"><span className="muted small">Volunteers</span><b>{race.volunteers ?? 0}</b><span className="muted small">{nightTeams(state)} extra team{nightTeams(state) === 1 ? '' : 's'} on election night</span></div>
        <div className="bk-stat"><span className="muted small">Endorsements</span><b>{backing.length}</b><span className="muted small">{backing.map((p) => p.name).join(', ') || 'none yet'}</span></div>
        <div className="bk-stat"><span className="muted small">Lobby trust</span><b className={trust < 35 ? 'bad-text' : trust >= 60 ? 'good-text' : ''}>{Math.round(trust)}</b><span className="muted small">{trust < BACKING.minTrust ? 'No lobby will pay for a pledge' : 'Kept pledges raise it, broken ones sink it'}</span></div>
        <div className="bk-stat"><span className="muted small">Campaign manager</span><b className="small">{boss ? boss.name : 'None'}</b><span className="muted small">{focus ? FOCUS[focus].name : boss ? 'A generalist' : 'Hire one on My team'}</span></div>
      </section>

      <div className="two">
        <section className="panel">
          <h2>Endorsements</h2>
          <p className="muted small">Ask with political capital. The odds rise with what they think of you, a platform that speaks to their people, your negotiating and a good campaign manager. One ask each per race.</p>
          <div className="bk-list">
            {(all ? open : open.slice(0, 6)).map((p) => {
              const err = seekError(state, p.id);
              return (
                <div key={p.id} className="bk-row">
                  <div className="bk-main">
                    <strong className="small">{p.name}</strong>
                    <span className="muted small">{p.line}</span>
                    <span className="small">
                      {[p.funds ? `${fundsLabel(state, p.funds)}` : '', p.volunteers ? `${p.volunteers} volunteers` : '', p.pleases.length ? `pleases ${p.pleases.map((g) => GROUPS[g].short.toLowerCase()).join(', ')}` : '', p.angers.length ? `cools ${p.angers.map((g) => GROUPS[g].short.toLowerCase()).join(', ')}` : ''].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <div className="bk-act">
                    <span className="bk-odds" title="Chance they say yes">{pct(p.chance)}</span>
                    <button className="btn small" disabled={!!err} title={err} onClick={() => update(askEndorsement(state, p.id))}>Ask · {p.cost} capital</button>
                  </div>
                </div>
              );
            })}
          </div>
          {!all && open.length > 6 && <button className="link small" onClick={() => setAll(true)}>Show all {open.length}</button>}
          {shut.length > 0 && <p className="muted small">Not this race: {shut.map((p) => `${p.name} (${p.status === 'against' ? 'backing a rival' : 'said no'})`).join(', ')}.</p>}
        </section>

        <section className="panel">
          <h2>Lobby offers</h2>
          <p className="muted small">Money and political capital now, for a bill in your platform. A core item pays more. Win, and they expect it passed this term: keep it and every lobby trusts you more; break it and they all pay less, or stop. Taking it is public.</p>
          {!offers.length && <p className="muted small">{trust < BACKING.minTrust ? 'Lobbies do not trust your word any more.' : 'No one is offering right now.'}</p>}
          <div className="bk-list">
            {(all ? offers : offers.slice(0, 6)).map((o) => {
              const ec = pledgeError(state, o.lobbyId, 'core');
              const es = pledgeError(state, o.lobbyId, 'second');
              return (
                <div key={o.lobbyId} className="bk-row">
                  <div className="bk-main">
                    <strong className="small">{o.name}</strong>
                    <span className="small">wants: {o.label}</span>
                  </div>
                  <div className="bk-act col">
                    <button className="btn small" disabled={!!ec} title={ec} onClick={() => update(takePledge(state, o.lobbyId, 'core'))}>Core · {fundsLabel(state, o.core.funds)} + {o.core.pc}</button>
                    <button className="btn small" disabled={!!es} title={es} onClick={() => update(takePledge(state, o.lobbyId, 'second'))}>Secondary · {fundsLabel(state, o.second.funds)} + {o.second.pc}</button>
                  </div>
                </div>
              );
            })}
          </div>
          {!all && offers.length > 6 && <button className="link small" onClick={() => setAll(true)}>Show all {offers.length}</button>}
        </section>
      </div>
      {mine.length > 0 && <PledgeList state={state} />}
    </>
  );
}

function PledgeList({ state }: { state: GameState }) {
  const mine = (state.lobbyPledges ?? []).filter((p) => p.status !== 'void');
  return (
    <section className="panel">
      <h2>Your pledges to lobbies</h2>
      {mine.map((p) => (
        <div key={p.id} className="bk-row">
          <div className="bk-main">
            <strong className="small">{lobbyName(placeDef(p.placeId), p.lobbyId)}</strong>
            <span className="small">{changeLabel(p.leverId, p.from, p.to)} · {p.weight === 'core' ? 'core' : 'secondary'} · {placeDef(p.placeId).name}</span>
          </div>
          <span className={`tag ${p.status === 'kept' ? 'good' : p.status === 'broken' ? 'bad' : 'gold'}`}>{p.status === 'open' ? (state.placeId === p.placeId && !state.candidate ? 'Owed this term' : 'If you win') : p.status === 'kept' ? 'Kept' : 'Broken'}</span>
        </div>
      ))}
    </section>
  );
}
