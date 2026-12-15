// The campaign's toolbox on the Campaign page: design a move, see the ads on the air, answer
// debate invitations, and see who backs your opponents.
import { useState } from 'react';
import { formatDay, slotDay } from '../../engine/calendar';
import { answerDebate, MEDIA, nextDebate, playRuleError } from '../../engine/plays';
import type { GameState } from '../../engine/types';
import type { Update } from '../Game';
import { lightest, PLAY_KINDS, PlayWindow, type PlayKind } from '../PlayWindow';

export function MovesPanel({ state, update }: { state: GameState; update: Update }) {
  const [open, setOpen] = useState<PlayKind>();
  const race = state.race;
  if (!race) return null;
  const debates = race.debates ?? [];
  const next = nextDebate(state);
  return (
    <section className="panel moves">
      <div className="eyebrow">Campaign moves</div>
      <h2>Plan your next move</h2>
      <p className="muted small">Each one is designed: you choose where, how big, what you say. You see arrows before you book; the exact points arrive in a message afterwards.</p>
      <div className="move-grid">
        {PLAY_KINDS.map((k) => {
          const rule = playRuleError(state, lightest(state, k.kind));
          return (
            <button key={k.kind} className="pick-action" onClick={() => setOpen(k.kind)} disabled={!!rule} title={rule ?? k.line}>
              <span className="pick-top"><strong>{k.name}</strong>{rule && <span className="muted small">{rule}</span>}</span>
              <span className="muted small">{k.line}</span>
            </button>
          );
        })}
      </div>

      {state.schedule.some((a) => a.play && slotDay(a.slot) > state.day) && (
        <>
          <h3>Booked</h3>
          {state.schedule.filter((a) => a.play && slotDay(a.slot) > state.day).map((a, i) => (
            <div key={i} className="move-row booked-play">
              <span>{PLAY_KINDS.find((k) => k.kind === a.play!.kind)?.name}{a.play!.kind === 'ad' ? `: ${a.play!.media.map((m) => MEDIA[m].name.toLowerCase()).join(', ')}` : ''}</span>
              <span className="muted small">{formatDay(slotDay(a.slot), false)}</span>
            </div>
          ))}
        </>
      )}
      {(race.running?.length ?? 0) > 0 && (
        <>
          <h3>On the air</h3>
          {race.running!.map((r, i) => (
            <div key={i} className="move-row">
              <span>{r.design.topic === 'attack' ? 'Attack ad' : 'Ad'}: {r.design.media.map((m) => MEDIA[m].name.toLowerCase()).join(', ')}</span>
              <span className="muted small">{r.left} day{r.left === 1 ? '' : 's'} left</span>
            </div>
          ))}
        </>
      )}

      {debates.length > 0 && (
        <>
          <h3>Debates</h3>
          <p className="muted small">Accept and you are on stage: a chance to gain or to stumble. Turn one down and your opponents debate an empty chair. {next ? `Prep for the next one: ready level ${race.prep ?? 0} of 3.` : ''}</p>
          {debates.map((x, i) => (
            <div key={i} className="debate-row">
              <span><b>{x.host}</b> <span className="muted small">{formatDay(x.day, false)}{x.weight >= 1 ? ' · the big one' : ''}</span></span>
              {x.status === 'invited' && x.day > state.day ? (
                <span className="row-gap">
                  <button className="btn small" onClick={() => update(answerDebate(state, i, true))}>Accept</button>
                  <button className="btn ghost small" onClick={() => update(answerDebate(state, i, false))}>Decline</button>
                </span>
              ) : (
                <span className={`tag ${x.status === 'accepted' ? 'good' : x.status === 'declined' ? 'bad' : ''}`}>{x.status === 'accepted' ? 'You will be there' : x.status === 'declined' ? 'Declined' : x.status === 'held' ? 'Held' : 'No answer: an empty chair'}</span>
              )}
            </div>
          ))}
        </>
      )}

      {race.candidates.some((c) => !c.player && (c.backers?.length || c.volunteers)) && (
        <>
          <h3>Your opponents’ backing</h3>
          {race.candidates.filter((c) => !c.player).map((c) => (
            <div key={c.id} className="move-row">
              <span>{c.name}</span>
              <span className="muted small">{c.backers?.length ? c.backers.join(', ') : 'No endorsements'} · {c.volunteers ?? 0} volunteers</span>
            </div>
          ))}
        </>
      )}
      {open && <PlayWindow state={state} update={update} kind={open} onClose={() => setOpen(undefined)} />}
    </section>
  );
}
