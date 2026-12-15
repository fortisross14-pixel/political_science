// Small shared pieces.
import { useEffect, useRef, useState } from 'react';
import { EVENT_COST } from '../data/events';
import type { Fx, Member } from '../engine/types';
import { GROUPS, INDICATORS } from '../world/groups';
import type { GroupId, IndicatorId } from '../world/types';

export const money = (k: number) => {
  const a = Math.abs(k);
  if (a < 0.5) return '$0';
  const body = a >= 1e9 ? `${(a / 1e9).toFixed(a >= 1e10 ? 1 : 2)}T` : a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}B` : a >= 1000 ? `${(a / 1000).toFixed(a >= 100000 ? 0 : a >= 10000 ? 1 : 2)}M` : `${Math.round(a)}k`;
  return `${k < 0 ? '−' : ''}$${body}`;
};
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const signed = (x: number, digits = 0) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(digits)}`;

/** How an electorate sees a change, as a tag. */
export function ViewTag({ v, who }: { v: number; who: string }) {
  if (v > 0.6) return <span className="tag good">{who} wants it</span>;
  if (v < -0.6) return <span className="tag bad">{who} is against it</span>;
  return <span className="tag">{who} is split</span>;
}

const leanClass = (p: number) => (p >= 0.8 ? 'y' : p >= 0.6 ? 'ly' : p > 0.4 ? 'u' : p > 0.2 ? 'ln' : 'n');
export const leanWord = (p: number) => (p >= 0.8 ? 'Yes' : p >= 0.6 ? 'Lean yes' : p > 0.4 ? 'Undecided' : p > 0.2 ? 'Lean no' : 'No');

/** One dot per council seat, colored by how they lean. `you` adds your own seat. */
export function WhipBar({ rows, expected, you, total, need }: { rows: { member: Member; p: number }[]; expected: number; you?: boolean; total?: number; need?: number }) {
  const sorted = rows.slice().sort((a, b) => b.p - a.p);
  const seats = rows.length + (you ? 1 : 0);
  // A legislature: delegations of several seats each.
  const weighted = total !== undefined && total > seats;
  // Congress: a few big blocs, drawn in proportion across the full width.
  const wide = weighted && total > 150;
  return (
    <div className={`whip ${wide ? 'wide' : ''}`}>
      <div className="whip-seats">
        {sorted.map((r) => (
          <span key={r.member.id} className={`seat s-${leanClass(r.p)}`} style={wide ? { flex: r.member.seats, width: 'auto' } : weighted ? { width: 8 + r.member.seats * 1.6 } : undefined}
            title={`${r.member.name}${weighted ? `, ${r.member.seats} seats` : ''}: ${leanWord(r.p)} (${Math.round(r.p * 100)}%)`} />
        ))}
        {you && <span className="seat s-you" title="You" />}
      </div>
      <span className="whip-label">
        {weighted ? `~${Math.round(expected)} of ${total} seats yes · needs ${need}` : `~${expected.toFixed(1)} of ${rows.length} ${you ? 'colleagues ' : ''}yes · needs ${need ?? Math.floor(seats / 2) + 1}`}
      </span>
    </div>
  );
}

/** A horizontal share bar: 0..1. */
export function Bar({ value, tone }: { value: number; tone?: 'good' | 'bad' | 'auto' }) {
  const t = tone === 'auto' ? (value >= 0.55 ? 'good' : value < 0.45 ? 'bad' : '') : (tone ?? '');
  return (
    <div className={`bar ${t}`}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function FxChips({ fx, who, group, pop, funds }: { fx: Fx; who?: string; group?: GroupId; pop: number; funds?: (units: number) => string }) {
  const chips: { text: string; up: boolean }[] = [];
  const add = (label: string, v: number | undefined, good = true) => {
    if (v) chips.push({ text: `${label} ${signed(v, Math.abs(v) < 10 && v % 1 ? 1 : 0)}`, up: v > 0 === good });
  };
  for (const [g, v] of Object.entries(fx.groups ?? {})) add(g === 'all' ? 'Approval' : GROUPS[g as GroupId].short, v);
  if (group) add(GROUPS[group].short, fx.who);
  add('Recognition', fx.rec);
  add('Capital', fx.pc);
  add('Energy', fx.energy);
  if (fx.funds) chips.push({ text: `${fx.funds > 0 ? '+' : '−'}${funds ? funds(Math.abs(fx.funds)) : `$${Math.abs(fx.funds).toLocaleString()}`} war chest`, up: fx.funds > 0 });
  add('Integrity', fx.integrity);
  add(who ?? 'Colleague', fx.rel);
  add('Council', fx.council);
  add('Council anger', fx.anger, false);
  for (const [i, v] of Object.entries(fx.ind ?? {})) add(INDICATORS[i as IndicatorId].name, v);
  if (fx.cost) chips.push({ text: `Treasury ${fx.cost < 0 ? '+' : ''}${money((-fx.cost * EVENT_COST * pop) / 1000)}`, up: fx.cost < 0 });
  const SPECIAL: Record<string, string> = { trim: 'Three budgets cut a step', emCut: 'Four budgets cut a step', emTax: 'Main tax up a step', raise: 'Main tax up a step', borrow: 'Emergency loan' };
  const special = fx.special && SPECIAL[fx.special];
  if (special) chips.push({ text: special, up: false });
  if (fx.works?.e) chips.push({ text: `Biggest project ${Math.round(fx.works.e * 100)}% less useful`, up: false });
  if (fx.works?.delay) chips.push({ text: `Biggest project ${fx.works.delay} days late`, up: false });
  if (!chips.length && !fx.followUp && !fx.special && !fx.next) return <div className="chips"><span className="chip">No effect</span></div>;
  return (
    <div className="chips">
      {chips.map((c) => <span key={c.text} className={`chip ${c.up ? 'up' : 'down'}`}>{c.text}</span>)}
      {fx.followUp && <span className="chip warn">This may come back</span>}
      {fx.next && <span className="chip warn">The story continues in about {Math.round(fx.next.inDays / 7)} weeks</span>}
    </div>
  );
}

export function Sparkline({ points, height = 60 }: { points: number[]; height?: number }) {
  if (points.length < 2) return <div className="muted small">Not enough history yet.</div>;
  const w = 100;
  const min = Math.min(30, ...points);
  const max = Math.max(70, ...points);
  const xy = points.map((p, i) => `${(i / (points.length - 1)) * w},${height - ((p - min) / (max - min)) * height}`);
  const mid = height - ((50 - min) / (max - min)) * height;
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ height }}>
      <line x1="0" x2={w} y1={mid} y2={mid} className="spark-mid" />
      <polyline points={xy.join(' ')} className="spark-line" />
    </svg>
  );
}

/** A stat that tweens to its new value and floats a +/- tag when it changes. */
export function AnimatedStat(props: {
  label: string;
  value: number;
  format: (v: number) => string;
  big?: boolean;
  meter?: boolean;
  tone?: 'good' | 'bad';
  /** While the clock runs, update silently. */
  quiet?: boolean;
  /** Smallest change worth showing. */
  step?: number;
  popFormat?: (d: number) => string;
  icon?: import('lucide-react').LucideIcon;
}) {
  const { label, value, format, big, meter, tone, quiet, step = 0.5, popFormat, icon: Icon } = props;
  const [shown, setShown] = useState(value);
  const [pop, setPop] = useState<{ id: number; delta: number } | undefined>();
  const prev = useRef(value);
  const quietRef = useRef(quiet);
  quietRef.current = quiet;

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    const delta = value - from;
    const reduce = document.documentElement.classList.contains('reduce-motion');
    if (quietRef.current || reduce || Math.abs(delta) < step) {
      setShown(value);
      return;
    }
    setPop({ id: Date.now(), delta });
    const start = performance.now();
    let raf = 0;
    const run = (t: number) => {
      const k = Math.min(1, (t - start) / 600);
      setShown(from + delta * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(run);
      else setShown(value);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [value, step]);

  const mag = Math.abs(pop?.delta ?? 0);
  return (
    <div className={`stat ${big ? 'stat-big' : ''} ${tone ?? ''}`}>
      <div className="stat-label">{Icon && <Icon size={13} strokeWidth={2.4} aria-hidden="true" />}{label}</div>
      <div className="stat-value">
        {format(shown)}
        {pop && (
          <span key={pop.id} className={`stat-pop ${pop.delta > 0 ? 'up' : 'down'}`} onAnimationEnd={() => setPop(undefined)}>
            {popFormat ? popFormat(pop.delta) : `${pop.delta > 0 ? '+' : '−'}${mag.toFixed(mag < 10 ? 1 : 0)}`}
          </span>
        )}
      </div>
      {meter && <div className="meter thin"><i style={{ width: `${Math.max(0, Math.min(100, shown))}%` }} /></div>}
    </div>
  );
}
