// Who supports a change (DESIGN §5.1): the people, group by group, and the council, member by member.
import type { GameState, Member } from '../engine/types';
import { GROUP_IDS, GROUPS } from './groups';
import { leverDef, leversOf } from './levers';
import { districtShares, groupIdeal, lockOf, outlook, shares, type Outlook } from './model';
import { placeDef } from './places';
import type { City, GroupId, IndicatorId, Option, PlaceDef } from './types';

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

function appealOf(o: Option, g: GroupId): number {
  const a = o.appeal;
  if (!a) return 0;
  return (a[g] ?? 0) + (a.owners ?? 0) * GROUPS[g].owner + (a.renters ?? 0) * (1 - GROUPS[g].owner);
}

/** How much closer the new option is to a position on the two axes (positive = closer). */
function stanceGain(a: Option, b: Option, econ: number, soc: number): number {
  let x = 0;
  if (a.econ !== undefined && b.econ !== undefined) x += Math.abs(a.econ - econ) - Math.abs(b.econ - econ);
  if (a.soc !== undefined && b.soc !== undefined) x += Math.abs(a.soc - soc) - Math.abs(b.soc - soc);
  return x;
}

export interface Support {
  /** Each group's view in points: positive likes it. */
  views: Record<GroupId, number>;
  /** Share of each group in favor, 0..1. */
  byGroup: Record<GroupId, number>;
  /** Share of the whole place in favor. */
  people: number;
  out: Outlook;
}

/** What the people think of moving a dial. They judge views, taxes and the first-order effect. */
export function support(place: PlaceDef, city: City, leverId: string, to: number, electorate?: Record<GroupId, number>): Support {
  const l = leverDef(leverId);
  const from = city.settings[leverId] ?? l.def;
  const a = l.options[from]!;
  const b = l.options[to]!;
  const out = outlook(place, city, leverId, to);
  const dTaxP = (b.set?.taxProperty ?? 0) - (a.set?.taxProperty ?? 0);
  const dTaxS = (b.set?.taxSales ?? 0) - (a.set?.taxSales ?? 0);
  const dTaxB = (b.set?.taxBusiness ?? 0) - (a.set?.taxBusiness ?? 0);
  const dTaxI = (b.set?.taxIncome ?? 0) - (a.set?.taxIncome ?? 0);
  const views = {} as Record<GroupId, number>;
  const byGroup = {} as Record<GroupId, number>;
  const sh = electorate ?? shares(place, city);
  let people = 0;
  for (const g of GROUP_IDS) {
    const G = GROUPS[g];
    const ideal = groupIdeal(place, g);
    let v = 4 * stanceGain(a, b, ideal.econ, ideal.soc);
    for (const [i, w] of Object.entries(G.care)) v += w * out.dT[i as IndicatorId];
    v -= G.owner * (dTaxP / 0.2) * 2.5 * (g === 'seniors' ? 1.5 : 1);
    v -= G.sales * (dTaxS / 0.5) * 1.2;
    if (g === 'business') v -= (dTaxB / 0.25) * 4;
    v -= G.income * dTaxI * 1.6;
    v += appealOf(b, g) - appealOf(a, g);
    v -= 0.3 * (1 - G.owner) * out.dRent;
    v -= 0.3 * G.fatigue * (Math.abs(to - from) - 1);
    views[g] = v;
    byGroup[g] = sigmoid(v / 2.5);
    people += sh[g] * byGroup[g];
  }
  return { views, byGroup, people, out };
}

export interface Change {
  leverId: string;
  to: number;
  sponsor: string;
  lobby?: Record<string, number>;
  noise?: Record<string, number>;
}

/** Chance that a council member votes yes. */
export function memberChance(state: GameState, m: Member, c: Change, sup?: Support): number {
  const place = placeDef(state.placeId);
  const l = leverDef(c.leverId);
  const s = sup ?? support(place, state.city, c.leverId, c.to);
  const ds = districtShares(place, state.city, m.districtId);
  let district = 0;
  for (const g of GROUP_IDS) district += ds[g] * s.views[g];
  const from = state.city.settings[c.leverId] ?? l.def;
  const own = 4 * stanceGain(l.options[from]!, l.options[c.to]!, m.econ, m.soc);
  let score = (0.55 * district + 0.45 * own) / 2.5;
  if (c.sponsor === 'player') {
    score += m.rel / 50 + (state.seat === 'mayor' ? 0.2 : 0) - (state.politics.censured ? 0.6 : 0);
    if ((state.deals[m.id]?.theyOwe ?? 0) > 0) score += 4;
  } else if (c.sponsor === m.id) score += 3;
  else if (c.sponsor === 'mayor') score += m.party === place.mayor.party ? 0.4 : -0.2;
  else score += 0.1;
  score += (c.lobby?.[m.id] ?? 0) + (c.noise?.[m.id] ?? 0);
  return sigmoid(1.3 * score);
}

export function councilForecast(state: GameState, c: Change, sup?: Support) {
  const place = placeDef(state.placeId);
  const s = sup ?? support(place, state.city, c.leverId, c.to);
  const rows = state.members.map((m) => ({ member: m, p: memberChance(state, m, c, s) }));
  return { rows, expectedYes: rows.reduce((a, r) => a + r.p * r.member.seats, 0), ...chamber(state) };
}

/** The size of the body that votes: seats, a majority, two-thirds. Your own seat counts when you sit in it. */
export function chamber(state: GameState) {
  const total = state.members.reduce((a, m) => a + m.seats, 0) + (state.seat === 'council' ? 1 : 0);
  return { total, majority: Math.floor(total / 2) + 1, twoThirds: Math.ceil((total * 2) / 3) };
}

/** Every one-step move that state law allows and that isn't already on the agenda. */
export function possibleMoves(state: GameState): { leverId: string; to: number }[] {
  const place = placeDef(state.placeId);
  const busy = new Set(state.proposals.filter((p) => p.status === 'pending' || p.status === 'desk').map((p) => p.leverId));
  const out: { leverId: string; to: number }[] = [];
  for (const l of leversOf(place)) {
    if (busy.has(l.id)) continue;
    const cur = state.city.settings[l.id] ?? l.def;
    for (const to of [cur - 1, cur + 1]) {
      if (to < 0 || to >= l.options.length || lockOf(place, l.id, to)) continue;
      out.push({ leverId: l.id, to });
    }
  }
  return out;
}

/** "Property tax: High → Moderate". */
export function changeLabel(leverId: string, from: number, to: number): string {
  const l = leverDef(leverId);
  return `${l.name}: ${l.options[from]!.label} → ${l.options[to]!.label}`;
}

/** A short verb phrase for requests: "lower the property tax", "more police funding". */
export function askLabel(leverId: string, from: number, to: number): string {
  const l = leverDef(leverId);
  const name = l.name.charAt(0).toLowerCase() + l.name.slice(1);
  if (l.fund) return `${to > from ? 'more' : 'less'} ${name.replace(' funding', '')} funding`;
  if (!l.fund && Object.keys(l.options[0]!.set ?? {}).some((k) => k.startsWith('tax'))) return `a ${to > from ? 'higher' : 'lower'} ${name}`;
  return `${name}: “${l.options[to]!.label}”`;
}
