// Game state. `day` 0 is Fri 1 Jan 2027. The place itself lives in `city` (world/model).
import type { Card } from './card';
import type { World } from './wars';
import type { Contact, StaffState } from './staff';
import type { City, GroupId, IndicatorId, Party } from '../world/types';
import type { TrailPoint } from './insight';
import type { LobbyState, Offer } from './lobby';
import type { Gender, Skills } from './skills';

export type { Party } from '../world/types';
export type Seat = 'council' | 'mayor';
export type Vote = 'yes' | 'no' | 'abstain';

export interface Member {
  id: string;
  name: string;
  districtId: string;
  party: Party;
  econ: number;
  soc: number;
  /** -100..100, toward you. */
  rel: number;
  /** Votes this member casts: 1 on a council; a region's delegation in a legislature. */
  seats: number;
}

export type ProposalStatus = 'pending' | 'passed' | 'failed' | 'vetoed' | 'desk';

/** A change to one dial, on its way through the council. */
export interface Proposal {
  uid: number;
  leverId: string;
  from: number;
  to: number;
  /** 'player', 'mayor' (the sitting mayor when you are on the council) or a member id. */
  sponsor: string;
  introduced: number;
  voteDay: number;
  status: ProposalStatus;
  lobby: Record<string, number>;
  noise: Record<string, number>;
  playerVote?: Vote;
  result?: { yes: number; no: number; votes: Record<string, Vote> };
  /** A bill of several pieces, voted on as one (the first piece is also `leverId`). */
  clauses?: { leverId: string; from: number; to: number }[];
  /** A bill's own name. */
  title?: string;
  /** Released to the press as well as to the council: public opinion weighs on the vote. */
  public?: boolean;
  /** When a passed bill takes effect (a week after the vote). */
  effective?: number;
  /** Put in force (bills take effect a week after they pass). */
  done?: boolean;
  /** The residents the bill was written for. */
  targets?: Target[];
  /** Last day you made the case for it in the media. */
  pitched?: number;
  /** What the latest estimates say it will really cost, against the first estimate (1 = as estimated). */
  costX?: number;
  /** How many times the estimate has been revised while it was studied. */
  revisions?: number;
}

/** One piece of a bill being written. */
export interface Clause {
  leverId: string;
  to: number;
}

/**
 * The residents a bill is aimed at: everyone who matches every breakdown chosen (any of the
 * segments listed under it), in the districts listed (all if none).
 */
export interface Target {
  belief?: string[];
  edu?: string[];
  family?: string[];
  income?: string[];
  home?: string[];
  ability?: string[];
  districts?: string[];
}

/** A bill in the works, before it goes to the council. */
export interface Bill {
  uid: number;
  title: string;
  clauses: Clause[];
  targets: Target[];
  /** Drafting started on this day. */
  started?: number;
  /** The draft is ready on this day. */
  ready?: number;
}

export interface Request {
  id: number;
  group?: GroupId;
  memberId?: string;
  /** Who is asking, when it is not simply the group or the member: a mayor, a governor. */
  who?: string;
  leverId: string;
  from: number;
  to: number;
  day: number;
  deadline: number;
}

export interface Message {
  id: number;
  day: number;
  title: string;
  line: string;
  body?: string;
  kind: 'info' | 'vote' | 'event' | 'action' | 'summary' | 'result' | 'request';
  read: boolean;
  /** What changed because of this, shown as before → after rows. */
  impact?: Impact[];
  /** Where in the game this happened, for a link from the message. */
  go?: import('./briefing').Go;
}

/** A deal with a lawmaker: how many votes each side owes, and on which bills. */
export interface Deal {
  iOwe: number;
  theyOwe: number;
  /** The bill they will vote for: yours. Without it, your next proposal. */
  mine?: { leverId: string; to: number };
  /** The bill you will vote for: theirs. Without it, their next proposal. */
  theirs?: { leverId: string; to: number };
  day?: number;
}

/** One measurable consequence of something you did. */
export interface Impact {
  label: string;
  before?: string;
  after: string;
  tone: 'up' | 'down' | 'flat';
}

export interface ActionDef {
  id: string;
  name: string;
  line: string;
  /** How much of the calendar it takes: three slots to a day (morning, afternoon, evening). */
  slots: number;
  energy: number;
  pc: number;
  funds: number;
  seat: Seat | 'any';
  group: 'Campaign' | 'Your district' | 'The city' | 'Council' | 'People' | 'Yourself';
  target?: 'member' | 'memberProposal' | 'district' | 'meet';
  campaign?: boolean;
  special?: 'declare';
}

export interface ScheduledAction {
  defId: string;
  /** The first slot it takes: day × 3 + part of the day (0 morning, 1 afternoon, 2 evening). */
  slot: number;
  /** Slots in a row. Background work takes none. */
  slots: number;
  /** Staff work that runs on its own and takes none of your time: a bill being drafted. */
  background?: boolean;
  /** Lobbying: push toward No instead of Yes. */
  against?: boolean;
  /** Lobbying: campaign money put behind the push, in war-chest units. */
  spend?: number;
  /** A meeting: who with (an id from meetTargets). */
  targetId?: string;
  memberId?: string;
  uid?: number;
  districtId?: string;
  leverId?: string;
  to?: number;
  /** A campaign move you designed (plays.ts), and what it costs: it replaces the action's fixed price. */
  play?: import('./plays').PlayDesign;
  cost?: { funds: number; energy: number; pc: number };
}

/** What an event option does. */
export interface Fx {
  /** Your record with groups ('all' for everyone). */
  groups?: Partial<Record<GroupId | 'all', number>>;
  rec?: number;
  pc?: number;
  energy?: number;
  funds?: number;
  integrity?: number;
  /** Your record with the group involved (protests, requests). */
  who?: number;
  /** Relationship with the council member involved, or with every member. */
  rel?: number;
  council?: number;
  deal?: boolean;
  /** Lasting nudge to indicators (they drift back toward their targets). */
  ind?: Partial<Record<IndicatorId, number>>;
  /** One-off cost to the treasury, $ per resident. */
  cost?: number;
  anger?: number;
  special?: 'emTax' | 'emCut' | 'borrow' | 'trim' | 'raise';
  /** Story arcs: the next stage, chosen from how things stand when it comes due. */
  next?: { inDays: number; pick: (s: GameState) => string };
  /** Story arcs: change the biggest project being built (e: how well it will work, delay: days). */
  works?: { e?: number; delay?: number };
  /** Story arcs: the arc ends here, with this outcome. */
  arcEnd?: string;
  /** About one of your appointees: let them go, or change how loyal they are. */
  fire?: boolean;
  loyalty?: number;
  followUp?: { eventId: string; inDays: number };
  /** A push to the business cycle (states and the nation), and direct nudges to headline numbers. */
  cycle?: number;
  macro?: Record<string, number>;
}

export interface EventDef {
  id: string;
  title: string;
  headline: string;
  line: string;
  weight: number;
  seat: Seat | 'any';
  /** Which level it belongs to: towns and cities (default), states, the nation, states and nation, or all. */
  level?: 'local' | 'state' | 'nation' | 'upper' | 'any';
  /** Only in places with one of these tags. */
  tags?: string[];
  chainOnly?: boolean;
  /** The story arc it belongs to (src/data/arcs.ts). */
  arc?: string;
  member?: boolean;
  /** Hits the place the moment it happens, whatever you choose. */
  shock?: Partial<Record<IndicatorId, number>>;
  /** Hits the business cycle the moment it happens: a slump is negative. */
  cycle?: number;
  options: { label: string; line: string; fx: Fx }[];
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
  | { kind: 'meeting'; uids: number[] }
  | { kind: 'event'; eventId: string; memberId?: string; group?: GroupId; post?: PostId }
  | { kind: 'sign'; uid: number }
  | { kind: 'opening' }
  | { kind: 'debate' }
  | { kind: 'night' }
  | { kind: 'offer'; offerId: number }
  | { kind: 'crisis'; crisisId: string }
  | { kind: 'works'; workId: number; problem: 'cost' | 'delay' | 'neighbors' }
  | { kind: 'notice'; eyebrow: string; headline: string; line: string; tone?: 'good' | 'bad' };

export interface Politics {
  /** Your record with each group: how they judged your decisions. Fades over a year. */
  record: Record<GroupId, number>;
  approval: Record<GroupId, number>;
  /** Council anger at being bypassed, 0..100. */
  anger: number;
  warned: boolean;
  censured: boolean;
  removalDay?: number;
  lowDays: number;
  recallDay?: number;
  lastProtest: number;
  lastFiscal: number;
  decrees: number;
  vetoes: number;
  requests: Request[];
  nextRequest: number;
  /** Nation: how many debt milestones have been passed. */
  debtStep?: number;
  /** The days of your decrees: lawmakers count the recent ones. */
  decreeDays?: number[];
  /** Fiscal emergencies (or, for the nation, debt-ceiling fights) on your watch. */
  emergencies?: number;
  /** Emergency loans taken. Lenders stop answering after the second. */
  loans?: number;
  /** Decrees a court may strike down. */
  suits: { day: number; leverId: string; back: number }[];
}

export interface Candidate {
  id: string;
  name: string;
  party: Party;
  lean: number;
  player?: boolean;
  incumbent?: boolean;
  rec: Record<string, number>;
  fav: Record<string, number>;
  funds: number;
  blurb: string;
  /** How they campaign (rivalry.ts). */
  style?: import('./rivalry').RivalStyle;
  /** Attacks they have taken, by who made them ('you' for the player). */
  grudge?: Record<string, number>;
  /** Volunteers working for them, and who has endorsed them. */
  volunteers?: number;
  backers?: string[];
}

export interface Race {
  office: Seat;
  /** TV buys you have made in this race; each new one is worth a little less. */
  ads?: number;
  /** The place this race is for (your own, or the state when you run for governor). */
  placeId: string;
  districts: string[];
  electionDay: number;
  debateDay?: number;
  candidates: Candidate[];
  /** Decided by electoral votes, state by state. */
  ec?: boolean;
  polls: { day: number; shares: number[] }[];
  tokens: number;
  log: { day: number; text: string }[];
  /** Volunteers working for you, and who has endorsed you, passed or turned against you. */
  volunteers?: number;
  backers?: Record<string, 'backing' | 'against' | 'declined'>;
  /** Lobbies you reached out to this race: they improved their offer, or walked away. */
  talks?: Record<string, 'better' | 'walked'>;
  /** Ad campaigns on the air: what runs, days left, its luck and what it has moved so far (plays.ts). */
  running?: { design: Extract<import('./plays').PlayDesign, { kind: 'ad' }>; days: number; left: number; luck: number; moved: Record<string, number>; forecast: Record<string, number> }[];
  /** Weeks of ads bought so far, by medium: each new week in the same medium is worth a little less. */
  adWeeks?: Partial<Record<import('./plays').Media, number>>;
  /** Get-out-the-vote drives so far, by district. */
  gotv?: Record<string, number>;
  /** Debate preparation done for the next debate, 0 to 3. */
  prep?: number;
  debates?: import('./plays').Debate[];
  /** The debate on stage right now: how much it matters and how prepared you are. */
  debateNow?: { weight: number; prep: number };
  /** 1.10: your party's primary in a race for a bigger office. */
  primary?: { day: number; rival: string; party: 'D' | 'R'; result?: 'won' | 'lost' };
  /** Stakeholders you met this race: how much warmer they are to endorsing you, and how often you met. */
  warm?: Record<string, number>;
  met?: Record<string, number>;
}

export interface NightDistrict {
  id: string;
  shares: number[];
  start: number;
  length: number;
  skew: number[];
  turnout: number;
}

export interface Night {
  step: number;
  districts: NightDistrict[];
  tokens: number;
  mobilized: string[];
}

export interface Career {
  history: { year: number; office: Seat; result: 'won' | 'lost'; share: number; ev?: number; title?: string }[];
  /** Where things stood when you took your current office. */
  base?: { day: number; ind: Record<IndicatorId, number>; price: number; reserve: number; debt: number; macro?: Record<string, number> };
  /** The office you hold, year by year: where the headline numbers stood each 1 January. */
  years?: { year: number; macro: Record<string, number>; approval: number; debt: number }[];
  /** Offices you have left, and how each was judged. */
  record: OfficeRecord[];
  /** The year of the next higher office you could run for, and the place it governs. */
  mayorYear: number;
  target: string;
  mayorRetires?: boolean;
  /** Set to the place you will govern when you have won and wait for 1 January. */
  elect?: string;
}

export type PostId = 'safety' | 'health' | 'works' | 'education' | 'economy' | 'world';

export interface Appointee {
  id: string;
  name: string;
  /** 1..5. Before hiring you only see a range. */
  competence: number;
  /** 0..1: low loyalty walks out. */
  loyalty: number;
  /** 0..1, hidden: how likely a scandal is. */
  scandal: number;
  since: number;
}

export interface Team {
  posts: Partial<Record<PostId, Appointee>>;
  shortlist: Partial<Record<PostId, Appointee[]>>;
}

export interface OfficeRecord {
  title: string;
  from: number;
  to: number;
  approval: number;
  score: number;
  grade: string;
}

export interface GameState {
  spotlight?: import('./spotlight').Spotlight;
  quarterlyStory?: { quarter: number; outcome: string };
  version: 2;
  /** Counts every change the player's screen commits; a change made from an out-of-date screen is refused. */
  rev?: number;
  seed: number;
  day: number;
  placeId: string;
  seat: Seat;
  player: { name: string; party: Party; districtId: string; /** Your age on the first day. */ age?: number; gender?: Gender; profile?: string; skills?: Skills };
  stats: Stats;
  city: City;
  members: Member[];
  proposals: Proposal[];
  /** Your bills still being put together or drafted. */
  bills?: Bill[];
  /** Overruns still to come to light: a measure that turns out to cost more (or less) to run than planned. */
  overruns?: { key: string; name: string; day: number; x: number }[];
  nextUid: number;
  politics: Politics;
  /** How well each district knows and likes you, for campaigns. */
  opinion: Record<string, { rec: number; fav: number }>;
  deals: Record<string, Deal>;
  inbox: Message[];
  /** Everything booked on your calendar, soonest first. */
  schedule: ScheduledAction[];
  chains: { day: number; eventId: string; /** An arc's next stage, picked when due: 'eventId#option'. */ from?: string }[];
  /** Story arcs, by id: where each stands, who is in it, how it ended. */
  arcs?: Record<string, ArcState>;
  /** D01: what you did and where, and the places you used to govern. */
  chronicle?: import('./chronicle').Chron[];
  former?: import('./chronicle').Former[];
  /** How the career ended, when it did: an election lost, or removal (no way back). */
  lostBy?: 'election' | 'removal' | 'limit';
  /** F02: what your staff may do with your week without asking. */
  mandate?: import('./delegate').Mandate;
  /** Comebacks made so far. */
  comebacks?: number;
  /** Careers this one has opened for the next (see unlocks.ts); copied to the device's list. */
  unlocked?: string[];
  /** Difficulty, chosen at the start (B01). Missing means Standard. */
  mode?: import('./modes').Mode;
  pending?: Pending;
  /** Things waiting behind the current decision. */
  waiting: Pending[];
  stopReason?: string;
  history: { day: number; approval: number }[];
  term: { start: number; electionDay: number; number: number };
  lastDone: Record<string, number>;
  /** The day each event last came up, so the same one does not come round again for most of a year. */
  eventLast?: Record<string, number>;
  race?: Race;
  night?: Night;
  career: Career;
  /** Your appointees, when you hold executive office. */
  team?: Team;
  gameOver?: string;
  /** What each interest group thinks of you. */
  lobbies?: Record<string, LobbyState>;
  /** Deals on the table, and the ones you took. */
  offers?: Offer[];
  /** Where everything stood at the start of each month. */
  trail?: TrailPoint[];
  /** A course you are taking: one session each weekday in its part of the day. */
  training?: { id: string; left: number; start: number; end: number };
  /** Your record area by area, and what it is worth with each group of voters. */
  card?: Card;
  cardMood?: Record<GroupId, number>;
  /** Stories already told about the headline numbers (a recession under way, a pension warning), by the day they began. */
  flags?: Record<string, number>;
  creditGrade?: string;
  creditScore?: number;
  /** President only: wars under way, wars past, and when the next crisis is due. */
  world?: World;
  /** The people you hired and pay yourself, and the jobs you have advertised. */
  staff?: StaffState;
  /** People from offices you have left, whom you could bring onto your staff. */
  contacts?: Contact[];
  nextLobby?: number;
  /** The first-steps guide: steps the player has done that the state cannot show by itself, or `off` once dismissed. */
  guide?: { done: string[]; off?: boolean };
  /** Rivals you have faced, and what they remember. */
  foes?: import('./rivalry').Foe[];
  /** Promises for this term. */
  pledges?: import('./pledges').Pledge[];
  /** The platform you ran on: the program you are judged on this term, and the one you are campaigning on for the next. */
  program?: import('./program').Program;
  platform?: import('./program').Platform;
  /** Holding no office: campaigning for one, from the start of a career or after resigning to run full time. */
  candidate?: { resigned?: string };
  /** Pledges to lobbies made on the trail, and the one memory all lobbies share of whether you keep them (0..100). */
  lobbyPledges?: import('./backing').LobbyPledge[];
  lobbyTrust?: number;
  /** 1.10: connections in your party, 0..100; when you last did each kind of party work; when you joined. */
  partyTies?: number;
  partyDone?: Partial<Record<import('./party').PartyAct, number>>;
  partyStart?: number;
}

export interface ArcState {
  stage: string;
  names: Record<string, string>;
  started: number;
  ended?: number;
  outcome?: string;
}
