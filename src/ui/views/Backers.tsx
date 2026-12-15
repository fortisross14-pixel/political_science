import { useState } from 'react';
// Campaign tabs for who backs you: endorsements (open, yours, your opponents') and lobbies (offers,
// reaching out for better terms, the pledges you owe). Each list is short; detail is a hover away.
import { askEndorsement, BACKING, FOCUS, focusOf, lobbyTrust, nightTeams, pledgeError, pledgeOffers, prospects, reachChance, reachError, reachOut, seekError, takePledge } from '../../engine/backing';
import { fundsLabel } from '../../engine/core';
import { lobbyName } from '../../engine/lobby';
import { staffer } from '../../engine/staff';
import type { GameState } from '../../engine/types';
import { GROUPS } from '../../world/groups';
import { placeDef } from '../../world/places';
import { changeLabel } from '../../world/politics';
import type { Update } from '../Game';
import { PlayWindow } from '../PlayWindow';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const inRace = (state: GameState) => !!state.race && state.race.candidates.some((c) => c.player);

/** Four numbers across the top of the campaign: volunteers, endorsements, lobby trust, your manager. */
export function BackersStats({ state }: { state: GameState }) {
  const race = state.race;
  if (!race || !inRace(state)) return null;
  const backing = prospects(state).filter((p) => p.status === 'backing');
  const trust = lobbyTrust(state);
  const boss = staffer(state, 'campaign');
  const focus = focusOf(state);
  return (
    <section className="panel backers-head">
      <div className="bk-stat"><span className="muted small">Volunteers</span><b>{race.volunteers ?? 0}</b><span className="muted small">{nightTeams(state)} extra team{nightTeams(state) === 1 ? '' : 's'} on election night</span></div>
      <div className="bk-stat"><span className="muted small">Endorsements</span><b>{backing.length}</b><span className="muted small">{backing.map((p) => p.name).join(', ') || 'none yet'}</span></div>
      <div className="bk-stat"><span className="muted small">Lobby trust</span><b className={trust < 35 ? 'bad-text' : trust >= 60 ? 'good-text' : ''}>{Math.round(trust)}</b><span className="muted small">{trust < BACKING.minTrust ? 'No lobby will pay for a pledge' : 'Kept pledges raise it'}</span></div>
      <div className="bk-stat"><span className="muted small">Campaign manager</span><b className="small">{boss ? boss.name : 'None'}</b><span className="muted small">{focus ? FOCUS[focus].name : boss ? 'A generalist' : 'Hire one on My team'}</span></div>
    </section>
  );
}

export function EndorsementsTab({ state, update }: { state: GameState; update: Update }) {
  const [meet, setMeet] = useState<string | undefined>();
  const race = state.race;
  if (!race || !inRace(state)) return <section className="panel"><p className="muted">Endorsements open when a race does.</p></section>;
  const pros = prospects(state);
  const open = pros.filter((p) => p.status === 'open').sort((a, b) => b.chance - a.chance);
  const yours = pros.filter((p) => p.status === 'backing');
  const shut = pros.filter((p) => p.status === 'declined');
  const rivals = race.candidates.filter((c) => !c.player);
  return (
    <div className="tab-cols three">
      {meet && <PlayWindow state={state} update={update} kind="meet" who={meet} onClose={() => setMeet(undefined)} />}
      <section className="panel">
        <h2>Ask</h2>
        <p className="muted small">Costs political capital; one ask each per race. Meet them first to raise the odds: coffee, a dinner, your stage, a visit. Hover a name for what they bring.</p>
        {!open.length && <p className="muted small">Nobody left to ask.</p>}
        {open.map((p) => {
          const err = seekError(state, p.id);
          const brings = [p.funds ? fundsLabel(state, p.funds) : '', p.volunteers ? `${p.volunteers} volunteers` : '', p.pleases.length ? `pleases ${p.pleases.map((g) => GROUPS[g].short.toLowerCase()).join(', ')}` : '', p.angers.length ? `cools ${p.angers.map((g) => GROUPS[g].short.toLowerCase()).join(', ')}` : ''].filter(Boolean).join(' · ');
          return (
            <div key={p.id} className="bk-row tight" title={`${p.line}${brings ? `\n${brings}` : ''}`}>
              <div className="bk-main"><strong className="small">{p.name}</strong><span className="muted small">{brings || p.line}</span></div>
              <div className="bk-act">
                <span className="bk-odds" title="Chance they say yes">{pct(p.chance)}</span>
                <button className="btn ghost small" onClick={() => setMeet(p.id)}>Meet…</button>
                <button className="btn small" disabled={!!err} title={err} onClick={() => update(askEndorsement(state, p.id))}>Ask · {p.cost}</button>
              </div>
            </div>
          );
        })}
      </section>
      <section className="panel">
        <h2>Backing you</h2>
        {!yours.length && <p className="muted small">No endorsements yet.</p>}
        {yours.map((p) => (
          <div key={p.id} className="bk-row tight"><div className="bk-main"><strong className="small">{p.name}</strong><span className="muted small">{[p.funds ? fundsLabel(state, p.funds) : '', p.volunteers ? `${p.volunteers} volunteers` : ''].filter(Boolean).join(' · ') || 'Their name and their readers'}</span></div><span className="tag good">Backing</span></div>
        ))}
        {shut.length > 0 && <p className="muted small">Said no: {shut.map((p) => <span key={p.id}>{p.name} <button className="link" onClick={() => setMeet(p.id)}>meet to ask again</button>; </span>)}</p>}
      </section>
      <section className="panel">
        <h2>Backing your opponents</h2>
        {rivals.map((c) => (
          <div key={c.id} className="bk-row tight">
            <div className="bk-main"><strong className="small">{c.name}</strong><span className="muted small">{c.backers?.length ? c.backers.join(', ') : 'No endorsements'}</span></div>
            <span className="muted small">{c.volunteers ?? 0} volunteers</span>
          </div>
        ))}
      </section>
    </div>
  );
}

export function LobbiesTab({ state, update }: { state: GameState; update: Update }) {
  const race = state.race;
  const mine = (state.lobbyPledges ?? []).filter((p) => p.status !== 'void');
  const offers = race && inRace(state) ? pledgeOffers(state) : [];
  const trust = lobbyTrust(state);
  const [showAll, setShowAll] = useState(false);
  const walked = race ? Object.entries(race.talks ?? {}).filter(([, v]) => v === 'walked').map(([id]) => lobbyName(placeDef(race.placeId), id)) : [];
  return (
    <div className="tab-cols">
      <section className="panel">
        <h2>Offers</h2>
        <p className="muted small">Money and capital now for a bill in your platform; win and they expect it passed. Reach out to talk them up: {race && inRace(state) ? `${pct(reachChance(state))} chance of a third more, or they walk away` : 'only during a race'}.</p>
        {!offers.length && <p className="muted small">{!race ? 'Offers come when a race opens.' : trust < BACKING.minTrust ? 'Lobbies do not trust your word any more.' : 'No one is offering right now.'}</p>}
        {offers.slice(0, showAll ? undefined : 5).map((o) => {
          const ec = pledgeError(state, o.lobbyId, 'core');
          const es = pledgeError(state, o.lobbyId, 'second');
          const re = reachError(state, o.lobbyId);
          const better = race?.talks?.[o.lobbyId] === 'better';
          return (
            <div key={o.lobbyId} className="bk-row tight">
              <div className="bk-main">
                <strong className="small">{o.name}{better && <span className="tag good">Better terms</span>}</strong>
                <span className="small">wants: {o.label}</span>
              </div>
              <div className="bk-act wrap">
                <button className="btn small" disabled={!!ec} title={ec} onClick={() => update(takePledge(state, o.lobbyId, 'core'))}>Core · {fundsLabel(state, o.core.funds)} + {o.core.pc}</button>
                <button className="btn small" disabled={!!es} title={es} onClick={() => update(takePledge(state, o.lobbyId, 'second'))}>Secondary · {fundsLabel(state, o.second.funds)} + {o.second.pc}</button>
                {!better && <button className="btn ghost small" disabled={!!re} title={re ?? `A meeting: ${BACKING.reach.pc} capital and ${BACKING.reach.energy} energy`} onClick={() => update(reachOut(state, o.lobbyId))}>Reach out · {BACKING.reach.pc}</button>}
              </div>
            </div>
          );
        })}
        {offers.length > 5 && <button className="btn ghost small" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show the 5 biggest' : `Show all ${offers.length} offers`}</button>}
        {walked.length > 0 && <p className="muted small">Walked away this race: {walked.join(', ')}.</p>}
      </section>
      <section className="panel">
        <h2>Your pledges</h2>
        <p className="muted small">Lobby trust {Math.round(trust)}. Keep a pledge and every lobby trusts you more; break one and they all pay less, or stop.</p>
        {!mine.length && <p className="muted small">None.</p>}
        {mine.map((p) => (
          <div key={p.id} className="bk-row tight">
            <div className="bk-main">
              <strong className="small">{lobbyName(placeDef(p.placeId), p.lobbyId)}</strong>
              <span className="small">{changeLabel(p.leverId, p.from, p.to)} · {p.weight === 'core' ? 'core' : 'secondary'} · {placeDef(p.placeId).name}</span>
            </div>
            <span className={`tag ${p.status === 'kept' ? 'good' : p.status === 'broken' ? 'bad' : 'gold'}`}>{p.status === 'open' ? (state.placeId === p.placeId && !state.candidate ? 'Owed this term' : 'If you win') : p.status === 'kept' ? 'Kept' : 'Broken'}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
