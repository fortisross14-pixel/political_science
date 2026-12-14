// Shared chart pieces. One diverging scale for "better or worse for you": a green pole and a red
// pole meeting in a neutral gray, five steps a side by lightness, so the eye reads strength before
// it reads hue. Green and red are hard to tell apart for some readers, so every colored cell also
// carries arrows or a signed number: color is never the only signal.
import type { ReactNode } from 'react';

export const POS = '#1f7a56';
export const NEG = '#b8432a';
export const MID = '#ecedea';

/** Steps of a change in approval points: about the same, a little, some, a lot, a great deal. */
// The first and third steps match the district arrows (impact.ts ARROWS): one arrow, two arrows.
const STEPS = [0.05, 0.15, 0.4, 0.8];
export const levelOf = (v: number) => {
  const a = Math.abs(v);
  let k = 0;
  while (k < STEPS.length && a >= STEPS[k]!) k++;
  return k * Math.sign(v);
};

const mix = (pole: string, share: number) => (share <= 0 ? MID : `color-mix(in oklab, ${pole} ${Math.round(share * 100)}%, ${MID})`);

/** The fill and ink for a step on the scale (-4..4). */
export function heatStyle(level: number): { background: string; color: string } {
  const a = Math.abs(level);
  return { background: mix(level > 0 ? POS : NEG, [0, 0.22, 0.45, 0.72, 1][a]!), color: a >= 3 ? '#fff' : 'var(--ink)' };
}

/** A forecast change, as color and arrows (never an exact number before the fact). */
export function Heat({ v, children, title }: { v: number; children?: ReactNode; title?: string }) {
  const k = levelOf(v);
  const arrows = k === 0 ? '–' : (k > 0 ? '▲' : '▼').repeat(Math.abs(k) >= 3 ? 2 : 1);
  const words = k === 0 ? 'about the same' : `${Math.abs(k) >= 3 ? 'a lot' : 'a little'} ${k > 0 ? 'better' : 'worse'}`;
  return (
    <span className="heat" style={heatStyle(k)} title={title ?? words} aria-label={words} role="img">
      {children ?? arrows}
    </span>
  );
}

/** The key to the scale. */
export function HeatLegend() {
  return (
    <div className="heat-legend small" aria-hidden="true">
      <span className="muted">Worse</span>
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
        <i key={k} style={heatStyle(k)}>{k === 0 ? '–' : (k > 0 ? '▲' : '▼').repeat(Math.abs(k) >= 3 ? 2 : 1)}</i>
      ))}
      <span className="muted">Better</span>
    </div>
  );
}

/** Approval (0–100) on the same scale, centered on an even split. */
export function approvalStyle(x: number) {
  const d = x - 50;
  const a = Math.abs(d);
  const k = a < 3 ? 0 : a < 8 ? 1 : a < 15 ? 2 : a < 25 ? 3 : 4;
  return heatStyle(k * Math.sign(d));
}

export interface Bubble {
  key: string;
  x: number;
  y: number;
  size: number;
  label: string;
  detail: string;
  hot?: boolean;
}

/**
 * Bubbles on two axes, with a shaded corner for what to act on. x and y are 0..1 of the plot;
 * size is relative (area-true). Labels only on the hot ones, the rest on hover.
 */
export function BubbleChart({ points, xLabel, yLabel, corner, onPick }: { points: Bubble[]; xLabel: string; yLabel: string; corner: string; onPick?: (key: string) => void }) {
  const W = 520;
  const H = 300;
  const L = 44;
  const B = 34;
  const T = 10;
  const R = 12;
  const pw = W - L - R;
  const ph = H - T - B;
  const max = Math.max(...points.map((p) => p.size), 1);
  const rad = (s: number) => 4 + 14 * Math.sqrt(s / max);
  // Labels that would overlap one already placed are left to the hover.
  const placed: { x: number; y: number }[] = [];
  const labelAt = (x: number, y: number) => {
    if (placed.some((p) => Math.abs(p.x - x) < 150 && Math.abs(p.y - y) < 14)) return false;
    placed.push({ x, y });
    return true;
  };
  return (
    <figure className="bub-fig">
    <figcaption className="small"><i className="bub-key" aria-hidden="true" /> {corner}</figcaption>
    <svg className="bubbles" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${yLabel} against ${xLabel}`}>
      <rect x={L + pw / 2} y={T + ph / 2} width={pw / 2} height={ph / 2} className="bub-corner" />
      <line x1={L} y1={T + ph} x2={L + pw} y2={T + ph} className="bub-axis" />
      <line x1={L} y1={T} x2={L} y2={T + ph} className="bub-axis" />
      <line x1={L + pw / 2} y1={T} x2={L + pw / 2} y2={T + ph} className="bub-grid" />
      <line x1={L} y1={T + ph / 2} x2={L + pw} y2={T + ph / 2} className="bub-grid" />
      <text x={L + pw / 2} y={H - 6} textAnchor="middle" className="bub-label">{xLabel} →</text>
      <text x={12} y={T + ph / 2} textAnchor="middle" className="bub-label" transform={`rotate(-90 12 ${T + ph / 2})`}>{yLabel} →</text>
      {points.slice().sort((a, b) => b.size - a.size).map((p) => {
        const cx = L + (0.04 + 0.92 * p.x) * pw;
        const cy = T + (1 - (0.04 + 0.92 * p.y)) * ph;
        const right = cx < L + pw - 170;
        return (
          <g key={p.key} className={`bub ${p.hot ? 'hot' : ''}`} onClick={() => onPick?.(p.key)}>
            <circle cx={cx} cy={cy} r={rad(p.size)}>
              <title>{`${p.label}\n${p.detail}`}</title>
            </circle>
            {p.hot && labelAt(cx, cy) && <text x={right ? cx + rad(p.size) + 4 : cx - rad(p.size) - 4} y={cy + 4} textAnchor={right ? 'start' : 'end'} className="bub-name">{p.label.length > 26 ? `${p.label.slice(0, 25)}…` : p.label}</text>}
          </g>
        );
      })}
    </svg>
    </figure>
  );
}
