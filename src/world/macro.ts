// The headline numbers of a state or of the country: the things a governor or a president is
// judged on that a mayor never touches. Each trails a target set by the place as it stands, by
// the measures in force (an option's `m` under the key `x.<id>`), and by the business cycle.
import { quirk, type Tier } from './areas';
import type { City, Drivers, GroupId, PlaceDef } from './types';

export interface MacroCtx {
  place: PlaceDef;
  city: City;
  drv: Drivers;
  /** The numbers as they stand. */
  x: Record<string, number>;
  /** What the measures in force add to one of them. */
  m: (id: string) => number;
  /** Yearly balance and debt payments as shares of revenue, and the reserve in years of revenue. */
  balance: number;
  debt: number;
  reserve: number;
  /** Housing demand growth a year, as a share. */
  growth: number;
}

export interface MacroDef {
  id: string;
  tier: 'state' | 'nation';
  name: string;
  line: string;
  fmt: (x: number) => string;
  better: 'up' | 'down';
  min: number;
  max: number;
  /** Where it is heading. */
  target?: (c: MacroCtx) => number;
  /** Share of the gap closed each day. */
  speed?: number;
  /** A stock that builds up or runs down instead: its change a year, and where it starts. */
  flow?: (c: MacroCtx) => number;
  start?: (place: PlaceDef) => number;
  /** The other states, for ranking: centre and spread. */
  others?: [number, number];
  /** Approval points for each point it has risen since you took office. */
  mood?: Partial<Record<GroupId, number>>;
  /** How much one unit of improvement is worth when the term is judged, in points out of 100. */
  weight: number;
}

const pct = (digits = 1, sign = false) => (x: number) => `${sign && x > 0 ? '+' : ''}${x.toFixed(digits)}%`.replace('-', '−');
const dI = (c: MacroCtx, i: keyof City['ind']) => c.city.ind[i] - c.city.s0.ind[i];

const GRADES: [number, string][] = [[92, 'AAA'], [84, 'AA+'], [76, 'AA'], [68, 'AA−'], [60, 'A+'], [52, 'A'], [44, 'A−'], [36, 'BBB+'], [28, 'BBB'], [20, 'BBB−'], [0, 'Junk']];
export const creditGrade = (score: number) => GRADES.find(([min]) => score >= min)![1];

const JOBLESS_MOOD = { workers: -2.2, young: -2, middle: -1.4, seniors: -0.6, affluent: -0.6, business: -0.8 };

export const NATION_MACROS: MacroDef[] = [
  {
    id: 'gdp', tier: 'nation', weight: 7, name: 'Economic growth', line: 'How fast the economy is growing, after inflation, a year.', fmt: pct(1, true), better: 'up', min: -7, max: 8, speed: 0.012,
    target: (c) => 2.2 + 0.07 * dI(c, 'economy') + 2.2 * (c.city.cycle ?? 0) + c.m('gdp') - 0.25 * (c.city.strain ?? 0),
    mood: { business: 1.2, affluent: 0.8, middle: 0.5, workers: 0.5, young: 0.5, seniors: 0.3 },
  },
  {
    id: 'jobless', tier: 'nation', weight: 8, name: 'Unemployment', line: 'The share of people looking for work and not finding it.', fmt: pct(), better: 'down', min: 2.5, max: 15, speed: 0.006,
    target: (c) => 4.4 - 0.6 * ((c.x.gdp ?? 2.2) - 2.2) - 0.03 * dI(c, 'economy') + c.m('jobless'),
    mood: JOBLESS_MOOD,
  },
  {
    id: 'inflation', tier: 'nation', weight: 7, name: 'Inflation', line: 'How fast prices are rising, a year.', fmt: pct(), better: 'down', min: -1, max: 14, speed: 0.006,
    target: (c) => 2.4 + 0.45 * Math.max(0, (c.x.gdp ?? 2.2) - 3.2) - 0.25 * Math.max(0, 0.5 - (c.x.gdp ?? 2.2)) + 0.35 * (c.city.strain ?? 0) + 3 * (-c.balance - (c.city.mref ?? -c.balance)) + c.m('inflation'),
    mood: { seniors: -2, middle: -1.6, workers: -1.6, young: -1, affluent: -0.6, business: -0.6 },
  },
  {
    id: 'trade', tier: 'nation', weight: 3, name: 'Trade balance', line: 'Exports less imports, as a share of the economy. Below zero, the country buys more than it sells.', fmt: pct(1, true), better: 'up', min: -9, max: 4, speed: 0.004,
    target: (c) => -3.0 - 0.3 * ((c.x.gdp ?? 2.2) - 2.2) + c.m('trade'),
  },
  {
    id: 'military', tier: 'nation', weight: 0.6, name: 'Military strength', line: 'What the armed forces could do if asked, out of 100.', fmt: (x) => x.toFixed(0), better: 'up', min: 15, max: 100, speed: 0.003,
    target: (c) => 70 + 55 * (c.drv.fund.police - 1) + c.m('military') - 3 * (c.city.strain ?? 0),
  },
];

const jobsBase = (p: PlaceDef) => 0.8 + 0.5 * p.demandTrend;

export const STATE_MACROS: MacroDef[] = [
  {
    id: 'jobs', tier: 'state', weight: 8, name: 'Job growth', line: 'How fast the number of jobs in the state is growing, a year.', fmt: pct(1, true), better: 'up', min: -6, max: 7, speed: 0.01, others: [1.2, 1.5],
    target: (c) => jobsBase(c.place) + 0.06 * dI(c, 'economy') + 1.8 * (c.city.cycle ?? 0) + c.m('jobs'),
    mood: { business: 0.8, workers: 0.6, young: 0.6, middle: 0.3 },
  },
  {
    id: 'jobless', tier: 'state', weight: 8, name: 'Unemployment', line: 'The share of people looking for work and not finding it.', fmt: pct(), better: 'down', min: 2, max: 15, speed: 0.006, others: [4.4, 1.6],
    target: (c) => 4.2 + 0.06 * (60 - c.place.ind.economy) - 0.55 * ((c.x.jobs ?? jobsBase(c.place)) - jobsBase(c.place)) - 0.03 * dI(c, 'economy') + c.m('jobless'),
    mood: Object.fromEntries(Object.entries(JOBLESS_MOOD).map(([g, w]) => [g, 0.7 * w])),
  },
  {
    id: 'movers', tier: 'state', weight: 1.2, name: 'People moving in', line: 'Arrivals from other states less departures, per 1,000 residents a year.', fmt: (x) => `${x > 0 ? '+' : ''}${x.toFixed(1)}`.replace('-', '−'), better: 'up', min: -25, max: 30, speed: 0.01, others: [1, 9],
    target: (c) => 600 * c.growth - 2 + c.m('movers'),
  },
  {
    id: 'poverty', tier: 'state', weight: 6, name: 'Poverty rate', line: 'The share of people living below the poverty line.', fmt: pct(), better: 'down', min: 4, max: 28, speed: 0.004, others: [12, 4],
    target: (c) => 11 + 0.12 * (55 - c.place.ind.safetyNet) + 0.08 * (60 - c.place.ind.economy) - 0.1 * dI(c, 'safetyNet') - 0.07 * dI(c, 'economy') + c.m('poverty'),
    mood: { workers: -1.2, young: -0.6 },
  },
  {
    id: 'uninsured', tier: 'state', weight: 4, name: 'Uninsured', line: 'The share of people with no health insurance.', fmt: pct(), better: 'down', min: 1.5, max: 25, speed: 0.005, others: [8, 5],
    target: (c) => 6.5 + 0.15 * (55 - c.place.ind.health) - 0.1 * dI(c, 'health') + c.m('uninsured'),
    mood: { workers: -1, seniors: -0.4, young: -0.4 },
  },
  {
    id: 'prison', tier: 'state', weight: 0.04, name: 'People in prison', line: 'State prisoners per 100,000 residents.', fmt: (x) => x.toFixed(0), better: 'down', min: 90, max: 800, speed: 0.003, others: [370, 170],
    target: (c) => 340 + 3 * (55 - c.place.ind.safetyNet) - 1.5 * dI(c, 'safetyNet') + c.m('prison'),
  },
  {
    id: 'pension', tier: 'state', weight: 0.8, name: 'Pension fund', line: 'How much of what the state has promised its retirees is actually in the fund.', fmt: (x) => `${x.toFixed(0)}%`, better: 'up', min: 15, max: 125, others: [74, 22],
    start: (p) => 74 + 16 * quirk(p.id, 'pension'),
    flow: (c) => -1.4 + c.m('pension') + 3 * (c.city.cycle ?? 0),
  },
  {
    id: 'credit', tier: 'state', weight: 0.7, name: 'Credit rating', line: 'What lenders think of the state. A worse rating makes everything you build cost more to borrow for.', fmt: creditGrade, better: 'up', min: 5, max: 100, speed: 0.004, others: [68, 18],
    target: (c) => 60 + 70 * c.reserve + 45 * c.balance - 300 * c.debt + 0.3 * ((c.x.pension ?? 75) - 75) + c.m('credit'),
  },
];

const BY_ID = new Map<string, MacroDef>([...NATION_MACROS, ...STATE_MACROS].map((d) => [`${d.tier}.${d.id}`, d]));
export const macrosFor = (tier: Tier): MacroDef[] => (tier === 'nation' ? NATION_MACROS : tier === 'state' ? STATE_MACROS : []);
export const macroDef = (tier: Tier, id: string) => BY_ID.get(`${tier}.${id}`);
/** The name of a headline number an option moves (`x.gdp`), for labels. */
export const macroKey = (id: string) => `x.${id}`;
export function macroOfKey(tier: Tier, key: string): MacroDef | undefined {
  return key.startsWith('x.') ? macroDef(tier, key.slice(2)) : undefined;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const tierOf = (p: PlaceDef): Tier => p.level ?? 'local';

export interface MoneyShares { balance: number; debt: number; reserve: number }

function ctx(place: PlaceDef, city: City, drv: Drivers, money: MoneyShares, growth: number): MacroCtx {
  return { place, city, drv, x: city.macro ?? {}, m: (id) => drv.m[macroKey(id)] ?? 0, growth, ...money };
}

/** The numbers a place starts with: each at its target, stocks at their starting level. */
export function initMacro(place: PlaceDef, city: City, drv: Drivers, money: MoneyShares, growth: number) {
  const defs = macrosFor(tierOf(place));
  if (!defs.length) return;
  city.macro = {};
  city.cycle = 0;
  city.mref = -money.balance;
  const c = ctx(place, city, drv, money, growth);
  // Twice, because some depend on others.
  for (let pass = 0; pass < 2; pass++) for (const d of defs) city.macro[d.id] = clamp(d.start ? d.start(place) : d.target!(c), d.min, d.max);
  city.macro0 = { ...city.macro };
}

/** One day of the business cycle and of every headline number. `noise` returns 0..1. */
export function tickMacro(place: PlaceDef, city: City, drv: Drivers, money: MoneyShares, growth: number, noise: () => number) {
  const defs = macrosFor(tierOf(place));
  if (!defs.length) return;
  if (!city.macro) initMacro(place, city, drv, money, growth);
  // Booms and slumps: the cycle wanders and always drifts back.
  city.cycle = clamp((city.cycle ?? 0) * (1 - 1 / 380) + (noise() - 0.5) * 0.03, -1.4, 1);
  const c = ctx(place, city, drv, money, growth);
  const x = city.macro!;
  for (const d of defs) {
    const cur = x[d.id] ?? (d.start ? d.start(place) : d.target!(c));
    x[d.id] = clamp(d.flow ? cur + d.flow(c) / 365 : cur + (d.target!(c) - cur) * (d.speed ?? 0.005), d.min, d.max);
  }
}

/** What the headline numbers have done to a group's mood since you took office, in approval points. */
export function macroMood(place: PlaceDef, city: City, g: GroupId): number {
  if (!city.macro || !city.macro0) return 0;
  let x = 0;
  for (const d of macrosFor(tierOf(place))) {
    const w = d.mood?.[g];
    if (w) x += w * ((city.macro[d.id] ?? 0) - (city.macro0[d.id] ?? 0));
  }
  return clamp(x, -14, 10);
}

/** How a state's numbers compare with the other 49: rank (1 is best) on each. */
export function macroRanks(place: PlaceDef, city: City, rivals: { id: string }[]): Record<string, { rank: number; of: number }> {
  const out: Record<string, { rank: number; of: number }> = {};
  if (!city.macro) return out;
  for (const d of macrosFor(tierOf(place))) {
    if (!d.others) continue;
    const mine = city.macro[d.id]!;
    const beaten = rivals.filter((r) => {
      const theirs = d.others![0] + d.others![1] * quirk(r.id, 'macro', d.id);
      return d.better === 'up' ? theirs < mine : theirs > mine;
    }).length;
    out[d.id] = { rank: rivals.length - beaten + 1, of: rivals.length + 1 };
  }
  return out;
}

/** What borrowing costs here, next to the usual rate: a state with poor credit pays more. */
export const creditFactor = (place: PlaceDef, city: City): number => (place.level === 'state' && city.macro?.credit !== undefined ? clamp(1 + (72 - city.macro.credit) / 60, 0.75, 1.8) : 1);
