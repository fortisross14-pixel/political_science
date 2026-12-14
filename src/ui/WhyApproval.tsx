// D04: "Why?" behind the approval figure. The biggest pushes up and down, in plain words; the
// parts add up to where approval is heading. Estimates of the model, not a forecast.
import { useEffect } from 'react';
import type { GameState } from '../engine/types';
import { whyApproval } from '../engine/why';

export function WhyApproval({ state, onClose }: { state: GameState; onClose: () => void }) {
  const w = whyApproval(state);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const ups = w.drivers.filter((d) => d.pts > 0).slice(0, 3);
  const downs = w.drivers.filter((d) => d.pts < 0).slice(0, 3);
  const rows = (list: typeof w.drivers) => list.map((d) => (
    <div key={d.label} className={`why-row ${d.pts > 0 ? 'up' : 'down'}`}>
      <span><b>{d.label}</b>{d.yours && <span className="tag gold">your doing</span>}<br /><span className="muted small">{d.line}</span></span>
      <b className="why-pts">{d.pts > 0 ? '+' : '−'}{Math.abs(d.pts).toFixed(1)}</b>
    </div>
  ));
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide pop-in why" role="dialog" aria-modal="true" aria-label="Why approval is where it is">
        <div className="eyebrow">Approval · {w.now.toFixed(0)}% now, heading for {w.heading.toFixed(0)}%</div>
        <h2>Why</h2>
        <p className="muted small">Starting from {w.base.toFixed(0)}%, how this place feels about anyone in the job. Points of approval; they add up to where it is heading. Model estimates, not a forecast.</p>
        <div className="two">
          <section><h3>Pushing it up</h3>{ups.length ? rows(ups) : <p className="muted small">Nothing much.</p>}</section>
          <section><h3>Pulling it down</h3>{downs.length ? rows(downs) : <p className="muted small">Nothing much.</p>}</section>
        </div>
        <details>
          <summary className="small">Every part ({w.drivers.length})</summary>
          {rows(w.drivers)}
        </details>
        <div className="row-gap"><button className="btn primary" autoFocus onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
