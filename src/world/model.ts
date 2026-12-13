// The linked model of a place (DESIGN §4). Everything is measured against the starting state,
// so a place sits in balance until a trend, a shock or a policy change moves it.
import { GROUP_IDS, GROUPS, INDICATOR_IDS } from './groups';
import { leverDef, leversOf } from './levers';
import { stateDef } from './places';
import type { City, Drivers, FundId, GroupId, IndicatorId, PlaceDef } from './types';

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

/** Everything the current settings feed into the model. */
export function drivers(settings: Record<string, number>): Drivers {
  const d: Drivers = {
    taxProperty: 0, taxSales: 0, taxBusiness: 0, taxIncome: 0,
    fund: Object.fromEntries(FUND_IDS.map((f) => [f, 1])) as Record<FundId, number>,
    build: 0, rentCap: 0, inclusion: 0, demand: 0, homeless: 0,
    ind: zeros(INDICATOR_IDS), cost: 0, rev: 0, appeal: zeros(GROUP_IDS),
  };
  for (const id of Object.keys(settings)) {
    const l = leverDef(id);
    const o = l.options[settings[id]!]!;
    if (l.fund && o.fund !== undefined) d.fund[l.fund] = o.fund;
    if (o.set) for (const [k, v] of Object.entries(o.set)) d[k as keyof typeof o.set] += v;
    if (o.ind) for (const [k, v] of Object.entries(o.ind)) d.ind[k as IndicatorId] += v;
    d.cost += o.cost ?? 0;
    d.rev += o.rev ?? 0;
    if (o.appeal)
      for (const [k, v] of Object.entries(o.appeal)) {
        if (k === 'owners') for (const g of GROUP_IDS) d.appeal[g] += v * GROUPS[g].owner;
        else if (k === 'renters') for (const g of GROUP_IDS) d.appeal[g] += v * (1 - GROUPS[g].owner);
        else d.appeal[k as GroupId] += v;
      }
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
    place.demandTrend / 100 +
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

export interface Finances {
  property: number; income: number; sales: number; business: number; other: number; aid: number; revenue: number; interest: number;
  depts: Record<FundId, number>; policies: number; fixed: number; debt: number; spending: number; balance: number;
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
  // Only the nation runs on borrowed money year after year; it pays interest on what it owes.
  const interest = place.level === 'nation' ? Math.max(0, -city.reserve) * 0.035 : 0;
  const spending = deptTotal + policies + city.fixed + city.debt + interest;
  return { property, income, sales, business, other, aid, revenue, interest, depts, policies, fixed: city.fixed, debt: city.debt, spending, balance: revenue - spending };
}

/** Where a group stands on the two axes in this place. */
export function groupIdeal(place: PlaceDef, g: GroupId) {
  return { econ: clamp(GROUPS[g].econ + 0.35 * place.lean, -1, 1), soc: clamp(GROUPS[g].soc + 0.45 * place.lean, -1, 1) };
}

function ideologyFit(place: PlaceDef, settings: Record<string, number>, g: GroupId): number {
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
    churn: 0, years: 0,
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
  return city;
}

/** One day. `noise` returns 0..1. */
export function tickCity(place: PlaceDef, city: City, noise: () => number, extra: Partial<Record<IndicatorId, number>> = {}) {
  const drv = drivers(city.settings);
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
  city.reserve += finances(place, city, drv).balance / 365;
  // Mood.
  for (const g of GROUP_IDS) {
    const base = place.moods?.[g] ?? place.mood;
    city.mood[g] = clamp(base + rawMood(place, city, drv, g) - city.raw0[g] - city.churn * GROUPS[g].fatigue, 0, 100);
  }
  city.churn *= 0.995;
  city.years += 1 / 365;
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
  dT: Record<IndicatorId, number>;
  dBalance: number;
  dBuild: number;
  dDemand: number;
  dRent: number;
  dHomeless: number;
}

/** First-order effect of moving one dial: what advisers (and voters) expect. */
export function outlook(place: PlaceDef, city: City, leverId: string, to: number): Outlook {
  leverDef(leverId);
  const d0 = drivers(city.settings);
  const next = { ...city, settings: { ...city.settings, [leverId]: to } };
  const d1 = drivers(next.settings);
  const t0 = targets(place, city, d0);
  const t1 = targets(place, next, d1);
  const dT = {} as Record<IndicatorId, number>;
  for (const i of INDICATOR_IDS) dT[i] = t1[i] - t0[i];
  const h0 = housingRates(place, city, d0);
  const h1 = housingRates(place, next, d1);
  return {
    dT,
    dBalance: finances(place, next, d1).balance - finances(place, city, d0).balance,
    dBuild: h1.build - h0.build,
    dDemand: h1.demandGrowth - h0.demandGrowth,
    dRent: rentIndex(next, d1) - rentIndex(city, d0),
    dHomeless: homelessRaw(next, d1) - homelessRaw(city, d0),
  };
}
