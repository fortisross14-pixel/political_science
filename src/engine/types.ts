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
}

export interface ScheduledAction {
  defId: string;
  start: number;
  end: number;
  memberId?: string;
  billUid?: number;
  ideaId?: string;
  projectId?: string;
}

export interface EventOption {
  label: string;
  line: string;
  effects: Partial<Stats> & { relationship?: number; deal?: boolean; followUp?: { eventId: string; inDays: number } };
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
  | { kind: 'event'; eventId: string; memberId?: string }
  | { kind: 'election' };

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
