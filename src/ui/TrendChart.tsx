// One score over time: a single line, month by month, with a crosshair that reads out the value.
import { useState } from 'react';
import { formatDay } from '../engine/calendar';

export function TrendChart({ points, height = 150, label }: { points: { day: number; v: number }[]; height?: number; label: string }) {
  const [hover, setHover] = useState<number | undefined>();
  const W = 520;
  const pad = { l: 30, r: 44, t: 10, b: 22 };
  if (points.length < 2) return <p className="muted small trend-empty">The record starts today. Come back next month to see how it moves.</p>;
  const lo0 = Math.min(...points.map((p) => p.v));
  const hi0 = Math.max(...points.map((p) => p.v));
  const span = Math.max(8, hi0 - lo0);
  const lo = Math.max(0, Math.floor((lo0 - span * 0.25) / 2) * 2);
  const hi = Math.min(100, Math.ceil((hi0 + span * 0.25) / 2) * 2);
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (height - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi];
  const last = points[points.length - 1]!;
  const first = points[0]!;
  const h = hover !== undefined ? points[hover] : undefined;
  const prev = hover !== undefined && hover > 0 ? points[hover - 1] : undefined;
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  };
  return (
    <figure className="trend">
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`${label}: ${first.v.toFixed(0)} on ${formatDay(first.day)}, ${last.v.toFixed(0)} now`} onMouseMove={onMove} onMouseLeave={() => setHover(undefined)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="trend-grid" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="trend-tick">{t.toFixed(0)}</text>
          </g>
        ))}
        <text x={pad.l} y={height - 5} className="trend-tick">{formatDay(first.day, true)}</text>
        <text x={W - pad.r} y={height - 5} textAnchor="end" className="trend-tick">today</text>
        <path d={path} className="trend-line" />
        <circle cx={x(points.length - 1)} cy={y(last.v)} r={4} className="trend-dot" />
        <text x={x(points.length - 1) + 8} y={y(last.v) + 5} className="trend-end">{last.v.toFixed(0)}</text>
        {h && hover !== undefined && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={height - pad.b} className="trend-cross" />
            <circle cx={x(hover)} cy={y(h.v)} r={4.5} className="trend-dot ring" />
          </g>
        )}
      </svg>
      <figcaption className="small">
        {h ? (
          <><b>{formatDay(h.day, true)}</b>: {h.v.toFixed(1)}{prev && <span className={h.v - prev.v >= 0 ? 'good-text' : 'bad-text'}> ({h.v - prev.v >= 0 ? '+' : '−'}{Math.abs(h.v - prev.v).toFixed(1)} on the month before)</span>}</>
        ) : (
          <span className="muted">{label}, month by month. Move over the line to read a month.</span>
        )}
      </figcaption>
    </figure>
  );
}
