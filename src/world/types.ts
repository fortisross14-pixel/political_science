// The world model's types: groups, indicators, policy dials, places and the live city state.

export type GroupId = 'workers' | 'middle' | 'affluent' | 'seniors' | 'young' | 'business';
export type IndicatorId =
  | 'economy' | 'safety' | 'health' | 'schools' | 'roads' | 'parks'
  | 'transit' | 'environment' | 'safetyNet' | 'cohesion' | 'trust' | 'standing';
export type FundId = 'police' | 'fire' | 'health' | 'social' | 'housing' | 'schools' | 'culture' | 'parks' | 'roads' | 'transit' | 'econ';
export type AreaId = 'taxes' | 'safety' | 'health' | 'social' | 'housing' | 'education' | 'parks' | 'streets' | 'transit' | 'economy' | 'environment' | 'civic';
export type Party = 'D' | 'R' | 'I';

export interface GroupDef {
  id: GroupId;
  name: string;
  short: string;
  line: string;
  /** -1 left .. +1 right on money; -1 progressive .. +1 conservative on social questions. */
  econ: number;
  soc: number;
  /** Share that own their home. */
  owner: number;
  /** How much recent change bothers them. */
  fatigue: number;
  /** How hard a sales tax hits them. */
  sales: number;
  /** How hard an income tax hits them. */
  income: number;
  /** Partisan lean, for elections. */
  lean: number;
  care: Partial<Record<IndicatorId, number>>;
}

/** Structural inputs an option can set or add to. */
export interface OptionSet {
  taxProperty?: number;
  taxSales?: number;
  taxBusiness?: number;
  /** State income tax, percent. */
  taxIncome?: number;
  build?: number;
  rentCap?: number;
  inclusion?: number;
  /** Extra housing demand growth, % a year. */
  demand?: number;
  /** Direct shift of the homelessness level. */
  homeless?: number;
}

export interface Option {
  label: string;
  /** One line: what choosing this does. */
  note?: string;
  set?: OptionSet;
  /** Funding level (0.7..1.3) for a funding dial. */
  fund?: number;
  /** Direct shifts to indicator targets. */
  ind?: Partial<Record<IndicatorId, number>>;
  /** $ per resident per year. */
  cost?: number;
  rev?: number;
  econ?: number;
  soc?: number;
  /** Lasting like or dislike, in mood points. `owners`/`renters` spread by home ownership. */
  appeal?: Partial<Record<GroupId | 'owners' | 'renters', number>>;
  /** Shifts to the area's finer scores (see `AREA_INFO`), on top of what `ind` does. */
  m?: Record<string, number>;
  /** What organized interests make of it: lobby id to points, positive pleases them. */
  stake?: Record<string, number>;
  /** How the district that gets it feels about having it nearby, in approval points. */
  local?: number;
}

/** How a measure is presented and enacted. */
export type MeasureKind = 'slider' | 'choice' | 'program' | 'project' | 'facility' | 'initiative';

/** A way to deliver an initiative: its multipliers on the cost to set up, the cost to run and what it achieves. */
export interface Mode {
  name: string;
  note: string;
  capital: number;
  cost: number;
  effect: number;
}

/**
 * A plan: one decision that moves an initiative in several districts at once, with how it is
 * delivered, how well and how fast. `d` is a district id, or '*' for a measure that is not
 * decided by district. `eff` is how far each district can make use of it (0..1), when it
 * depends on something else being in place.
 */
export interface PlanSpec {
  base: string;
  placeId: string;
  steps: { d: string; from: number; to: number; eff?: number }[];
  mode: number;
  quality: number;
  pace: number;
}

export interface Lever {
  id: string;
  area: AreaId;
  name: string;
  line: string;
  /** How the system reacts, for the detail panel. */
  hint?: string;
  kind: MeasureKind;
  options: Option[];
  fund?: FundId;
  /** Taxes and budgets: the council's power of the purse. */
  purse?: boolean;
  def: number;
  /** Can also be run district by district (programs), or exists only district by district (facilities). */
  zoned?: boolean;
  /** Facilities: residents one site serves. */
  per?: number;
  /** One-time cost, $ per resident (per resident served, for a facility). */
  capital?: number;
  /** Months to build before it does anything. */
  months?: number;
  /** Only places at least / at most this big can do it. */
  minPop?: number;
  maxPop?: number;
  /** Only places with one of these tags can do it. */
  tags?: string[];
  /** A district's own version of a zoned measure. */
  base?: string;
  districtId?: string;
  /** Facilities: what one step is worth in real sites, for labels. */
  unit?: number;
  /** An initiative: what each level of scope is called, smallest first. It is decided district by district. */
  scope?: string[];
  /** Ways to deliver it; the first is doing it yourselves. */
  modes?: Mode[];
  /** It only works where another initiative has reached this level in the same district. */
  needs?: { base: string; level: number; why: string };
  /** A district's version: the setting it depends on, and whether others depend on this one. */
  needKey?: string;
  feeds?: boolean;
  /** A plan put together by the player, as one decision. */
  plan?: PlanSpec;
  /** A measure you design rather than switch: where it applies, how much, for whom, how it is run. */
  design?: DesignDef;
  /** A proposed change from one design to another, as one decision. */
  change?: DesignChange;
  /** A change of design: how each district takes it on its own doorstep, by district id. */
  localBy?: Record<string, number>;
}

/** One choice in a design dimension. Multipliers are next to the measure as first described. */
export interface DesignItem {
  label: string;
  note?: string;
  /** What it achieves, the harm it does, what it costs to run, what it raises, what it costs to set up. */
  e?: number;
  h?: number;
  c?: number;
  r?: number;
  k?: number;
  /** In a several-choice dimension: its share of the whole measure. */
  w?: number;
  /** Effects of its own, at full reach. */
  add?: Partial<Omit<Option, 'label'>>;
  /** Which way it leans. */
  econ?: number;
  soc?: number;
}

/**
 * One way a design can vary. `where`: which districts. `level`: a number on a slider (the measure
 * as described is at `ref`). `pick`: one of several. `multi`: any of several.
 */
export interface DesignDim {
  id: string;
  name: string;
  line?: string;
  kind: 'where' | 'level' | 'pick' | 'multi';
  items?: DesignItem[];
  /** Pick: the index; multi: the indices; level: the value. */
  def?: number | number[];
  min?: number;
  max?: number;
  step?: number;
  ref?: number;
  /** How a level is written: "1.5%", "50% of officers". */
  unit?: string;
  /** Where: districts count by their people, or by their businesses (a tax on rooms or shops). */
  by?: 'people' | 'business';
}

export interface DesignDef {
  dims: DesignDim[];
}

/** A design: one value per dimension. Where: district indices (empty is everywhere). */
export type DesignValue = number | number[];

export interface DesignChange {
  base: string;
  placeId: string;
  /** Encoded designs; '-' is not in force. */
  from: string;
  to: string;
}

export interface Drivers {
  taxProperty: number;
  taxSales: number;
  taxBusiness: number;
  taxIncome: number;
  fund: Record<FundId, number>;
  build: number;
  rentCap: number;
  inclusion: number;
  demand: number;
  homeless: number;
  ind: Record<IndicatorId, number>;
  cost: number;
  rev: number;
  appeal: Record<GroupId, number>;
  m: Record<string, number>;
  stake: Record<string, number>;
}

export interface StateDef {
  id: string;
  name: string;
  region: string;
  line: string;
  lean: number;
  /** State aid, $ per resident per year. */
  aid: number;
  /** State law that limits local dials: highest/lowest allowed option. */
  locks: Record<string, { max?: number; min?: number; why: string }>;
}

export interface DistrictDef {
  id: string;
  name: string;
  /** Share of the place's population. */
  weight: number;
  /** Multipliers on the place's group shares. */
  skew: Partial<Record<GroupId, number>>;
  /** The council member who holds the seat (unless you do); at state level, the delegation's leader. */
  member: string;
  /** How far the district's politics sit from the place's: -1 left .. +1 right. */
  tilt?: number;
  /** Nation: electoral votes (a state), or a caucus's own position and party. */
  ev?: number;
  econ?: number;
  soc?: number;
  party?: Party;
  /** State level: seats this region has in the legislature. */
  seats?: number;
  /** State level: a playable town or city in this region. */
  town?: string;
}

export interface PlaceDef {
  id: string;
  name: string;
  state: string;
  kind: 'town' | 'city' | 'state' | 'nation';
  /** Set for a state or the nation; towns and cities leave it out. */
  level?: 'state' | 'nation';
  /** Nation: Congress is made of caucuses, not of one delegation per state. */
  caucuses?: DistrictDef[];
  /** State level: federal aid, $ per resident. */
  aid?: number;
  /** State level: what the constitution or federal law forbids. */
  locks?: Record<string, { max?: number; min?: number; why: string }>;
  /** What the executive is called. */
  title: string;
  archetype: string;
  blurb: string;
  tension: string;
  difficulty: 1 | 2 | 3;
  pop: number;
  lean: number;
  shares: Record<GroupId, number>;
  districts: DistrictDef[];
  ind: Record<IndicatorId, number>;
  price: number;
  homeless: number;
  /** Housing demand growth, % a year. */
  demandTrend: number;
  /** Yearly drift of indicator targets (decline, strain). */
  trends: Partial<Record<IndicatorId, number>>;
  /** Taxable property value per resident, $. */
  value: number;
  costFactor: number;
  needs: Partial<Record<FundId, number>>;
  /** Starting yearly balance and reserve, as shares of revenue. */
  balance: number;
  reserve: number;
  mood: number;
  /** Groups that start happier or angrier than the rest. */
  moods?: Partial<Record<GroupId, number>>;
  settings: Record<string, number>;
  mayor: { name: string; party: Party; econ: number; soc: number };
  tags: string[];
}

/** The live state of a place. */
export interface City {
  placeId: string;
  settings: Record<string, number>;
  ind: Record<IndicatorId, number>;
  off: Record<IndicatorId, number>;
  price: number;
  demand: number;
  stock: number;
  pop: number;
  homeless: number;
  displacement: number;
  /** Multipliers on group shares (who moved in, who was pushed out). */
  shift: Record<GroupId, number>;
  reserve: number;
  fixed: number;
  debt: number;
  /** Calibrated so the starting budget balances as the place defines. */
  costScale: number;
  mood: Record<GroupId, number>;
  raw0: Record<GroupId, number>;
  /** Starting values the model measures change against. */
  s0: { ind: Record<IndicatorId, number>; price: number; taxProperty: number; taxIncome: number; rev: number; debt: number; rent: number; demandDrv: number; d0: number; hraw: number };
  churn: number;
  years: number;
  /** Things being built: the setting they switch on, and the day they open. */
  works: { leverId: string; to: number; done: number; id?: number; start?: number; /** Paid from the budget while it is built, $ thousands a year. */ rate?: number; /** How well it will work when it opens, after any corners cut. */ e?: number;
    /** The plan as approved: the day it was due to open and what it was to cost in all, $ thousands. */ due0?: number; cost0?: number;
    /** Spent beyond the plan (negative: saved), $ thousands; and running-cost overruns found while it was built, as a share. */ extra?: number; over?: number;
    /** Opened late at some point. */ late?: boolean }[];
  /** How each district has drifted in belief (-left .. +right) and schooling since the start. */
  drift?: Record<string, { belief: number; edu: number }>;
  /** Designed measures in force: their design, encoded (see designs.ts). */
  designs?: Record<string, string>;
  /** How each district's version of a measure was delivered: multipliers on what it does and what it costs to run. */
  terms?: Record<string, { e: number; c: number }>;
  /** How well each measure you wrote is being carried out: its good effects grow, its harm shrinks, by this share. */
  craft?: Record<string, number>;
  /** The finer scores of each area (`AREA_INFO`), which trail their targets like the indicators do. */
  met: Record<string, number>;
  /** Extra housing demand, a year, from how the place ranks in its state. */
  pull: number;
  /** Where the place stood among its neighbors at the start, 0..1 by area. */
  rank0: Record<string, number>;
  /** Each district's own lift or drag on the indicators, from what is targeted there. */
  loc: Record<string, Record<IndicatorId, number>>;
  /** Each district's own feeling about what was put on its doorstep, in approval points. */
  locMood: Record<string, number>;
  /** A state's or the nation's headline numbers (macro.ts), and where they stood when you took office. */
  macro?: Record<string, number>;
  macro0?: Record<string, number>;
  /** The business cycle: about -1 (slump) to +1 (boom). */
  cycle?: number;
  /** The deficit, as a share of revenue, that prices were used to at the start. */
  mref?: number;
  /** Nation: how stretched the forces are by the wars under way. */
  strain?: number;
}
