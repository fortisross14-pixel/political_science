// Your appointees: who runs what, how good they are, and who you could name instead.
import { formatDay } from '../../engine/calendar';
import { placeOf } from '../../engine/core';
import { appoint, APPOINT_COST, appointError, competenceRange, postsOf, postTitle } from '../../engine/team';
import type { Appointee, GameState } from '../../engine/types';
import { INDICATORS } from '../../world/groups';
import { isState, theBody } from '../../world/places';
import { play } from '../audio';
import type { Update } from '../Game';

const loyaltyWord = (l: number) => (l >= 0.75 ? 'Loyal' : l >= 0.5 ? 'Steady' : 'Restless');

export function TeamView({ state, update }: { state: GameState; update: Update }) {
  const place = placeOf(state);
  const team = state.team!;
  const err = appointError(state);
  return (
    <div className="team">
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
      <strong>{c.name}</strong>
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
