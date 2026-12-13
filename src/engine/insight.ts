// Reading the place: how each area has moved month by month, who is content with it, and where it ranks.
import { areaScore, AREA_IND, metricsOf } from '../world/areas';
import { GROUPS, GROUP_IDS } from '../world/groups';
import { areasOf, leverDef, measuresOf } from '../world/levers';
import { districtInd, driversOf, finances, shares, viewOf } from '../world/model';
import { rankPull, standing } from '../world/rivals';
import type { AreaId, GroupId, PlaceDef } from '../world/types';
import { message, placeOf } from './core';
import { lobbiesOf, lobbyContent, lobbyName, lobbyState } from './lobby';
import type { GameState } from './types';

export interface TrailPoint {
  day: number;
  area: Record<string, number>;
  met: Record<string, number>;
  /** Rank among the neighbors by area, 1 is best. */
  rank: Record<string, number>;
  /** A state's or the nation's headline numbers. */
  macro?: Record<string, number>;
  approval: number;
  price: number;
  pop: number;
  balance: number;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function trailPoint(state: GameState): TrailPoint {
  const place = placeOf(state);
  const city = state.city;
  const drv = driversOf(city);
  const v = viewOf(city, drv);
  const st = standing(place, city, state.day);
  const area: Record<string, number> = {};
  const rank: Record<string, number> = {};
  for (const a of areasOf(place)) {
    area[a.id] = round1(areaScore(a.id, v));
    if (st?.area[a.id]) rank[a.id] = st.area[a.id]!.rank;
  }
  const met: Record<string, number> = {};
  for (const [k, x] of Object.entries(city.met ?? {})) met[k] = round1(x);
  const macro = city.macro ? Object.fromEntries(Object.entries(city.macro).map(([k, x]) => [k, Math.round(x * 100) / 100])) : undefined;
  return { day: state.day, area, met, rank, macro, approval: round1(state.stats.approval), price: round1(city.price), pop: Math.round(city.pop), balance: Math.round(finances(place, city, drv).balance) };
}

/** Once a month: remember where everything stood, let people move toward (or away from) a place that climbed, and report the league table. */
export function monthlyInsight(state: GameState) {
  const place = placeOf(state);
  state.trail ??= [];
  const prev = state.trail[state.trail.length - 1];
  const now = trailPoint(state);
  state.trail.push(now);
  if (state.trail.length > 72) state.trail.shift();
  state.city.pull = rankPull(place, state.city, state.day);
  if (!prev) return;
  // Tell the player when the place enters or leaves the top or bottom three of something.
  const st = standing(place, state.city, state.day);
  if (!st) return;
  for (const a of areasOf(place)) {
    const was = prev.rank[a.id];
    const is = now.rank[a.id];
    const of = st.area[a.id]?.of ?? 0;
    if (!was || !is || was === is || of < 6) continue;
    const top = is <= 3 && was > 3;
    const bottom = is > of - 3 && was <= of - 3;
    if (!top && !bottom) continue;
    message(state, {
      title: top ? `${place.name} is now #${is} for ${a.name.toLowerCase()}` : `${place.name} has fallen to #${is} of ${of} for ${a.name.toLowerCase()}`,
      line: top
        ? `Up from #${was}. ${a.id === 'education' || a.id === 'safety' ? 'Families notice a ranking like this: expect more people wanting to move in.' : 'People notice a ranking like this.'}`
        : `Down from #${was}. It is the kind of list a local paper prints.`,
      kind: 'result',
      impact: [{ label: `${a.name}: rank ${place.level === 'state' ? 'among the states' : 'in the state'}`, before: `#${was}`, after: `#${is} of ${of}`, tone: top ? 'up' : 'down' }],
    });
  }
}

/** A series of one area's headline score, oldest first, ending today. */
export function areaSeries(state: GameState, area: AreaId, key?: string): { day: number; v: number }[] {
  const pts = (state.trail ?? []).map((p) => ({ day: p.day, v: key ? p.met[key] : p.area[area] })).filter((p): p is { day: number; v: number } => p.v !== undefined);
  const now = trailPoint(state);
  const last = key ? now.met[key] : now.area[area];
  if (last !== undefined && (!pts.length || pts[pts.length - 1]!.day !== state.day)) pts.push({ day: state.day, v: last });
  return pts;
}

/** How far an area's score has moved over the last `months`. */
export function areaTrend(state: GameState, area: AreaId, months = 3): number {
  const s = areaSeries(state, area);
  if (s.length < 2) return 0;
  return s[s.length - 1]!.v - s[Math.max(0, s.length - 1 - months)]!.v;
}

const TAX_CARE: Record<GroupId, number> = { workers: 0.12, middle: 0.18, affluent: 0.25, seniors: 0.22, young: 0.08, business: 0.3 };

/** How much a group cares about an area, 0..~0.45. */
export function areaCare(area: AreaId, g: GroupId): number {
  if (area === 'taxes') return TAX_CARE[g];
  if (area === 'housing') return 0.32 * (1 - GROUPS[g].owner) + 0.06;
  return AREA_IND[area].reduce((a, i) => a + (GROUPS[g].care[i] ?? 0), 0);
}

/** How content each group is with one area, 0..100. Those who care most are hardest to please. */
export function areaMood(state: GameState, area: AreaId): Record<GroupId, number> {
  const place = placeOf(state);
  const city = state.city;
  const score = areaScore(area, viewOf(city, driversOf(city)));
  const out = {} as Record<GroupId, number>;
  for (const g of GROUP_IDS) {
    let appeal = 0;
    for (const l of measuresOf(place)) {
      if (l.area !== area || !(l.id in city.settings)) continue;
      const now = l.options[city.settings[l.id]!]?.appeal;
      const def = l.options[l.def]?.appeal;
      const of = (a?: Record<string, number>) => (a ? (a[g] ?? 0) + (a.owners ?? 0) * GROUPS[g].owner + (a.renters ?? 0) * (1 - GROUPS[g].owner) : 0);
      appeal += of(now) - of(def);
    }
    out[g] = Math.max(3, Math.min(97, score + 45 * (0.14 - areaCare(area, g)) + 5 * appeal));
  }
  return out;
}

/** The interest groups with something at stake in an area, and how content each is. */
export function areaLobbies(state: GameState, area: AreaId): { id: string; name: string; content: number; rel: number }[] {
  const place = placeOf(state);
  const ids = new Set<string>();
  for (const l of measuresOf(place)) if (l.area === area) for (const o of l.options) for (const k of Object.keys(o.stake ?? {})) ids.add(k);
  return lobbiesOf(place).filter((L) => ids.has(L.id)).map((L) => ({ id: L.id, name: lobbyName(place, L.id), content: lobbyContent(state, L.id), rel: lobbyState(state, L.id).rel }));
}

/** One area district by district: its score there, next to the place's average. */
export function areaDistricts(place: PlaceDef, state: GameState, area: AreaId): { id: string; name: string; score: number }[] | undefined {
  const inds = AREA_IND[area];
  if (!inds.length || place.level === 'nation') return undefined;
  return place.districts.map((d) => ({ id: d.id, name: d.name, score: inds.reduce((a, i) => a + districtInd(place, state.city, d.id, i), 0) / inds.length }));
}

/** The areas your voters care about most, heaviest first. */
export function prioritiesOf(state: GameState, sh = shares(placeOf(state), state.city)): { area: AreaId; weight: number }[] {
  return areasOf(placeOf(state))
    .map((a) => ({ area: a.id, weight: GROUP_IDS.reduce((s, g) => s + sh[g] * areaCare(a.id, g), 0) }))
    .sort((x, y) => y.weight - x.weight);
}

export { metricsOf, leverDef };
