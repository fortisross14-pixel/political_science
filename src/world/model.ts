// The linked model of a place (DESIGN §4). Everything is measured against the starting state,
// so a place sits in balance until a trend, a shock or a policy change moves it.
import { GROUP_IDS, GROUPS, INDICATOR_IDS } from './groups';
import { metricsFor, type View } from './areas';
import { creditFactor, initMacro, macroMood, tickMacro, type MoneyShares } from './macro';
import { decodeDesign, designLocal, designNow, designOption, OFF, reachOf } from './designs';
import { anyPlace, districtOffsets, levelCost, levelEffect, leverDef, leversOf, modesOf, needFactor, primaryInd, QUALITY, sitePlan, stepKey, zonesOf } from './levers';
import { stateDef } from './places';
import type { City, DesignChange, Drivers, FundId, GroupId, IndicatorId, Lever, PlaceDef, PlanSpec } from './types';

export const FUND_IDS: FundId[] = ['police', 'fire', 'health', 'social', 'housing', 'schools', 'culture', 'parks', 'roads', 'transit', 'econ'];
/** Relative yearly cost per resident of each service at "Standard". */
export const FUND_COST: Record<FundId, number> = { police: 400, fire: 240, health: 90, social: 120, housing: 60, schools: 320, culture: 45, parks: 110, roads: 300, transit: 70, econ: 45 };
export const FUND_NAMES: Record<FundId, string> = {
  police: 'Police', fire: 'Fire & EMS', health: 'Public health', social: 'Social services', housing: 'Housing programs',
  schools: 'Schools', culture: 'Libraries & culture', parks: 'Parks', roads: 'Roads & utilities', transit: 'Transit', econ: 'Business incentives',
};

const STATE_FUND_COST: Record<FundId, number> = { police: 350, fire: 40, health: 1500, social: 400, housing: 60, schools: 1400, culture: 500, parks: 80, roads: 400, transit: 150, econ: 60 };
const STATE_FUND_NAMES: Record<FundId, string> = {
  police: 'State police & prisons', fire: 'Emergency management', health: 'Hospitals & public health', social: 'Welfare & child care', housing: 'Housing programs',
  schools: 'School aid', culture: 'Public universities', parks: 'State parks & land', roads: 'Highways & bridges', transit: 'Transit aid', econ: 'Business incentives',
};
const NATION_FUND_COST: Record<FundId, number> = { police: 2700, fire: 100, health: 5200, social: 5600, housing: 200, schools: 400, culture: 500, parks: 60, roads: 400, transit: 80, econ: 150 };
const NATION_FUND_NAMES: Record<FundId, string> = {
  police: 'Defense', fire: 'Disaster relief', health: 'Medicare & Medicaid', social: 'Social Security & welfare', housing: 'Housing',
  schools: 'Education', culture: 'Science & research', parks: 'Public lands', roads: 'Infrastructure', transit: 'Rail & transit', econ: 'Industrial policy',
};
export const fundCost = (place: PlaceDef) => (place.level === 'nation' ? NATION_FUND_COST : place.level === 'state' ? STATE_FUND_COST : FUND_COST);
export const fundNames = (place: PlaceDef) => (place.level === 'nation' ? NATION_FUND_NAMES : place.level === 'state' ? STATE_FUND_NAMES : FUND_NAMES);
const locksOf = (place: PlaceDef) => (place.level ? (place.locks ?? {}) : stateDef(place.state).locks);
/** The nation borrows: debt as a multiple of a year's revenue (0 for anyone with money in the bank). */
export const debtRatio = (city: City) => (city.s0.rev > 0 ? Math.max(0, -city.reserve) / city.s0.rev : 0);

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const zeros = <K extends string>(keys: readonly K[]): Record<K, number> => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

/** State law may forbid an option. Returns the reason, or undefined. */
export function lockOf(place: PlaceDef, leverId: string, idx: number): string | undefined {
  const lock = locksOf(place)[leverId];
  if (!lock) return undefined;
  if ((lock.max !== undefined && idx > lock.max) || (lock.min !== undefined && idx < lock.min)) return lock.why;
  return undefined;
}

export function startSettings(place: PlaceDef): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of leversOf(place)) {
    let v = place.settings[l.id] ?? l.def;
    const lock = locksOf(place)[l.id];
    if (lock?.max !== undefined) v = Math.min(v, lock.max);
    if (lock?.min !== undefined) v = Math.max(v, lock.min);
    out[l.id] = v;
  }
  return out;
}

const blank = (): Drivers => ({
  taxProperty: 0, taxSales: 0, taxBusiness: 0, taxIncome: 0,
  fund: Object.fromEntries(FUND_IDS.map((f) => [f, 1])) as Record<FundId, number>,
  build: 0, rentCap: 0, inclusion: 0, demand: 0, homeless: 0,
  ind: zeros(INDICATOR_IDS), cost: 0, rev: 0, appeal: zeros(GROUP_IDS), m: {}, stake: {},
});

/** Adds (or, with sign -1, takes away) what one option of one measure feeds into the model. */
function contribute(d: Drivers, o: Lever['options'][number], q: number, sign: number, e = 1, c = 1) {
  // A measure written by someone who knows the field does more good and less harm; `e` and `c` are
  // how well it was built and what that costs to run.
  const tune = (v: number) => sign * e * (q ? (v > 0 ? v * (1 + q) : v * (1 - q)) : v);
  if (o.m) for (const k in o.m) d.m[k] = (d.m[k] ?? 0) + tune(o.m[k]!);
  if (o.stake) for (const k in o.stake) d.stake[k] = (d.stake[k] ?? 0) + sign * o.stake[k]!;
  if (o.set) for (const [k, v] of Object.entries(o.set)) d[k as keyof typeof o.set] += sign * e * v;
  if (o.ind) for (const [k, v] of Object.entries(o.ind)) d.ind[k as IndicatorId] += tune(v);
  d.cost += sign * c * (o.cost ?? 0);
  d.rev += sign * c * (o.rev ?? 0);
  if (o.appeal)
    for (const [k, v] of Object.entries(o.appeal)) {
      if (k === 'owners') for (const g of GROUP_IDS) d.appeal[g] += sign * e * v * GROUPS[g].owner;
      else if (k === 'renters') for (const g of GROUP_IDS) d.appeal[g] += sign * e * v * (1 - GROUPS[g].owner);
      else d.appeal[k as GroupId] += sign * e * v;
    }
}

type Terms = City['terms'];
/** How far a district can use something that depends on another initiative there: a third of it with nothing in place, all of it at the level it needs. */
export const reach = (have: number, need: number) => 0.35 + 0.65 * Math.min(1, have / need);
/** What a district's version of a measure is worth, given how it was built and what it leans on. */
function termsOf(l: Lever, settings: Record<string, number>, terms: Terms): [number, number] {
  const t = terms?.[l.id];
  let e = t?.e ?? 1;
  if (l.needKey) e *= reach(settings[l.needKey] ?? 0, l.needs!.level);
  return [e, t?.c ?? 1];
}

/** Everything the current settings feed into the model. */
export function drivers(settings: Record<string, number>, craft?: Record<string, number>, terms?: Terms, designs?: Record<string, string>, placeId?: string): Drivers {
  const d = blank();
  const place = placeId ? anyPlace(placeId) : undefined;
  for (const id in settings) {
    const l = leverDef(id);
    // A designed measure does what its design says; a change of design adds what it changes.
    const o = l.design && settings[id]! > 0 ? designOption(l, designNow(l, settings, designs), place).o : l.options[settings[id]!]!;
    // A district's own program adds nothing once the whole place has it.
    if (l.base && l.kind === 'program' && (settings[l.base] ?? 0) > 0) continue;
    if (l.fund && o.fund !== undefined) d.fund[l.fund] = o.fund;
    if (l.base || terms?.[id]) {
      const [e, c] = termsOf(l, settings, terms);
      contribute(d, o, craft?.[id] ?? 0, 1, e, c);
    } else contribute(d, o, craft?.[id] ?? 0, 1);
  }
  return d;
}

const memo = new WeakMap<object, Drivers>();
/**
 * The drivers of a place as it stands, with how well each measure was written. Treat the result as read-only.
 * Kept per settings object: whoever changes a setting in place must call `touch`.
 */
export function driversOf(city: City): Drivers {
  let drv = memo.get(city.settings);
  if (!drv) memo.set(city.settings, (drv = drivers(city.settings, city.craft, city.terms, city.designs, city.placeId)));
  return drv;
}
/** Say that a place's settings changed in place. */
export const touch = (city: City) => {
  memo.delete(city.settings);
  fits.delete(city.settings);
};
/** A copy of a place starts with the same drivers as the one it was copied from. */
export function carry(from: City, to: City) {
  const drv = memo.get(from.settings);
  if (drv) memo.set(to.settings, drv);
  const fit = fits.get(from.settings);
  if (fit) fits.set(to.settings, fit);
}

/** The drivers after one measure moves, worked out from the ones before. */
function driversWith(city: City, d0: Drivers, leverId: string, to: number, craft: number): Drivers {
  const l = leverDef(leverId);
  // A plan, or a setting others lean on: work it out whole.
  const copy = (): Drivers => ({ ...d0, fund: { ...d0.fund }, ind: { ...d0.ind }, appeal: { ...d0.appeal }, m: { ...d0.m }, stake: { ...d0.stake } });
  // A designed measure, or a change to one: take the design in force out and put the new one in.
  const base = l.change ? leverDef(l.change.base) : l.design ? l : undefined;
  if (base && !base.feeds && !base.base && !base.zoned && !base.fund && !(l.change && city.settings[l.change.base] === undefined)) {
    const d = copy();
    // Worked out the same way as `drivers` would with the change set: no terms of its own.
    if (l.change) {
      if (to > 0) contribute(d, l.options[to]!, craft, 1);
      return d;
    }
    const [e, c] = city.terms?.[base.id] ? termsOf(base, city.settings, city.terms) : [1, 1];
    const place = city.placeId ? anyPlace(city.placeId) : undefined;
    const now = designNow(l, city.settings, city.designs);
    const next = designNow(l, { ...city.settings, [leverId]: to }, city.designs);
    contribute(d, now === OFF ? l.options[0]! : designOption(l, now, place).o, city.craft?.[leverId] ?? 0, -1, e, c);
    contribute(d, next === OFF ? l.options[0]! : designOption(l, next, place).o, craft, 1, e, c);
    return d;
  }
  if (!(leverId in city.settings) || l.feeds || l.design) return drivers({ ...city.settings, [leverId]: to }, { ...city.craft, [leverId]: craft }, city.terms, city.designs, city.placeId);
  const [e, c] = l.base || city.terms?.[leverId] ? termsOf(l, city.settings, city.terms) : [1, 1];
  if (l.base && l.kind === 'program' && (city.settings[l.base] ?? 0) > 0) return d0;
  const d = copy();
  const cur = city.settings[leverId]!;
  contribute(d, l.options[cur]!, city.craft?.[leverId] ?? 0, -1, e, c);
  const o = l.options[to]!;
  contribute(d, o, craft, 1, e, c);
  if (l.fund && o.fund !== undefined) d.fund[l.fund] = o.fund;
  if (l.zoned && l.kind === 'program' && cur > 0 !== to > 0) {
    // The districts' own versions stop counting once the whole place has it, and count again when it ends.
    const prefix = leverId + '@';
    for (const id in city.settings) if (id.startsWith(prefix)) contribute(d, leverDef(id).options[city.settings[id]!]!, city.craft?.[id] ?? 0, to > 0 ? -1 : 1);
  }
  return d;
}

/** What a funding level does to its service. Cuts hurt more than extra money helps. */
export const fundEffect = (lv: number) => (lv >= 1 ? 40 * (lv - 1) - 22 * (lv - 1) ** 2 : 60 * (lv - 1) - 45 * (lv - 1) ** 2);

export const rentIndex = (city: City, drv: Drivers) => city.price * (1 - 0.1 * drv.rentCap);

function rawTargets(place: PlaceDef, city: City, drv: Drivers): Record<IndicatorId, number> {
  const I = city.ind;
  const f = (id: FundId) => fundEffect(drv.fund[id]);
  const rentPain = Math.max(0, rentIndex(city, drv) - 100);
  const growth = (city.pop / place.pop - 1) * 100;
  const nation = place.level === 'nation';
  const debt = nation ? debtRatio(city) - city.s0.debt : 0;
  return {
    economy: 0.5 * f('econ') + 0.1 * I.roads + 0.08 * I.schools + 0.08 * I.safety + 0.06 * I.parks + 0.05 * I.transit + 0.05 * I.standing - 36 * (drv.taxBusiness - 1) - 5 * drv.taxProperty - 1.2 * drv.taxIncome - 1.5 * debt,
    safety: f('police') + 0.25 * f('fire') + 0.12 * I.economy + 0.1 * I.safetyNet + 0.1 * I.cohesion + 0.05 * I.schools + 0.06 * I.standing - 0.08 * city.homeless,
    health: f('health') + 0.25 * f('fire') + 0.1 * I.environment + 0.1 * I.safetyNet,
    schools: f('schools') + 0.15 * f('culture') + 0.05 * I.safetyNet - 0.2 * growth,
    roads: f('roads') - 0.25 * growth,
    parks: f('parks') + 0.3 * f('culture') + 0.06 * I.environment,
    transit: f('transit'),
    environment: 0.2 * f('parks') + 0.15 * f('transit') - 0.1 * I.economy,
    safetyNet: f('social') + 0.25 * f('housing') + 0.08 * I.economy - 0.12 * rentPain,
    cohesion: 0.15 * f('culture') + 0.12 * I.safetyNet + 0.08 * I.schools + 0.05 * I.trust - 0.15 * rentPain - 0.2 * city.displacement,
    trust: 0.05 * I.safety + 0.05 * I.roads - debt,
    standing: nation ? 0.4 * f('police') + 0.05 * I.economy : 0,
  };
}

/** Where each indicator is heading with these settings. */
export function targets(place: PlaceDef, city: City, drv: Drivers, extra: Partial<Record<IndicatorId, number>> = {}): Record<IndicatorId, number> {
  const raw = rawTargets(place, city, drv);
  const out = {} as Record<IndicatorId, number>;
  for (const i of INDICATOR_IDS) {
    const trend = clamp((place.trends[i] ?? 0) * city.years, -15, 15);
    out[i] = clamp(city.off[i] + raw[i] + drv.ind[i] + trend + (extra[i] ?? 0), 2, 98);
  }
  return out;
}

const BUILD_RATE = [0, 0.0025, 0.006, 0.014, 0.024];

/** Yearly growth of housing demand and of the housing stock. */
export function housingRates(place: PlaceDef, city: City, drv: Drivers) {
  const I = city.ind;
  const s = city.s0;
  const demandGrowth =
    place.demandTrend / 100 + (city.pull ?? 0) +
    0.0008 * (I.economy - s.ind.economy) + 0.0005 * (I.parks - s.ind.parks) + 0.0005 * (I.schools - s.ind.schools) + 0.0006 * (I.safety - s.ind.safety) -
    (0.006 * (drv.taxProperty - s.taxProperty)) / 0.2 -
    0.0012 * (drv.taxIncome - s.taxIncome) -
    0.0004 * (city.price - s.price) +
    (drv.demand - s.demandDrv) / 100;
  const signal = clamp((city.price / 100) ** 2, 0.2, 2.5);
  const market = BUILD_RATE[clamp(Math.round(drv.build) + 2, 0, 4)]! * signal * (1 - 0.2 * drv.rentCap - 0.12 * drv.inclusion);
  const build = market + (0.004 * Math.max(0, drv.fund.housing - 1)) / 0.3;
  return { demandGrowth, build, net: build - 0.0015 };
}

const homelessRaw = (city: City, drv: Drivers) => 0.5 * rentIndex(city, drv) - 0.4 * city.ind.safetyNet - 0.5 * fundEffect(drv.fund.housing) + drv.homeless;
const displacementOf = (city: City, drv: Drivers) => clamp((rentIndex(city, drv) - 105 - 6 * drv.inclusion) * 1.2, 0, 100);

/** Yearly payment on a dollar borrowed to build. */
export const BOND_RATE = 0.065;
/** What this place pays a year on a dollar borrowed: a state's credit rating moves it. */
export const bondRate = (place: PlaceDef, city: City): number => BOND_RATE * creditFactor(place, city);
/** The money lines the headline numbers read, as shares of revenue. */
export function moneyShares(f: Finances, city: City): MoneyShares {
  const rev = Math.max(1, f.revenue);
  return { balance: f.balance / rev, debt: f.debt / rev, reserve: city.reserve / rev };
}
/** One-time cost of one step of a measure, $ per resident of the place. */
export const capitalOf = (_place: PlaceDef, l: Lever): number => l.capital ?? 0;

export interface Finances {
  property: number; income: number; sales: number; business: number; other: number; aid: number; revenue: number; interest: number;
  depts: Record<FundId, number>; policies: number; works: number; fixed: number; debt: number; spending: number; balance: number;
}

/** Yearly money, in $ thousands. */
export function finances(place: PlaceDef, city: City, drv: Drivers): Finances {
  const pop = city.pop;
  const econ = Math.max(5, city.ind.economy);
  const property = (place.pop * place.value * (city.stock / 100) * (city.price / place.price) * drv.taxProperty) / 100 / 1000;
  const sales = (pop * 20000 * Math.sqrt(econ / 50) * drv.taxSales) / 100 / 1000;
  const business = (pop * (place.level === 'nation' ? 1400 : 110) * drv.taxBusiness * (econ / 50)) / 1000;
  const other = (pop * drv.rev) / 1000;
  const income = place.level ? (pop * place.value * (econ / 50) ** 0.7 * drv.taxIncome) / 100 / 1000 : 0;
  const aid = (pop * (place.aid ?? stateDef(place.state).aid)) / 1000;
  const revenue = property + income + sales + business + other + aid;
  const depts = {} as Record<FundId, number>;
  let deptTotal = 0;
  for (const f of FUND_IDS) {
    depts[f] = (drv.fund[f] * fundCost(place)[f] * (place.needs[f] ?? 1) * city.costScale * pop) / 1000;
    deptTotal += depts[f];
  }
  const policies = (pop * drv.cost) / 1000;
  // Things being built are paid for out of the budget while the work lasts.
  const works = (city.works ?? []).reduce((a, w) => a + (w.rate ?? 0), 0);
  // Only the nation runs on borrowed money year after year; it pays interest on what it owes.
  const interest = place.level === 'nation' ? Math.max(0, -city.reserve) * 0.035 : 0;
  const spending = deptTotal + policies + city.fixed + city.debt + interest + works;
  return { property, income, sales, business, other, aid, revenue, interest, depts, policies, works, fixed: city.fixed, debt: city.debt, spending, balance: revenue - spending };
}

/** Where a group stands on the two axes in this place. */
export function groupIdeal(place: PlaceDef, g: GroupId) {
  return { econ: clamp(GROUPS[g].econ + 0.35 * place.lean, -1, 1), soc: clamp(GROUPS[g].soc + 0.45 * place.lean, -1, 1) };
}

const fits = new WeakMap<object, { place: string; fit: Partial<Record<GroupId, number>> }>();
/** How well the rules in force sit with a group's politics. Kept per settings object, like the drivers. */
function ideologyFit(place: PlaceDef, settings: Record<string, number>, g: GroupId): number {
  let hit = fits.get(settings);
  if (!hit || hit.place !== place.id) fits.set(settings, (hit = { place: place.id, fit: {} }));
  return (hit.fit[g] ??= ideologyFitRaw(place, settings, g));
}
function ideologyFitRaw(place: PlaceDef, settings: Record<string, number>, g: GroupId): number {
  const ideal = groupIdeal(place, g);
  let fit = 0;
  for (const id of Object.keys(settings)) {
    const l = leverDef(id);
    const o = l.options[settings[id]!]!;
    if (o.econ !== undefined) fit -= Math.abs(o.econ - ideal.econ);
    if (o.soc !== undefined) fit -= Math.abs(o.soc - ideal.soc);
  }
  return fit * 1.2;
}

function rawMood(place: PlaceDef, city: City, drv: Drivers, g: GroupId): number {
  const G = GROUPS[g];
  let x = 0;
  for (const [i, w] of Object.entries(G.care)) x += 1.5 * w * city.ind[i as IndicatorId];
  x += 0.1 * G.owner * city.price - 0.3 * (1 - G.owner) * rentIndex(city, drv);
  x -= G.owner * (drv.taxProperty / 0.2) * 2.5 * (g === 'seniors' ? 1.5 : 1);
  x -= G.sales * (drv.taxSales / 0.5) * 1.2;
  x -= G.income * drv.taxIncome * 1.6;
  if (g === 'business') x -= (drv.taxBusiness / 0.25) * 4;
  x += ideologyFit(place, city.settings, g) + drv.appeal[g];
  x -= 0.06 * city.homeless + (g === 'workers' ? 0.15 : 0.03) * city.displacement;
  return x;
}

export function newCity(place: PlaceDef): City {
  const settings = startSettings(place);
  const drv = drivers(settings);
  const city: City = {
    placeId: place.id, settings,
    ind: { ...place.ind }, off: zeros(INDICATOR_IDS),
    price: place.price, demand: 100 * Math.sqrt(place.price / 100), stock: 100, pop: place.pop,
    homeless: place.homeless, displacement: 0,
    shift: Object.fromEntries(GROUP_IDS.map((g) => [g, 1])) as Record<GroupId, number>,
    reserve: 0, fixed: 0, debt: 0, costScale: 1,
    mood: Object.fromEntries(GROUP_IDS.map((g) => [g, place.moods?.[g] ?? place.mood])) as Record<GroupId, number>,
    raw0: zeros(GROUP_IDS),
    s0: { ind: { ...place.ind }, price: place.price, taxProperty: drv.taxProperty, taxIncome: drv.taxIncome, rev: 0, debt: 0, rent: 0, demandDrv: drv.demand, d0: 0, hraw: 0 },
    churn: 0, years: 0, works: [], met: {}, pull: 0, rank0: {},
    loc: Object.fromEntries(place.districts.map((x) => [x.id, zeros(INDICATOR_IDS)])),
    locMood: Object.fromEntries(place.districts.map((x) => [x.id, 0])),
  };
  city.s0.rent = rentIndex(city, drv);
  city.s0.d0 = city.demand;
  city.displacement = displacementOf(city, drv);
  city.s0.hraw = homelessRaw(city, drv);
  // Money: fixed costs are 12% of revenue; department costs are scaled so the budget starts as the place says.
  const f = finances(place, city, drv);
  city.fixed = 0.12 * f.revenue;
  const deptRaw = f.spending - f.policies;
  city.costScale = Math.max(0.2, (f.revenue * (1 - place.balance) - city.fixed - f.policies) / deptRaw);
  city.reserve = place.reserve * f.revenue;
  city.s0.rev = f.revenue;
  city.s0.debt = debtRatio(city);
  const raw = rawTargets(place, city, drv);
  for (const i of INDICATOR_IDS) city.off[i] = place.ind[i] - raw[i] - drv.ind[i];
  for (const g of GROUP_IDS) city.raw0[g] = rawMood(place, city, drv, g);
  city.met = metricTargets(place, city, drv);
  const L = localTargets(place, city.settings, city.terms, city.designs);
  for (const x of place.districts) {
    city.loc[x.id] = L.ind[x.id]!;
    city.locMood[x.id] = L.mood[x.id]!;
  }
  initMacro(place, city, drv, moneyShares(finances(place, city, drv), city), housingRates(place, city, drv).demandGrowth);
  return city;
}

// ---------- finer scores, and districts ----------

export const viewOf = (city: City, drv: Drivers): View => ({
  ind: city.ind, price: city.price, rent: rentIndex(city, drv), homeless: city.homeless,
  taxProperty: drv.taxProperty, taxSales: drv.taxSales, taxBusiness: drv.taxBusiness, taxIncome: drv.taxIncome,
});

/** Where each finer score is heading: its base, what the area's programs add, and the place's own quirk (fixed at the start). */
export function metricTargets(place: PlaceDef, city: City, drv: Drivers): Record<string, number> {
  const v = viewOf(city, drv);
  const out: Record<string, number> = {};
  for (const k of metricsFor(place.level ?? 'local')) out[k.id] = clamp(k.base(v) + placeQuirk(place, k.id) + (drv.m[k.id] ?? 0), 1, 99);
  return out;
}

const quirks = new Map<string, number>();
/** A place's standing difference on one finer score, -6..6. */
export function placeQuirk(place: PlaceDef, metricId: string): number {
  const key = `${place.id}|${metricId}`;
  let q = quirks.get(key);
  if (q === undefined) {
    let h = 2166136261;
    for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    q = (((h >>> 0) % 1000) / 1000) * 12 - 6;
    quirks.set(key, q);
  }
  return q;
}

/**
 * What targeting does district by district: each district's lift or drag on the indicators
 * next to the place's average, and how it feels about what landed on its doorstep.
 */
export function localTargets(place: PlaceDef, settings: Record<string, number>, terms?: Terms, designs?: Record<string, string>) {
  const ind: Record<string, Record<IndicatorId, number>> = {};
  const mood: Record<string, number> = {};
  for (const d of place.districts) {
    ind[d.id] = zeros(INDICATOR_IDS);
    mood[d.id] = 0;
  }
  if (place.level === 'nation') return { ind, mood };
  const W = place.districts.reduce((a, d) => a + d.weight, 0);
  const seen = new Set<string>();
  for (const l of leversOf(place)) {
    // A designed measure aimed at some districts: they get its effects, and their own feeling about it.
    if (l.design && (settings[l.id] ?? 0) > 0) {
      const s = designNow(l, settings, designs);
      const local = designLocal(l, s, place);
      const o = designOption(l, s, place).o;
      const reached = new Set(reachOf(l, decodeDesign(l, s), place));
      const x = place.districts.map((_, k) => (reached.has(k) ? 1 : 0));
      const mean = place.districts.reduce((a, d, k) => a + (d.weight / W) * x[k]!, 0);
      place.districts.forEach((d, k) => {
        if (mean > 0 && mean < 1) for (const [i, v] of Object.entries(o.ind ?? {})) ind[d.id]![i as IndicatorId] += (v / mean) * (x[k]! - mean) * 0.5;
        mood[d.id]! += local[k]!;
      });
      continue;
    }
    if (!l.base || seen.has(l.base)) continue;
    seen.add(l.base);
    const base = leverDef(l.base);
    if (base.kind === 'program' && (settings[base.id] ?? 0) > 0) continue;
    const on = base.options[1]!;
    const pi = primaryInd(base);
    const plan = base.kind === 'facility' ? sitePlan(place, base) : undefined;
    const x: Record<string, number> = {};
    let mean = 0;
    let any = false;
    for (const z of zonesOf(place, base.id)) {
      const d = place.districts.find((k) => k.id === z.districtId)!;
      const level = settings[z.id] ?? z.def;
      const nf = needFactor(place, d.id, pi);
      const v = (plan ? clamp(((level - z.def) * plan.share * nf) / (d.weight / W), -1.5, 1.5) : levelEffect(level, z.options.length - 1) * nf) * termsOf(z, settings, terms)[0];
      x[d.id] = v;
      mean += (d.weight / W) * v;
      if (v) any = true;
    }
    if (!any) continue;
    for (const d of place.districts) {
      const dev = x[d.id]! - mean;
      for (const [i, v] of Object.entries(on.ind ?? {})) ind[d.id]![i as IndicatorId] += v * dev;
      mood[d.id]! += (on.local ?? 0) * x[d.id]!;
    }
  }
  return { ind, mood };
}

/** Put a finished plan in force: each district reaches its new level, built to the plan's terms. */
export function applyPlan(place: PlaceDef, city: City, spec: PlanSpec, e = 1) {
  const base = leverDef(spec.base);
  const q = QUALITY[spec.quality] ?? QUALITY[1]!;
  const mode = modesOf(base)[spec.mode] ?? modesOf(base)[0]!;
  for (const s of spec.steps) {
    const key = stepKey(spec, place, s.d);
    const l = leverDef(key);
    const now = city.settings[key] ?? l.def;
    const to = clamp(now + (s.to - s.from), 0, l.options.length - 1);
    if (to > now) {
      // What was already there keeps its terms; the whole is the blend by size.
      const old = city.terms?.[key] ?? { e: 1, c: 1 };
      const share = l.kind === 'initiative' ? (k: number) => levelCost(k, l.options.length - 1) : (k: number) => k;
      const was = share(now);
      const add = share(to) - was;
      (city.terms ??= {})[key] = { e: (old.e * was + q.e * mode.effect * e * add) / (was + add), c: (old.c * was + q.c * mode.cost * add) / (was + add) };
    }
    if (to === 0 && city.terms) delete city.terms[key];
    city.settings[key] = to;
  }
  touch(city);
}

/**
 * A place saved before initiatives had levels: a program that ran "everywhere" or "in this
 * district" becomes the full level there, and the citywide switch goes away.
 */
export function upgradeInitiatives(place: PlaceDef, city: City) {
  if (place.level === 'nation') return;
  let changed = false;
  for (const l of leversOf(place)) {
    if (l.kind !== 'initiative' || !l.base) continue;
    const top = l.options.length - 1;
    const everywhere = (city.settings[l.base] ?? 0) > 0;
    if (!(l.id in city.settings)) { city.settings[l.id] = everywhere ? top : 0; changed = true; }
    else if (everywhere && city.settings[l.id]! < top) { city.settings[l.id] = top; changed = true; }
    else if (l.base in city.settings && city.settings[l.id] === 1 && top > 1) { city.settings[l.id] = top; changed = true; }
  }
  for (const l of leversOf(place)) if (l.base && leverDef(l.base).kind === 'initiative' && l.base in city.settings) { delete city.settings[l.base]; changed = true; }
  if (changed) touch(city);
}

/** An indicator as one district lives it. */
export function districtInd(place: PlaceDef, city: City, districtId: string, i: IndicatorId): number {
  if (place.level === 'nation') return city.ind[i];
  return clamp(city.ind[i] + (districtOffsets(place)[districtId]?.[i] ?? 0) + (city.loc[districtId]?.[i] ?? 0), 0, 100);
}

/** What targeting adds to (or takes from) your approval in one district. */
export function districtBonus(place: PlaceDef, city: City, districtId: string): number {
  const loc = city.loc?.[districtId];
  if (place.level === 'nation' || !loc) return 0;
  const sh = districtShares(place, city, districtId);
  let x = city.locMood[districtId] ?? 0;
  for (const g of GROUP_IDS) for (const [i, w] of Object.entries(GROUPS[g].care)) x += sh[g] * 1.5 * w * loc[i as IndicatorId];
  return x;
}

/** One day. `noise` returns 0..1. */
export function tickCity(place: PlaceDef, city: City, noise: () => number, extra: Partial<Record<IndicatorId, number>> = {}) {
  const drv = driversOf(city);
  const T = targets(place, city, drv, extra);
  for (const i of INDICATOR_IDS) {
    const rate = i === 'economy' ? 0.0025 : i === 'cohesion' || i === 'trust' ? 0.002 : 0.005;
    city.ind[i] = clamp(city.ind[i] + (T[i] - city.ind[i]) * rate + (noise() - 0.5) * 0.2, 0, 100);
  }
  // Housing.
  const h = housingRates(place, city, drv);
  city.demand *= 1 + h.demandGrowth / 365;
  city.stock *= 1 + h.net / 365;
  const pStar = clamp(100 * (city.demand / city.stock) ** 2, 30, 400);
  city.price += (pStar - city.price) * 0.003;
  city.displacement = displacementOf(city, drv);
  const push = city.displacement / 100 / 365;
  city.shift.workers *= 1 - 0.05 * push * (1 - 0.25 * drv.rentCap);
  city.shift.affluent *= 1 + 0.03 * push;
  city.shift.young *= 1 + (0.004 * (city.ind.economy - city.s0.ind.economy)) / 10 / 365;
  const hTarget = clamp(place.homeless + homelessRaw(city, drv) - city.s0.hraw, 0, 100);
  city.homeless += (hTarget - city.homeless) * 0.004;
  const popTarget = place.pop * Math.min(city.demand / city.s0.d0, (city.stock / 100) * 1.03);
  city.pop += (popTarget - city.pop) * 0.002;
  // Money.
  const fin = finances(place, city, drv);
  city.reserve += fin.balance / 365;
  // The headline numbers of a state or the country.
  if (place.level) tickMacro(place, city, drv, moneyShares(fin, city), h.demandGrowth, noise);
  // Mood.
  for (const g of GROUP_IDS) {
    const base = place.moods?.[g] ?? place.mood;
    city.mood[g] = clamp(base + rawMood(place, city, drv, g) - city.raw0[g] - city.churn * GROUPS[g].fatigue + macroMood(place, city, g), 0, 100);
  }
  city.churn *= 0.995;
  city.years += 1 / 365;
  // The finer scores and the districts trail their targets.
  const M = metricTargets(place, city, drv);
  for (const k of Object.keys(M)) city.met[k] = (city.met[k] ?? M[k]!) + (M[k]! - (city.met[k] ?? M[k]!)) * 0.012;
  if (place.level !== 'nation') {
    const L = localTargets(place, city.settings, city.terms, city.designs);
    for (const d of place.districts) {
      const cur = (city.loc[d.id] ??= zeros(INDICATOR_IDS));
      for (const i of INDICATOR_IDS) cur[i] += (L.ind[d.id]![i] - cur[i]) * 0.01;
      city.locMood[d.id] = (city.locMood[d.id] ?? 0) + (L.mood[d.id]! - (city.locMood[d.id] ?? 0)) * 0.02;
    }
  }
}

/** Group shares of the whole place, after people have moved in and out. */
export function shares(place: PlaceDef, city: City): Record<GroupId, number> {
  const raw = GROUP_IDS.map((g) => place.shares[g] * city.shift[g]);
  const sum = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(GROUP_IDS.map((g, i) => [g, raw[i]! / sum])) as Record<GroupId, number>;
}

export function districtShares(place: PlaceDef, city: City, districtId: string): Record<GroupId, number> {
  const d = place.districts.find((x) => x.id === districtId) ?? place.caucuses!.find((x) => x.id === districtId)!;
  const raw = GROUP_IDS.map((g) => place.shares[g] * (d.skew[g] ?? 1) * city.shift[g]);
  const sum = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(GROUP_IDS.map((g, i) => [g, raw[i]! / sum])) as Record<GroupId, number>;
}

export interface Outlook {
  /** One-time cost to build, $ thousands: paid with bonds, or (for a plan) out of the budget while it is built. */
  capital: number;
  /** A plan: what the works take out of the budget each year until they are done, $ thousands. */
  rate: number;
  /** Months before it does anything. */
  months: number;
  /** Shifts to the finer scores. */
  dM: Record<string, number>;
  dT: Record<IndicatorId, number>;
  dBalance: number;
  dBuild: number;
  dDemand: number;
  dRent: number;
  dHomeless: number;
}

/** First-order effect of moving one dial: what advisers (and voters) expect. */
export function outlook(place: PlaceDef, city: City, leverId: string, to: number, craft = 0): Outlook {
  const lever = leverDef(leverId);
  const from = city.settings[leverId] ?? lever.def;
  const d0 = driversOf(city);
  // Nothing below reads the settings themselves, only what they drive, so the place as it stands will do.
  const next = city;
  const d1 = driversWith(city, d0, leverId, to, craft);
  const t0 = targets(place, city, d0);
  const t1 = targets(place, next, d1);
  const dT = {} as Record<IndicatorId, number>;
  for (const i of INDICATOR_IDS) dT[i] = t1[i] - t0[i];
  const h0 = housingRates(place, city, d0);
  const h1 = housingRates(place, next, d1);
  const dM: Record<string, number> = {};
  for (const k of new Set([...Object.keys(d0.m), ...Object.keys(d1.m)])) if ((d1.m[k] ?? 0) !== (d0.m[k] ?? 0)) dM[k] = (d1.m[k] ?? 0) - (d0.m[k] ?? 0);
  const capital = to > from ? (capitalOf(place, lever) * (to - from) * city.pop) / 1000 : 0;
  const months = to > from ? (lever.months ?? 0) : 0;
  // A plan is paid for while it is built; anything else that is built is borrowed for.
  const payg = !!lever.plan || !!lever.change;
  return {
    capital, months, dM, rate: payg && months ? capital / (months / 12) : 0,
    dT,
    dBalance: finances(place, next, d1).balance - finances(place, city, d0).balance - (payg ? 0 : capital * bondRate(place, city)),
    dBuild: h1.build - h0.build,
    dDemand: h1.demandGrowth - h0.demandGrowth,
    dRent: rentIndex(next, d1) - rentIndex(city, d0),
    dHomeless: homelessRaw(next, d1) - homelessRaw(city, d0),
  };
}


/** Put a change of design in force. */
export function applyDesign(city: City, c: DesignChange) {
  if (c.to === OFF) {
    city.settings[c.base] = 0;
    if (city.designs) delete city.designs[c.base];
  } else {
    city.settings[c.base] = 1;
    (city.designs ??= {})[c.base] = c.to;
  }
  touch(city);
}
