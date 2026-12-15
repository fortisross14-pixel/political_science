// Art drawn in code: the skyline of the place you serve, behind each page's header. A small town
// gets houses, a steeple and a water tower; a city gets towers with lit windows; a state its
// capitol dome; the nation the Capitol and the monument. The sky follows the season.
import { memo } from 'react';
import { ymd } from '../engine/calendar';
import { anyPlace } from '../world/levers';

const W = 1200;
const H = 160;

function rand(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Sky colours by season: [top, bottom, sun]. */
const SKIES: Record<string, [string, string, string]> = {
  winter: ['#c9d6ec', '#eef2f9', '#fff6da'],
  spring: ['#a9d3f2', '#eaf6f0', '#fff1b8'],
  summer: ['#8fc3ff', '#fff1d6', '#ffd66b'],
  fall: ['#f2c49b', '#fbeedd', '#ffb35c'],
};
const season = (m: number) => (m <= 1 || m === 11 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'fall');

function house(x: number, w: number, h: number, roof: number) {
  const g = H - 18;
  return `M${x} ${g} V${g - h} L${x + w / 2} ${g - h - roof} L${x + w} ${g - h} V${g} Z`;
}

function SkylineInner({ placeId, day, night }: { placeId: string; day: number; night?: boolean }) {
  const place = anyPlace(placeId);
  const kind = place?.kind ?? 'town';
  const r = rand(placeId);
  const sky = night ? (['#14213d', '#1f2f55', '#f6e7b0'] as [string, string, string]) : SKIES[season(ymd(day).m)]!;
  const g = H - 18;
  const back: string[] = [];
  const front: string[] = [];
  const windows: { x: number; y: number }[] = [];
  const trees: { x: number; s: number }[] = [];
  // The far layer: hills for a town, a blur of buildings for anything bigger.
  if (kind === 'town') {
    back.push(`M0 ${g - 20} Q ${W * 0.2} ${g - 70} ${W * 0.42} ${g - 30} T ${W * 0.8} ${g - 40} T ${W} ${g - 25} V ${H} H 0 Z`);
    for (let x = 30; x < W - 40; ) {
      const w = 34 + r() * 30;
      const h = 18 + r() * 18;
      if (r() < 0.82) front.push(house(x, w, h, 10 + r() * 12));
      if (r() < 0.5) windows.push({ x: x + w / 2 - 3, y: g - h / 2 - 4 });
      if (r() < 0.45) trees.push({ x: x + w + 8, s: 0.7 + r() * 0.6 });
      x += w + 18 + r() * 40;
    }
    // A steeple and a water tower.
    const cx = W * (0.3 + r() * 0.15);
    front.push(`M${cx} ${g} V${g - 46} L${cx + 11} ${g - 84} L${cx + 22} ${g - 46} V${g} Z`);
    const tx = W * (0.68 + r() * 0.12);
    front.push(`M${tx} ${g} L${tx + 6} ${g - 50} H${tx + 30} L${tx + 36} ${g} H${tx + 32} L${tx + 27} ${g - 46} H${tx + 9} L${tx + 4} ${g} Z`);
    front.push(`M${tx - 4} ${g - 50} Q ${tx + 18} ${g - 90} ${tx + 40} ${g - 50} Z`);
  } else {
    for (let x = 0; x < W; ) {
      const w = 26 + r() * 40;
      const h = (kind === 'city' ? 40 : 30) + r() * (kind === 'city' ? 60 : 40);
      back.push(`M${x} ${H} V${g - h} H${x + w} V${H} Z`);
      x += w + 2;
    }
    const tall = kind === 'city' ? 9 : 6;
    for (let i = 0; i < tall; i++) {
      const x = 40 + r() * (W - 120);
      const w = 30 + r() * 34;
      const h = 50 + r() * (kind === 'city' ? 80 : 50);
      if (kind !== 'city' && Math.abs(x + w / 2 - W / 2) < 170) continue;
      front.push(`M${x} ${g} V${g - h} H${x + w} V${g} Z`);
      for (let y = g - h + 8; y < g - 8; y += 11) for (let wx = x + 5; wx < x + w - 6; wx += 9) if (r() < 0.28) windows.push({ x: wx, y });
    }
    if (kind !== 'city') {
      // The dome: drum, colonnade, dome, lantern.
      const cx = W / 2;
      const s = kind === 'nation' ? 1.25 : 1;
      front.push(`M${cx - 150 * s} ${g} V${g - 26 * s} H${cx + 150 * s} V${g} Z`);
      front.push(`M${cx - 60 * s} ${g - 26 * s} V${g - 54 * s} H${cx + 60 * s} V${g - 26 * s} Z`);
      front.push(`M${cx - 52 * s} ${g - 54 * s} Q ${cx} ${g - 130 * s} ${cx + 52 * s} ${g - 54 * s} Z`);
      front.push(`M${cx - 6 * s} ${g - 100 * s} V${g - 118 * s} H${cx + 6 * s} V${g - 100 * s} Z`);
      for (let k = -4; k <= 4; k++) windows.push({ x: cx + k * 12 * s - 2, y: g - 44 * s });
      if (kind === 'nation') {
        const ox = W * 0.82;
        front.push(`M${ox} ${g} L${ox + 5} ${g - 120} L${ox + 9} ${g - 130} L${ox + 13} ${g - 120} L${ox + 18} ${g} Z`);
      }
    }
    for (let i = 0; i < 10; i++) trees.push({ x: r() * W, s: 0.6 + r() * 0.5 });
  }
  const clouds = [0.15, 0.55, 0.85].map((x, i) => ({ x: W * x + r() * 60, y: 22 + r() * 26, s: 0.7 + r() * 0.6, i }));
 const id = `sky-${placeId}${night ? '-n' : ''}`;
  return (
    <svg className={`skyline ${night ? 'night' : ''}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id})`} />
      <circle cx={W * 0.9} cy={40} r={night ? 14 : 22} fill={sky[2]} opacity="0.85" />
      {!night && clouds.map((c) => (
        <g key={c.i} className={`cloud cloud-${c.i}`} transform={`translate(${c.x} ${c.y}) scale(${c.s})`} fill="#fff" opacity="0.8">
          <ellipse cx="0" cy="0" rx="34" ry="11" /><ellipse cx="18" cy="-7" rx="20" ry="11" /><ellipse cx="-16" cy="-4" rx="16" ry="9" />
        </g>
      ))}
      {back.map((d, i) => <path key={i} d={d} className="sk-back" />)}
      {trees.map((t, i) => <g key={i} transform={`translate(${t.x} ${g}) scale(${t.s})`} className="sk-tree"><circle cy="-22" r="13" /><rect x="-2" y="-12" width="4" height="12" /></g>)}
      {front.map((d, i) => <path key={i} d={d} className="sk-front" />)}
      {windows.map((w, i) => <rect key={i} x={w.x} y={w.y} width="4" height="5" className="sk-win" />)}
      <rect y={g} width={W} height={H - g} className="sk-ground" />
    </svg>
  );
}

export const Skyline = memo(SkylineInner, (a, b) => a.placeId === b.placeId && a.night === b.night && season(ymd(a.day).m) === season(ymd(b.day).m));

/** A campaign button with your initials, ringed in your party's colour. */
export function Badge({ name, party, size = 40 }: { name: string; party: 'D' | 'R' | 'I'; size?: number }) {
  const ini = name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  const ring = party === 'D' ? '#2f5bea' : party === 'R' ? '#e0393e' : '#8a8fa0';
  return (
    <svg className="badge-pin" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill={ring} />
      <circle cx="20" cy="20" r="15" fill="#fff" />
      <circle cx="20" cy="20" r="13" fill="#14213d" />
      <text x="20" y="24.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#f2b632" fontFamily="Archivo, sans-serif">{ini}</text>
    </svg>
  );
}
