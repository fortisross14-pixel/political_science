// Core types. The game runs day by day; `day` 0 is Fri 1 Jan 2027.

export type IssueId = 'spending' | 'housing' | 'policing' | 'business' | 'environment';
export type Party = 'D' | 'R' | 'I';
export type Bloc = 'progressive' | 'business' | 'neighborhood';
export type IndicatorId = 'jobs' | 'safety' | 'roads' | 'affordability' | 'quality';

/** -2..+2 per issue. */
export type Stances = Record<IssueId, number>;

export interface Ward {
  id: string;
  name: string;
  blurb: string;
  population: number;
  /** -1 blue .. +1 red. */
  lean: number;
  opinion: Stances;
  /** 0..1, how much the ward cares. */
  salience: Record<IssueId, number>;
}

export interface CouncilMember {
  id: string;
  name: string;
  wardId: string;
  party: Party;
  bloc: Bloc;
  stances: Stances;
  /** -100..100, toward the player. */
  relationship: number;
  /** 0..1, how often they back the mayor. */
  mayorLoyalty: number;
}

export interface Mayor {
  name: string;
  party: Party;
  stances: Stances;
}

export interface Effect {
  indicator: IndicatorId;
  delta: number;
  startsIn: number;
  rampDays: number;
}

export interface BillDef {
  id: string;
  title: string;
  line: string;
  /** How the bill moves each issue, -2..+2. */
  positions: Partial<Stances>;
  /** Yearly cost to the city, $k (negative = saves money). */
  cost: number;
  effects: Effect[];
}

export type BillStatus = 'committee' | 'passed' | 'failed';

export interface Bill {
  uid: number;
  defId: string;
  sponsor: 'mayor' | 'player' | string;
  introduced: number;
  voteDay: number;
  status: BillStatus;
  /** Extra support from lobbying, per member id. */
  lobby: Record<string, number>;
  /** Fixed per-member mood, so the whip count is stable. */
  noise: Record<string, number>;
  playerVote?: Vote;
  result?: { yes: number; no: number; votes: Record<string, Vote> };
}

export type Vote = 'yes' | 'no' | 'abstain';

export interface Law {
  billUid: number;
  defId: string;
  enacted: number;
}

export interface Message {
  id: number;
  day: number;
  title: string;
  line: string;
  body?: string;
  kind: 'info' | 'vote' | 'event' | 'action' | 'summary' | 'result';
  read: boolean;
}

export interface ActionDef {
  id: string;
  name: string;
  line: string;
  days: number;
  energy: number;
  pc: number;
  funds: number;
  /** Needs a council member target. */
  targetMember?: boolean;
  /** Needs a bill target (lobbying). */
  targetBill?: boolean;
  /** Needs a bill idea to draft. */
  targetIdea?: boolean;
  /** Needs a ward project (budget season only). */
  targetProject?: boolean;
  /** Needs a ward (campaign actions). */
  targetWard?: boolean;
  /** Only while you are in a race. */
  campaign?: boolean;
  special?: 'declare';
  /** Which office can use it (default: council member). */
  office?: 'council' | 'mayor' | 'any';
  /** Needs a directive (mayor). */
  targetDirective?: boolean;
}

export interface ScheduledAction {
  defId: string;
  start: number;
  end: number;
  memberId?: string;
  billUid?: number;
  ideaId?: string;
  projectId?: string;
  wardId?: string;
  directiveId?: string;
}

export interface EventOption {
  label: string;
  line: string;
  effects: Partial<Stats> & {
    relationship?: number;
    deal?: boolean;
    followUp?: { eventId: string; inDays: number };
    /** Mayor: permanent nudges to indicator bases. */
    indicators?: Partial<Record<IndicatorId, number>>;
    /** Mayor: one-off cost to the city, $k. */
    cityCost?: number;
    /** Mayor: the department head involved — fire them, or their loyalty moves. */
    fireHead?: boolean;
    headLoyalty?: number;
    /** Mayor: everyone on the council warms or cools. */
    council?: number;
    /** Mayor: property tax change (mills), cut every department by a share, or borrow $k. */
    taxChange?: number;
    deptCut?: number;
    borrow?: number;
  };
}

export interface EventDef {
  id: string;
  title: string;
  /** The deciding fact, shown big. */
  headline: string;
  line: string;
  weight: number;
  /** Only drawn as a follow-up, never at random. */
  chainOnly?: boolean;
  /** Involves a council member (picked at random). */
  member?: boolean;
  /** Which office sees it (default: council member). */
  office?: 'council' | 'mayor' | 'any';
  /** Involves a department head (mayor): {head} and {dept} in the text. */
  dept?: boolean;
  options: EventOption[];
}

export interface Stats {
  approval: number;
  recognition: number;
  pc: number;
  energy: number;
  funds: number;
  integrity: number;
}

export type Pending =
  | { kind: 'meeting'; billUids: number[] }
  | { kind: 'event'; eventId: string; memberId?: string; deptId?: DeptId }
  | { kind: 'election' }
  | { kind: 'opening' }
  | { kind: 'debate' }
  | { kind: 'night' }
  | { kind: 'mayor-budget' }
  | { kind: 'sign'; billUid: number };

export interface GameState {
  version: 1;
  seed: number;
  day: number;
  player: { name: string; party: Party; wardId: string };
  stats: Stats;
  /** Persistent part of approval from your record (votes, service). */
  record: number;
  city: { indicators: Record<IndicatorId, number>; reserve: number };
  wards: Ward[];
  members: CouncilMember[];
  mayor: Mayor;
  bills: Bill[];
  laws: Law[];
  nextUid: number;
  inbox: Message[];
  action?: ScheduledAction;
  queue: ScheduledAction[];
  /** Follow-up events due on a day. */
  chains: { day: number; eventId: string }[];
  pending?: Pending;
  /** Why the clock last stopped. */
  stopReason?: string;
  history: { day: number; approval: number }[];
  term: { start: number; electionDay: number; number: number };
  gameOver?: string;
  /** Last day each action finished (repeat actions give less). */
  lastDone: Record<string, number>;
  /** Vote deals per colleague: you owe them a Yes / they owe you a Yes. */
  deals: Record<string, { iOwe: number; theyOwe: number }>;
  /** This year's budget fight, from the proposal in April to the vote in June. */
  budget?: Budget;
  /** Ward projects funded and when they open. */
  projects: { id: string; opens: number; done: boolean }[];
  /** How every ward sees you (your own ward's job approval is stats.approval). */
  wardOpinion: Record<string, WardOpinion>;
  race?: Race;
  night?: Night;
  career: Career;
  /** Present once you are mayor. */
  cityHall?: CityHall;
}

export interface Budget {
  year: number;
  billUid: number;
  /** Mayor's proposed change in city spending, percent. */
  change: number;
  /** Ward projects written into the budget. */
  projects: string[];
  /** Projects you already fought for this year (win or lose). */
  tried: string[];
}

export interface WardProject {
  id: string;
  name: string;
  line: string;
  cost: number;
  approval: number;
  indicator?: { id: IndicatorId; delta: number };
}

/** How a ward sees the player: recognition 0..1, favorability -1..1. */
export interface WardOpinion {
  rec: number;
  fav: number;
}

export interface Candidate {
  id: string;
  name: string;
  party: Party;
  /** -1 left .. +1 right, used for party/ideology fit with each ward. */
  lean: number;
  player?: boolean;
  incumbent?: boolean;
  /** Opponents only; the player's come from GameState.wardOpinion. */
  rec: Record<string, number>;
  fav: Record<string, number>;
  funds: number;
  /** Short line for the field card. */
  blurb: string;
}

export type OfficeKind = 'council' | 'mayor';

export interface Race {
  office: OfficeKind;
  wards: string[];
  electionDay: number;
  debateDay?: number;
  candidates: Candidate[];
  polls: { day: number; shares: number[] }[];
  /** Get-out-the-vote tokens for election night. */
  tokens: number;
  /** Last campaign move per opponent, for the news feed. */
  log: { day: number; text: string }[];
}

export interface NightWard {
  id: string;
  /** True final shares per candidate (sum 1). */
  shares: number[];
  /** Step at which counting starts, and steps to finish. */
  start: number;
  length: number;
  /** Early-count skew per candidate that fades as the count fills. */
  skew: number[];
  turnout: number;
}

export interface Night {
  step: number;
  wards: NightWard[];
  tokens: number;
  /** Wards where you spent a token. */
  mobilized: string[];
}

export interface Career {
  office: OfficeKind;
  /** Set when a chapter ends (e.g. elected mayor) until the next chapter exists. */
  chapterDone?: string;
  history: { year: number; office: OfficeKind; result: 'won' | 'lost'; share: number }[];
  /** The mayor's seat: open or not, and whether you passed on it. */
  mayorRaceYear: number;
  declinedMayor?: boolean;
  /** Decided at the opening in January of the mayoral year. */
  mayorRetires?: boolean;
}

export type DeptId = 'police' | 'works' | 'parks' | 'housing' | 'econ';

export interface Appointee {
  id: string;
  name: string;
  /** 1..5. Shown to the player as stars, only roughly before hiring. */
  competence: number;
  /** 0..1: low loyalty leaks, quits or goes rogue. */
  loyalty: number;
  /** 0..1, hidden: chance-weight of a scandal. */
  scandal: number;
  since: number;
}

export interface Department {
  id: DeptId;
  /** $k per year. */
  funding: number;
  head?: Appointee;
}

export interface CityHall {
  depts: Record<DeptId, Department>;
  /** Property tax rate, mills (dollars per $1,000 of value). */
  taxRate: number;
  stateAid: number;
  /** Approval in each ward, 0..100. */
  approval: Record<string, number>;
  /** People who'd take a department job, per department. */
  candidates: Record<DeptId, Appointee[]>;
  /** Directives issued (id, day) — each only once. */
  directives: { id: string; day: number; struck?: boolean }[];
  /** Bills the council passed that wait for your signature or veto. */
  toSign: number[];
  vetoes: number;
  /** Your budget proposal for the coming fiscal year, if one is before the council. */
  proposal?: { funding: Record<DeptId, number>; taxRate: number; billUid: number; year: number };
  /** Budgets that failed (the city runs on last year's numbers). */
  budgetFailures: number;
  /** Yearly payments on money borrowed, $k. */
  debtService: number;
  /** Last day the fiscal-emergency alarm went off. */
  lastCrisis?: number;
}
