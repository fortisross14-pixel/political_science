// Art drawn in code: the skyline of the place you serve, behind each page's header. A small town
// gets houses, a steeple and a water tower; a city gets towers with lit windows; a state its
// capitol dome; the nation the Capitol and the monument. The sky follows the season.
import { memo, type JSX } from 'react';
import { ymd } from '../engine/calendar';
import { anyPlace } from '../world/levers';

const W = 1200;

/** Landmarks of each real place in the game, from its description. */
type Feature = 'mountains' | 'snow' | 'pines' | 'harbor' | 'river' | 'rail' | 'stacks' | 'college' | 'mesa' | 'dome' | 'lift' | 'blocks' | 'station';
const FEATURES: Record<string, Feature[]> = {
  'maple-hollow': ['station', 'rail'],
  'ashford-heights': ['blocks'],
  'pine-notch': ['mountains', 'pines'],
  millhaven: ['stacks', 'river'],
  oberfield: ['college'],
  oakmont: ['river'],
  'twin-forks': ['rail'],
  'port-sterling': ['harbor', 'rail'],
  'juniper-flats': ['mesa'],
  'granite-falls': ['dome', 'river', 'mountains'],
  'sugar-gap': ['mountains', 'snow', 'lift', 'pines'],
  'state-WA': ['mountains', 'snow', 'harbor'],
  'state-VT': ['mountains', 'pines'],
  'state-NY': ['harbor'],
  'state-OH': ['river', 'stacks'],
  'state-GA': ['pines'],
};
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
  // Under 60,000 people it reads as a town, whatever its charter says.
  const kind = place && (place.kind === 'state' || place.kind === 'nation' || place.pop >= 60000) ? place.kind : 'town';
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
  const feat = new Set(FEATURES[placeId] ?? []);
  const far: { d: string; cls: string }[] = [];
  const extra: JSX.Element[] = [];
  if (feat.has('mountains')) {
    for (let i = 0; i < 4; i++) {
      const cx = W * (0.1 + i * 0.27) + r() * 60;
      const hgt = 70 + r() * 50;
      const half = 130 + r() * 80;
      far.push({ d: `M${cx - half} ${g} L${cx} ${g - hgt} L${cx + half} ${g} Z`, cls: 'sk-mtn' });
      if (feat.has('snow')) far.push({ d: `M${cx - half * 0.28} ${g - hgt * 0.72} L${cx} ${g - hgt} L${cx + half * 0.28} ${g - hgt * 0.72} L${cx + 10} ${g - hgt * 0.78} L${cx - 8} ${g - hgt * 0.7} Z`, cls: 'sk-snow' });
    }
  }
  if (feat.has('mesa')) {
    for (let i = 0; i < 3; i++) {
      const x = W * (0.05 + i * 0.33) + r() * 80;
      const w = 160 + r() * 120;
      const hgt = 36 + r() * 26;
      far.push({ d: `M${x} ${g} L${x + 24} ${g - hgt} H${x + w - 24} L${x + w} ${g} Z`, cls: 'sk-mesa' });
    }
  }
  if (feat.has('pines')) {
    for (let i = 0; i < 16; i++) {
      const x = r() * W;
      const sz = 14 + r() * 16;
      extra.push(<path key={`p${i}`} d={`M${x} ${g - sz * 2.6} L${x + sz * 0.7} ${g - sz * 0.4} H${x - sz * 0.7} Z`} className="sk-tree" />);
    }
  }
  if (feat.has('college')) {
    // A hill with the college tower and its clock.
    const cx = W * 0.62;
    far.push({ d: `M${cx - 260} ${g} Q ${cx} ${g - 70} ${cx + 260} ${g} Z`, cls: 'sk-hill' });
    front.push(`M${cx - 70} ${g - 30} V${g - 50} H${cx + 70} V${g - 30} Z`);
    front.push(`M${cx - 11} ${g - 50} V${g - 96} L${cx} ${g - 112} L${cx + 11} ${g - 96} V${g - 50} Z`);
    extra.push(<circle key="clock" cx={cx} cy={g - 84} r={5} className="sk-win" />);
  }
  if (feat.has('dome')) {
    const cx = W * 0.5;
    front.push(`M${cx - 60} ${g} V${g - 22} H${cx + 60} V${g} Z`);
    extra.push(<path key="gold" d={`M${cx - 28} ${g - 22} Q ${cx} ${g - 74} ${cx + 28} ${g - 22} Z`} className="sk-gold" />);
  }
  if (feat.has('blocks')) {
    for (let i = 0; i < 4; i++) {
      const x = W * (0.12 + i * 0.22) + r() * 40;
      front.push(`M${x} ${g} V${g - 64} H${x + 60} V${g} Z`);
      for (let y = g - 56; y < g - 6; y += 12) for (let wx = x + 6; wx < x + 54; wx += 10) if (r() < 0.4) windows.push({ x: wx, y });
    }
  }
  if (feat.has('stacks')) {
    for (let i = 0; i < 3; i++) {
      const x = W * (0.18 + i * 0.26) + r() * 50;
      front.push(`M${x - 40} ${g} V${g - 34} L${x - 20} ${g - 46} V${g - 34} L${x} ${g - 46} V${g - 34} L${x + 20} ${g - 46} V${g} Z`);
      front.push(`M${x + 26} ${g} V${g - 96} H${x + 36} V${g} Z`);
      if (i !== 1) extra.push(<g key={`s${i}`} className="sk-smoke"><circle cx={x + 31} cy={g - 104} r={7} /><circle cx={x + 40} cy={g - 116} r={9} /><circle cx={x + 52} cy={g - 128} r={11} /></g>);
    }
  }
  if (feat.has('lift')) {
    const x0 = W * 0.36;
    const x1 = W * 0.5;
    extra.push(<line key="lift" x1={x0} y1={g - 4} x2={x1} y2={g - 104} className="sk-cable" />);
    for (let k = 1; k < 6; k++) extra.push(<rect key={`ch${k}`} x={x0 + ((x1 - x0) * k) / 6 - 3} y={g - 4 - (100 * k) / 6 + 3} width="6" height="6" className="sk-front" />);
  }
  const ground: JSX.Element[] = [];
  if (feat.has('river')) {
    const x = W * (0.42 + r() * 0.12);
    ground.push(<path key="river" d={`M${x} ${H} Q ${x + 30} ${g + 8} ${x + 90} ${g} H${x + 150} Q ${x + 120} ${g + 8} ${x + 140} ${H} Z`} className="sk-water" />);
    ground.push(<path key="bridge" d={`M${x + 40} ${g - 2} Q ${x + 115} ${g - 30} ${x + 190} ${g - 2}`} className="sk-bridge" />);
  }
  if (feat.has('harbor')) {
    ground.push(<rect key="sea" x={W * 0.62} y={g - 1} width={W * 0.38} height={H - g + 1} className="sk-water" />);
    ground.push(<path key="ship" d={`M${W * 0.74} ${g - 2} H${W * 0.86} L${W * 0.84} ${g + 6} H${W * 0.76} Z M${W * 0.78} ${g - 2} V${g - 14} H${W * 0.82} V${g - 2} Z`} className="sk-front" />);
    ground.push(<path key="crane" d={`M${W * 0.64} ${g} V${g - 70} H${W * 0.7} M${W * 0.64} ${g - 70} L${W * 0.61} ${g - 66}`} className="sk-bridge" />);
  }
  if (feat.has('rail') || feat.has('station')) {
    ground.push(<line key="rail" x1={0} y1={g + 5} x2={W} y2={g + 5} className="sk-rail" />);
    ground.push(<g key="train" className="sk-train"><rect x={-180} y={g - 9} width={54} height={13} rx={3} /><rect x={-122} y={g - 9} width={54} height={13} rx={3} /><rect x={-64} y={g - 11} width={58} height={15} rx={5} /></g>);
  }
  if (feat.has('station')) {
    const x = W * 0.2;
    front.push(`M${x} ${g} V${g - 28} L${x + 40} ${g - 44} L${x + 80} ${g - 28} V${g} Z`);
    windows.push({ x: x + 18, y: g - 20 }, { x: x + 58, y: g - 20 });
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
      {far.map((f, i) => <path key={`f${i}`} d={f.d} className={f.cls} />)}
      {back.map((d, i) => <path key={i} d={d} className="sk-back" />)}
      {trees.map((t, i) => <g key={i} transform={`translate(${t.x} ${g}) scale(${t.s})`} className="sk-tree"><circle cy="-22" r="13" /><rect x="-2" y="-12" width="4" height="12" /></g>)}
      {front.map((d, i) => <path key={i} d={d} className="sk-front" />)}
      {windows.map((w, i) => <rect key={i} x={w.x} y={w.y} width="4" height="5" className="sk-win" />)}
      {extra}
      <rect y={g} width={W} height={H - g} className="sk-ground" />
      {ground}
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

// ---------- Faces: a simple drawn portrait for every person, the same for a name every time ----------
const SKIN = ['#f6d7c3', '#eec1a0', '#d9a07a', '#b97a55', '#8d5a3b', '#5e3b28'];
const HAIR = ['#1d1a18', '#3b2a20', '#6b4a2e', '#a8743f', '#d9b36a', '#9a9a9a', '#e8e4dc', '#8a3324'];
const SUIT = ['#1f2f55', '#3a3f4b', '#5b2333', '#2f4f46', '#4a4f63', '#6b5b45'];
const partyRing = (party: string) => (party === 'D' ? '#2f5bea' : party === 'R' ? '#e0393e' : '#8a8fa0');

function FaceInner({ name, party, size = 40, ring = true }: { name: string; party: string; size?: number; ring?: boolean }) {
  const r = rand(name);
  const skin = SKIN[Math.floor(r() * SKIN.length)]!;
  const old = r() < 0.25;
  const hair = old ? HAIR[5 + Math.floor(r() * 2)]! : HAIR[Math.floor(r() * 5)]!;
  const style = Math.floor(r() * 6); // 0 short, 1 side part, 2 long, 3 bun, 4 bald, 5 curly
  const suit = SUIT[Math.floor(r() * SUIT.length)]!;
  const glasses = r() < 0.3;
  const tie = r() < 0.5;
  const smile = r() < 0.7;
  const id = `fc-${name.replace(/[^a-z0-9]/gi, '')}-${size}`;
  return (
    <svg className="face" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs><clipPath id={id}><circle cx="32" cy="32" r={ring ? 28 : 32} /></clipPath></defs>
      {ring && <circle cx="32" cy="32" r="32" fill={partyRing(party)} />}
      <g clipPath={`url(#${id})`}>
        <rect width="64" height="64" fill="#e5e9f2" />
        {style === 2 && <path d="M14 30 Q14 10 32 10 Q50 10 50 30 V52 H14 Z" fill={hair} />}
        <path d="M10 64 Q12 46 32 45 Q52 46 54 64 Z" fill={suit} />
        <path d="M26 45 L32 54 L38 45 Z" fill="#fff" />
        {tie && <path d="M31 50 L33 50 L34 60 L32 63 L30 60 Z" fill={partyRing(party)} />}
        <rect x="28" y="38" width="8" height="8" fill={skin} />
        <ellipse cx="32" cy="29" rx="12" ry="14" fill={skin} />
        {style === 0 && <path d="M20 26 Q20 13 32 13 Q44 13 44 26 Q40 19 32 19 Q24 19 20 26 Z" fill={hair} />}
        {style === 1 && <path d="M20 27 Q19 13 33 13 Q45 14 44 27 Q42 20 36 19 Q28 22 20 27 Z" fill={hair} />}
        {style === 2 && <path d="M20 28 Q20 14 32 14 Q44 14 44 28 Q38 20 28 22 Q22 24 20 28 Z" fill={hair} />}
        {style === 3 && <><circle cx="32" cy="12" r="6" fill={hair} /><path d="M20 26 Q20 15 32 15 Q44 15 44 26 Q38 20 32 20 Q26 20 20 26 Z" fill={hair} /></>}
        {style === 4 && <path d="M20 28 Q19 22 22 20 Q21 26 22 30 Z M44 28 Q45 22 42 20 Q43 26 42 30 Z" fill={hair} />}
        {style === 5 && <path d="M19 27 Q16 14 26 12 Q32 8 38 12 Q48 14 45 27 Q42 19 32 19 Q22 19 19 27 Z" fill={hair} stroke={hair} strokeWidth="3" strokeLinejoin="round" />}
        <circle cx="27.5" cy="29" r="1.4" fill="#1d1a18" />
        <circle cx="36.5" cy="29" r="1.4" fill="#1d1a18" />
        {glasses && <g fill="none" stroke="#1d1a18" strokeWidth="1.1"><circle cx="27.5" cy="29" r="3.4" /><circle cx="36.5" cy="29" r="3.4" /><path d="M31 29 H33" /></g>}
        <path d={smile ? 'M28 35 Q32 38.5 36 35' : 'M28.5 36 H35.5'} fill="none" stroke="#7a3b2e" strokeWidth="1.3" strokeLinecap="round" />
      </g>
    </svg>
  );
}
export const Face = memo(FaceInner);

// ---------- Election night: the skyline after dark, with fireworks for a win or rain for a loss ----------
export function NightScene({ placeId, day, mood }: { placeId: string; day: number; mood: 'live' | 'won' | 'lost' }) {
  const r = rand(`${placeId}-night`);
  const bursts = Array.from({ length: 5 }, (_, i) => ({ x: 120 + i * 230 + r() * 80, y: 30 + r() * 40, c: ['#f2b632', '#ff6b6b', '#6be0ff', '#b892ff', '#7be0ad'][i]!, d: i * 0.45 }));
  const drops = Array.from({ length: 70 }, () => ({ x: r() * 1200, y: r() * 160, d: r() * 1.2 }));
  const stars = Array.from({ length: 30 }, () => ({ x: r() * 1200, y: r() * 70, s: 0.6 + r() }));
  return (
    <div className={`night-scene ${mood}`}>
      <Skyline placeId={placeId} day={day} night />
      <svg className="night-over" viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {mood !== 'lost' && stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff" className="ns-star" style={{ animationDelay: `${(i % 7) * 0.4}s` }} />)}
        {mood === 'live' && <g className="ns-beams"><path d="M300 160 L250 0 L290 0 Z" /><path d="M900 160 L940 0 L980 0 Z" /></g>}
        {mood === 'won' && bursts.map((b, i) => (
          <g key={i} className="ns-burst" style={{ animationDelay: `${b.d}s`, transformOrigin: `${b.x}px ${b.y}px` }}>
            {Array.from({ length: 12 }, (_, k) => {
              const a = (k / 12) * Math.PI * 2;
              return <line key={k} x1={b.x + Math.cos(a) * 6} y1={b.y + Math.sin(a) * 6} x2={b.x + Math.cos(a) * 26} y2={b.y + Math.sin(a) * 26} stroke={b.c} strokeWidth="2.5" strokeLinecap="round" />;
            })}
          </g>
        ))}
        {mood === 'lost' && drops.map((d, i) => <line key={i} x1={d.x} y1={d.y} x2={d.x - 4} y2={d.y + 12} className="ns-drop" style={{ animationDelay: `${d.d}s` }} />)}
      </svg>
    </div>
  );
}
