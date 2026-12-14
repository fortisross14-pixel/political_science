// Who supports a change (DESIGN §5.1): the people, group by group, and the council, member by member.
import type { GameState, Member } from '../engine/types';
import { GROUP_IDS, GROUPS } from './groups';
import { billBonus } from '../engine/skills';
import { leverDef, leversOf, parseZone, unavailable } from './levers';
import { changeId, defaultDesign, designNow, designTweaks, encodeDesign, isChange, OFF, parseChange } from './designs';
import { clamp, debtRatio, districtShares, driversOf, finances, groupIdeal, lockOf, outlook, shares, type Outlook } from './model';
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

/** How the budget weighs on a change. Views are in points; about 2.5 points move a group from 50% to 73%. */
export const MONEY = {
  /** No single change is loved or hated without limit: views level off here. */
  saturate: 4.5,
  /** The most an unpaid-for change can cost, and the most closing a gap can earn, in points. */
  dig: 2.8,
  fill: 3.2,
  /** A hole of this share of yearly revenue already costs about two thirds of the maximum. */
  knee: 0.08,
  /** The country is used to borrowing: only a deficit beyond this share of revenue counts as a gap. */
  nationUsual: 0.25,
  /** A fat reserve excuses part of a hole. */
  cushion: 0.25,
};

/** Who minds red ink most: retirees and homeowners first, the young last. */
const MONEY_CARE: Record<GroupId, number> = { seniors: 1.4, middle: 1.25, affluent: 1.1, business: 1, workers: 0.75, young: 0.55 };

/** How visibly broke the place is, 0 (fine) to 2 (everyone knows). */
export function fiscalStress(place: PlaceDef, city: City): number {
  const f = finances(place, city, driversOf(city));
  if (place.level === 'nation') return clamp((debtRatio(city) - 4) / 4, 0, 2);
  return clamp(Math.max(0, -f.balance / f.revenue) / 0.06 + Math.max(0, 0.05 - city.reserve / f.revenue) / 0.05, 0, 2);
}

/**
 * What the budget office's number does to opinion, in points before each group's own weight.
 * Digging the yearly gap deeper costs support; closing a gap earns some, more the more visibly broke the place is.
 * Spending a surplus is free.
 */
export function moneyPoints(place: PlaceDef, city: City, dBalance: number): number {
  const f = finances(place, city, driversOf(city));
  const usual = place.level === 'nation' ? MONEY.nationUsual : 0;
  const bal0 = f.balance / f.revenue + usual;
  const bal1 = bal0 + dBalance / f.revenue;
  const stress = fiscalStress(place, city);
  let dug = Math.max(0, -bal1) - Math.max(0, -bal0);
  if (dug > 0) {
    if (place.level !== 'nation') dug = Math.max(0.25 * dug, dug - MONEY.cushion * Math.max(0, city.reserve / f.revenue - 0.05));
    return -MONEY.dig * (1 - Math.exp(-dug / MONEY.knee)) * (0.85 + 0.25 * stress);
  }
  if (dug < 0) return MONEY.fill * (1 - Math.exp(dug / MONEY.knee)) * Math.min(1.5, 0.25 + stress);
  return 0;
}

export interface Support {
  /** Each group's view in points: positive likes it. */
  views: Record<GroupId, number>;
  /** The part of the views that comes from the budget, before each group's weight: negative when the change is not paid for. */
  money: number;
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
  const money = moneyPoints(place, city, out.dBalance);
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
    v = MONEY.saturate * Math.tanh(v / MONEY.saturate) + MONEY_CARE[g] * money;
    views[g] = v;
    byGroup[g] = sigmoid(v / 2.5);
    people += sh[g] * byGroup[g];
  }
  return { views, money, byGroup, people, out };
}

export interface Change {
  leverId: string;
  to: number;
  sponsor: string;
  lobby?: Record<string, number>;
  noise?: Record<string, number>;
  /** A bill of several pieces: judged as a whole. */
  clauses?: { leverId: string; to: number }[];
  /** Released to the press: members feel their district's view more. */
  public?: boolean;
  /** The latest cost estimate against the first (bills that were revised while studied). */
  costX?: number;
}

/** Extra drag on a bill per piece past the third: lawmakers distrust omnibus bills. */
export const OMNIBUS = 0.15;
/** How much more a member weighs the district when a bill is public. */
export const PUBLIC_WEIGHT = 1.5;

/** How a member's district and their own convictions score one change (before who is asking). */
function changeScore(state: GameState, place: PlaceDef, m: Member, leverId: string, to: number, sup: Support | undefined, pub: boolean): number {
  const l = leverDef(leverId);
  const s = sup ?? support(place, state.city, leverId, to);
  const ds = districtShares(place, state.city, m.districtId);
  let district = 0;
  for (const g of GROUP_IDS) district += ds[g] * s.views[g];
  const from = state.city.settings[leverId] ?? l.def;
  const own = 4 * stanceGain(l.options[from]!, l.options[to]!, m.econ, m.soc);
  // A design aimed at some districts: their members feel what lands on their doorstep.
  if (l.localBy) district += 1.2 * (l.localBy[m.districtId] ?? 0);
  let score = (0.55 * district * (pub ? PUBLIC_WEIGHT : 1) + 0.45 * own) / 2.5;
  // Lawmakers read the budget office too; the ones who lean toward saving read it twice.
  score += (s.money * (0.3 + 0.6 * Math.max(0, m.econ))) / 2.5;
  return score;
}

/** Chance that a council member votes yes. */
export function memberChance(state: GameState, m: Member, c: Change, sup?: Support): number {
  const place = placeDef(state.placeId);
  const pieces = c.clauses?.length ? c.clauses : [{ leverId: c.leverId, to: c.to }];
  let score = 0;
  for (const k of pieces) score += changeScore(state, place, m, k.leverId, k.to, pieces.length === 1 ? sup : undefined, !!c.public);
  score -= OMNIBUS * Math.max(0, pieces.length - 3);
  // A bill whose estimate went up loses members; one that came in cheaper wins a few.
  if (c.costX && c.costX !== 1) score -= c.costX > 1 ? 2.5 * (c.costX - 1) : 1.2 * (c.costX - 1);
  const area = leverDef(pieces[0]!.leverId).area;
  if (c.sponsor === 'player') {
    score += m.rel / 50 + (state.seat === 'mayor' ? 0.2 : 0) - (state.politics.censured ? 0.6 : 0) + billBonus(state, area);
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
/**
 * Every single step someone could propose right now. With `zone`, district-level measures are
 * limited to that district (a member looks after their own); with null, to none (citywide only).
 */
export function possibleMoves(state: GameState, zone?: string | null): { leverId: string; to: number }[] {
  const place = placeDef(state.placeId);
  const baseOf = (id: string) => (isChange(id) ? parseChange(id).base : id);
  const busy = new Set(state.proposals.filter((p) => p.status === 'pending' || p.status === 'desk').map((p) => baseOf(p.leverId)));
  const out: { leverId: string; to: number }[] = [];
  for (const w of state.city.works ?? []) busy.add(baseOf(w.leverId));
  for (const l of leversOf(place)) {
    if (busy.has(l.id) || unavailable(place, l)) continue;
    // A design in force: someone may want a little more of it, a little less, or narrower.
    if (l.design) {
      const now = designNow(l, state.city.settings, state.city.designs);
      const next = now === OFF ? [encodeDesign(l, defaultDesign(l))] : [OFF, ...designTweaks(l, now, place)];
      for (const t of next) out.push({ leverId: changeId(l.id, place.id, now, t), to: 1 });
      continue;
    }
    if (zone !== undefined && l.base && parseZone(l.id)?.districtId !== zone) continue;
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
  // A plan's name already says what it changes.
  if (l.plan) return l.name;
  return `${l.name}: ${l.options[from]!.label} → ${l.options[to]!.label}`;
}

/** A short verb phrase for requests: "lower the property tax", "more police funding". */
export function askLabel(leverId: string, from: number, to: number): string {
  const l = leverDef(leverId);
  const name = l.name.charAt(0).toLowerCase() + l.name.slice(1);
  if (l.fund) return `${to > from ? 'more' : 'less'} ${name.replace(' funding', '')} funding`;
  if (!l.fund && Object.keys(l.options[0]!.set ?? {}).some((k) => k.startsWith('tax'))) return `a ${to > from ? 'higher' : 'lower'} ${name}`;
  const base = l.base ? leverDef(l.base) : l;
  const bname = base.name.charAt(0).toLowerCase() + base.name.slice(1);
  const where = l.districtId ? ` in ${placeDef(parseZone(l.id)!.placeId).districts.find((d) => d.id === l.districtId)?.name ?? 'one district'}` : '';
  if (l.plan) return name;
  if (l.change) return l.change.to === OFF ? `an end to ${name}` : l.change.from === OFF ? `${name} (${l.options[1]!.label.toLowerCase()})` : `${name} changed to ${l.options[1]!.label.toLowerCase()}`;
  if (base.kind === 'initiative') return to > from ? `${to - from > 0 && from > 0 ? 'more ' : ''}${bname}${where}` : to === 0 ? `an end to ${bname}${where}` : `less ${bname}${where}`;
  if (base.kind === 'facility') return `${to > from ? 'more' : 'fewer'} ${bname}${where}`;
  if (base.kind === 'project') return to > from ? `the ${bname} project` : `the ${bname} closed`;
  if (base.kind === 'program') return to > from ? `${bname}${where}` : `an end to ${bname}${where}`;
  if (base.options[0]?.label === 'Hold the line') return `${bname}: ${l.options[to]!.label.charAt(0).toLowerCase()}${l.options[to]!.label.slice(1)}`;
  return `${name}: “${l.options[to]!.label}”`;
}
