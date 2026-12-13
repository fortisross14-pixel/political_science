import { DEPTS, deptDef } from '../../data/cityhall';
import { formatDay } from '../../engine/calendar';
import { appoint, competenceRange, deptTarget } from '../../engine/mayor';
import type { Appointee, GameState } from '../../engine/types';
import type { Update } from '../Game';

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);
const loyaltyWord = (l: number) => (l >= 0.75 ? 'Loyal' : l >= 0.5 ? 'Steady' : 'Restless');

export function TeamView({ state, update }: { state: GameState; update: Update }) {
  const ch = state.cityHall!;
  return (
    <div className="team">
      <p className="muted">Department heads decide how much of every dollar reaches the street. A ★★★★★ head gets far more from the same budget than a ★. Replacing one costs 10 political capital.</p>
      {DEPTS.map((d) => {
        const dept = ch.depts[d.id];
        const head = dept.head;
        return (
          <section key={d.id} className="panel dept-card">
            <div className="dept-head">
              <div>
                <div className="eyebrow">{d.name}</div>
                {head ? (
                  <>
                    <h2>{head.name}</h2>
                    <div className="stars" title={`Competence ${head.competence} of 5`}>{stars(head.competence)}</div>
                    <div className="muted small">{loyaltyWord(head.loyalty)} · since {formatDay(head.since, false)}</div>
                  </>
                ) : (
                  <>
                    <h2 className="bad-text">Nobody in charge</h2>
                    <div className="muted small">The department drifts until you appoint someone.</div>
                  </>
                )}
              </div>
              <div className="dept-target">
                <div className="muted small">{deptDef(d.id).indicator === 'roads' ? 'Roads & services' : d.name} heading to</div>
                <div className="ind-value">{deptTarget(state, d.id).toFixed(0)}</div>
              </div>
            </div>
            <div className="cands">
              {ch.candidates[d.id].map((c) => (
                <Candidate key={c.id} c={c} disabled={state.stats.pc < 10} onHire={() => update(appoint(state, d.id, c.id))} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Candidate({ c, disabled, onHire }: { c: Appointee; disabled: boolean; onHire: () => void }) {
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
      <button className="btn small" disabled={disabled} title={disabled ? 'Needs 10 political capital' : 'Appoint (10 capital)'} onClick={onHire}>Appoint</button>
    </div>
  );
}
