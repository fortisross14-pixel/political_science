// How your offices are judged: the one you hold, and the career so far.
import { ymd } from '../engine/calendar';
import { careerLegacy } from '../engine/legacy';
import type { GameState } from '../engine/types';
import { Bar } from './bits';

export function LegacyCard({ state, compact }: { state: GameState; compact?: boolean }) {
  const l = careerLegacy(state);
  return (
    <div className="legacy">
      <div className="legacy-top">
        <div className={`grade g-${l.now.grade}`} title="The office you hold now, judged as if you left today">{l.now.grade}</div>
        <div>
          <div className="eyebrow">{l.offices[l.offices.length - 1]!.title}</div>
          <div className="legacy-score">{l.now.score.toFixed(0)} of 100</div>
          {l.rank && <div className="gold-text">Historians would rank you #{l.rank} of 47 presidents.</div>}
        </div>
      </div>
      {!compact && (
        <div className="legacy-parts">
          {l.now.parts.map((p) => (
            <div key={p.label} className="legacy-part">
              <span>{p.label}</span>
              <Bar value={p.value / 100} tone="auto" />
              <span className="muted small">{p.line}</span>
            </div>
          ))}
        </div>
      )}
      {l.offices.length > 1 && (
        <>
          <h3>Your career: {l.grade} overall</h3>
          {l.offices.map((o, i) => (
            <div key={i} className="past">
              <span className={`tag g-${o.grade}`}>{o.grade}</span>
              <strong className="small">{o.title}</strong>
              <span className="muted small">{ymd(o.from).y}–{ymd(o.to).y}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
