// The other towns and cities of your state (or, for a governor, the other states): who you
// are measured against. They are not simulated in full; each has steady scores that drift a little.
import { areaScore, metricsFor, quirk, type View } from './areas';
import { INDICATOR_IDS } from './groups';
import { areasOf } from './levers';
import { drivers, driversOf, startSettings, viewOf } from './model';
import { NATION, STATE_KIND, type StateKind } from './nation';
import { PLACES, statePlace } from './places';
import { STATE_PLACES } from './statehouses';
import type { AreaId, City, IndicatorId, PlaceDef } from './types';

const TOWNS: Record<string, string[]> = {
  NY: ['Harlow Falls', 'Kingsbridge', 'Tarrow', 'Linden Park', 'Westmere', 'Ostrander', 'Saltford', 'Quarry Hill', 'Bellhaven', 'North Creek'],
  OH: ['Dunmore', 'Raysville', 'Marlow Junction', 'Stark Mills', 'Lakeview Heights', 'Fenwick', 'Canal Ridge', 'Buckthorn', 'New Calder', 'Ashtabury'],
  GA: ['Pinecrest', 'Magnolia Springs', 'Calhoun Mills', 'Redclay', 'Sweetwater Bend', 'Marsh Harbor', 'Peachlow', 'Tallow Creek', 'Hartwell Junction', 'Longleaf'],
  WA: ['Cedar Sound', 'Harborview', 'Skookum Bay', 'Larch Valley', 'Rainier Flats', 'Alder Point', 'Tidewater', 'Basalt Ridge', 'Salmon Run', 'Orchard Mesa'],
  VT: ['Maple Corners', 'Stonebridge', 'Winter Hollow', 'Kettle Pond', 'Fairlee Notch', 'Birch Landing', 'Coldwater', 'Sterling Green', 'Mill River', 'Hazen Ridge'],
};

export interface Rival {
  id: string;
  name: string;
  /** A playable place run by someone else, when it is one. */
  place?: PlaceDef;
}

const clamp = (x: number, lo = 2, hi = 98) => Math.max(lo, Math.min(hi, x));

const usualCache = new Map<IndicatorId, number>();
/** What is ordinary for a state: the middle of the ones you can govern. */
function usual(i: IndicatorId): number {
  let x = usualCache.get(i);
  if (x === undefined) usualCache.set(i, (x = STATE_PLACES.reduce((a, p) => a + p.ind[i], 0) / STATE_PLACES.length));
  return x;
}

/** How each kind of state differs from the middle of the country. */
const KIND: Record<StateKind, Partial<Record<IndicatorId | 'price', number>>> = {
  u: { economy: 7, transit: 14, schools: 2, safety: -3, parks: -1, environment: 2, roads: -3, health: 3, price: 40 },
  s: {},
  r: { economy: -6, transit: -12, health: -5, safetyNet: -3, parks: 5, environment: 3, roads: 1, safety: 1, price: -28 },
  o: { economy: -1, health: 1, parks: 3, safetyNet: -1, price: 10 },
  y: { economy: 5, roads: -2, transit: -5, schools: -1, price: 12 },
};

export function rivalsOf(place: PlaceDef): Rival[] {
  if (place.level === 'nation') return [];
  if (place.level === 'state') {
    return NATION.districts.filter((d) => d.name !== place.name && d.id !== `us-${place.state.toLowerCase()}`)
      .map((d) => ({ id: d.id, name: d.name, place: d.town ? STATE_PLACES.find((p) => p.id === d.town) : undefined }));
  }
  const others = PLACES.filter((p) => p.state === place.state && p.id !== place.id).map((p) => ({ id: p.id, name: p.name, place: p }));
  return [...others, ...(TOWNS[place.state] ?? []).map((name) => ({ id: name, name }))];
}

const baseCache = new Map<string, { ind: Record<IndicatorId, number>; price: number }>();
/** What is normal in a state: between the state's own numbers and its playable places. */
function stateNormal(stateId: string) {
  let b = baseCache.get(stateId);
  if (!b) {
    const sp = statePlace(stateId);
    const towns = PLACES.filter((p) => p.state === stateId);
    const ind = {} as Record<IndicatorId, number>;
    for (const i of INDICATOR_IDS) ind[i] = 0.5 * sp.ind[i] + (0.5 * towns.reduce((a, p) => a + p.ind[i], 0)) / Math.max(1, towns.length);
    b = { ind, price: towns.reduce((a, p) => a + p.price, 0) / Math.max(1, towns.length) };
    baseCache.set(stateId, b);
  }
  return b;
}

const staticViews = new Map<string, View>();
/** A rival's scores on a given day. */
export function rivalView(place: PlaceDef, r: Rival, day: number): View {
  const drift = (key: string, size: number) => size * Math.sin(day / 420 + quirk(r.id, key, 'phase') * Math.PI);
  let v = staticViews.get(`${place.id}|${r.id}`);
  if (!v) {
    if (r.place) {
      const drv = drivers(startSettings(r.place));
      v = { ind: { ...r.place.ind }, price: r.place.price, rent: r.place.price * (1 - 0.1 * drv.rentCap), homeless: r.place.homeless, taxProperty: drv.taxProperty, taxSales: drv.taxSales, taxBusiness: drv.taxBusiness, taxIncome: drv.taxIncome };
    } else if (place.level === 'state') {
      // Another state: what kind of state it is and how it votes say most of what it is like.
      const d = NATION.districts.find((x) => x.id === r.id);
      const tilt = d?.tilt ?? 0;
      const kind = KIND[STATE_KIND[r.id] ?? 's'];
      const lean: Partial<Record<IndicatorId, number>> = { safetyNet: -9, health: -5, schools: -3, environment: -5 };
      const ind = {} as Record<IndicatorId, number>;
      for (const i of INDICATOR_IDS) ind[i] = clamp(usual(i) + (kind[i] ?? 0) + (lean[i] ?? 0) * tilt + 6 * quirk(r.id, i));
      const price = 100 + (kind.price ?? 0) + 14 * quirk(r.id, 'price');
      v = {
        ind, price, rent: price, homeless: Math.max(1, 6 + (kind.price ?? 0) / 8 + 3 * quirk(r.id, 'homeless')), taxProperty: 0,
        taxSales: clamp(5 + 1.2 * tilt + 1.2 * quirk(r.id, 'sales'), 0, 9), taxBusiness: 1 - 0.2 * tilt + 0.12 * quirk(r.id, 'biz'),
        taxIncome: Math.max(0, 4.8 - 3.5 * tilt + 1.8 * quirk(r.id, 'income')),
      };
    } else {
      const normal = stateNormal(place.state);
      const ind = {} as Record<IndicatorId, number>;
      for (const i of INDICATOR_IDS) ind[i] = clamp(normal.ind[i] + 10 * quirk(r.id, i));
      const price = Math.max(55, normal.price + 28 * quirk(r.id, 'price'));
      v = { ind, price, rent: price, homeless: Math.max(0, 5 + 4 * quirk(r.id, 'homeless')), taxProperty: 1.4 + 0.4 * quirk(r.id, 'prop'), taxSales: Math.max(0, 1 + 0.6 * quirk(r.id, 'sales')), taxBusiness: 1 + 0.2 * quirk(r.id, 'biz'), taxIncome: 0 };
    }
    staticViews.set(`${place.id}|${r.id}`, v);
  }
  const ind = {} as Record<IndicatorId, number>;
  for (const i of INDICATOR_IDS) ind[i] = clamp(v.ind[i] + drift(i, 2.5));
  return { ...v, ind };
}

export interface Place {
  /** Your score, 0..100. */
  score: number;
  /** 1 is best. */
  rank: number;
  of: number;
  /** Share of the others you beat, 0..1. */
  pct: number;
  avg: number;
  best: { name: string; score: number };
}

function placeAmong(mine: number, others: { name: string; score: number }[], myName: string): Place {
  const beaten = others.filter((o) => o.score < mine).length;
  const all = [...others, { name: myName, score: mine }].sort((a, b) => b.score - a.score);
  return {
    score: mine, rank: others.length - beaten + 1, of: others.length + 1, pct: others.length ? beaten / others.length : 0.5,
    avg: all.reduce((a, o) => a + o.score, 0) / all.length, best: all[0]!,
  };
}

export interface Standing {
  area: Partial<Record<AreaId, Place>>;
  metric: Record<string, Place>;
  /** Everyone's headline score in each area, best first, for a league table. */
  table: Partial<Record<AreaId, { name: string; score: number; you?: boolean }[]>>;
}

/** Where a place stands among its neighbors today. */
export function standing(place: PlaceDef, city: City, day: number): Standing | undefined {
  const rivals = rivalsOf(place);
  if (!rivals.length) return undefined;
  const mine = viewOf(city, driversOf(city));
  const views = rivals.map((r) => ({ r, v: rivalView(place, r, day) }));
  const out: Standing = { area: {}, metric: {}, table: {} };
  for (const a of areasOf(place)) {
    const others = views.map(({ r, v }) => ({ name: r.name, score: areaScore(a.id, v) }));
    const me = areaScore(a.id, mine);
    out.area[a.id] = placeAmong(me, others, place.name);
    out.table[a.id] = [...others, { name: place.name, score: me, you: true }].sort((x, y) => y.score - x.score);
  }
  for (const k of metricsFor(place.level ?? 'local')) {
    const others = views.map(({ r, v }) => ({ name: r.name, score: clamp(k.base(v) + 6 * quirk(r.id, k.id), 1, 99) }));
    out.metric[k.id] = placeAmong(city.met?.[k.id] ?? k.base(mine), others, place.name);
  }
  return out;
}

/** How much each area's rank matters to people choosing where to live. */
const DRAW: Partial<Record<AreaId, number>> = { education: 1, safety: 0.8, economy: 0.4, parks: 0.4, transit: 0.3, taxes: 0.3, housing: 0.3 };

/** Percentile by area, for remembering where a place started. */
export function percentiles(place: PlaceDef, city: City, day: number): Record<string, number> {
  const s = standing(place, city, day);
  const out: Record<string, number> = {};
  if (s) for (const [a, p] of Object.entries(s.area)) out[a] = p.pct;
  return out;
}

/** Extra housing demand a year from having climbed (or slid) among the neighbors since the start. */
export function rankPull(place: PlaceDef, city: City, day: number): number {
  const now = percentiles(place, city, day);
  let x = 0;
  for (const [a, w] of Object.entries(DRAW)) if (now[a] !== undefined && city.rank0?.[a] !== undefined) x += w * (now[a]! - city.rank0[a]!);
  return 0.006 * x;
}

