// Small shared pieces.
import { useEffect, useRef, useState } from 'react';
import { leanLabel } from '../engine/sim';
import type { CouncilMember, EventOption } from '../engine/types';

export function WardViewTag({ v }: { v: number }) {
  if (v > 0.4) return <span className="tag good">Your ward wants it</span>;
  if (v < -0.4) return <span className="tag bad">Your ward opposes it</span>;
  return <span className="tag">Your ward is split</span>;
}

const LEAN_CLASS: Record<string, string> = { Yes: 'y', 'Lean yes': 'ly', Undecided: 'u', 'Lean no': 'ln', No: 'n' };

export function CityTag({ v }: { v: number }) {
  if (v > 0.3) return <span className="tag good">The city wants it</span>;
  if (v < -0.3) return <span className="tag bad">The city is against it</span>;
  return <span className="tag">The city is split</span>;
}

export function WhipBar({ rows, expected, mayor }: { rows: { member: CouncilMember; p: number }[]; expected: number; mayor?: boolean }) {
  const sorted = rows.slice().sort((a, b) => b.p - a.p);
  return (
    <div className="whip">
      <div className="whip-seats">
        {sorted.map((r) => {
          const l = leanLabel(r.p);
          return <span key={r.member.id} className={`seat s-${LEAN_CLASS[l]}`} title={`${r.member.name}: ${l} (${Math.round(r.p * 100)}%)`} />;
        })}
        {!mayor && <span className="seat s-you" title="You" />}
      </div>
      <span className="whip-label">
        {mayor ? `~${expected.toFixed(1)} of 7 yes · needs 4` : `~${expected.toFixed(1)} of 6 colleagues yes · needs 4 of 7`}
      </span>
    </div>
  );
}

export function EffectChips({ fx, who }: { fx: EventOption['effects']; who?: string }) {
  const chips: [string, number, string?][] = [];
  if (fx.approval) chips.push(['Approval', fx.approval]);
  if (fx.recognition) chips.push(['Recognition', fx.recognition]);
  if (fx.pc) chips.push(['Capital', fx.pc]);
  if (fx.energy) chips.push(['Energy', fx.energy]);
  if (fx.funds) chips.push(['$', fx.funds, 'money']);
  if (fx.integrity) chips.push(['Integrity', fx.integrity]);
  if (fx.relationship) chips.push([who ?? 'Colleague', fx.relationship]);
  if (!chips.length && !fx.followUp) return <div className="chips"><span className="chip">No effect</span></div>;
  return (
    <div className="chips">
      {chips.map(([k, v, kind]) => (
        <span key={k} className={`chip ${v > 0 ? 'up' : 'down'}`}>
          {kind === 'money' ? `${v > 0 ? '+' : '−'}$${Math.abs(v).toLocaleString()}` : `${k} ${v > 0 ? '+' : '−'}${Math.abs(v)}`}
        </span>
      ))}
      {fx.followUp && <span className="chip warn">This may come back</span>}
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

/** A stat that tweens to its new value and floats a +/- tag when it changes (game-feel skill). */
export function AnimatedStat(props: {
  label: string;
  value: number;
  format: (v: number) => string;
  big?: boolean;
  meter?: boolean;
  tone?: 'good' | 'bad';
  /** While the clock runs, update silently (no pops every day). */
  quiet?: boolean;
  money?: boolean;
}) {
  const { label, value, format, big, meter, tone, quiet, money } = props;
  const [shown, setShown] = useState(value);
  const [pop, setPop] = useState<{ id: number; delta: number } | undefined>();
  const prev = useRef(value);
  const quietRef = useRef(quiet);
  quietRef.current = quiet;

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    const delta = value - from;
    const threshold = money ? 50 : 0.5;
    const reduce = document.documentElement.classList.contains('reduce-motion');
    if (quietRef.current || reduce || Math.abs(delta) < threshold) {
      setShown(value);
      return;
    }
    setPop({ id: Date.now(), delta });
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 600);
      const ease = 1 - (1 - k) ** 3; // ease-out cubic
      setShown(from + delta * ease);
      if (k < 1) raf = requestAnimationFrame(step);
      else setShown(value); // land exactly on the rest value
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, money]);

  const mag = Math.abs(pop?.delta ?? 0);
  return (
    <div className={`stat ${big ? 'stat-big' : ''} ${tone ?? ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {format(shown)}
        {pop && (
          <span key={pop.id} className={`stat-pop ${pop.delta > 0 ? 'up' : 'down'}`} onAnimationEnd={() => setPop(undefined)}>
            {pop.delta > 0 ? '+' : '−'}
            {money ? `$${Math.round(mag).toLocaleString()}` : mag.toFixed(mag < 10 ? 1 : 0)}
          </span>
        )}
      </div>
      {meter && (
        <div className="meter thin">
          <i style={{ width: `${Math.max(0, Math.min(100, shown))}%` }} />
        </div>
      )}
    </div>
  );
}
