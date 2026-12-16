import { earnSpotlight } from './spotlight';
// The game loop: the daily clock, the council, decrees, the council's and the people's patience,
// requests, events and actions. The place itself is simulated in world/model.
import { actionDef } from '../data/actions';
import { EVENT_COST, EVENTS, eventDef } from '../data/events';
import { GROUP_IDS, GROUPS } from '../world/groups';
import { isPlan, leverDef, leversOf, parsePlan, stepKey, unavailable } from '../world/levers';
import { designNow, isChange, OFF, parseChange } from '../world/designs';
import { driftPeople } from '../world/people';
import { forecastChange, IMPACT, settleImpact, snapshot as districtSnap, type Forecast } from './impact';
import { budgetTick, costlyPieces, settleCosts } from './budgetRisk';
import { applyDesign, applyPlan, bondRate, capitalOf, carry, clamp, debtRatio, districtShares, driversOf, finances, groupIdeal, lockOf, newCity, shares, tickCity, touch } from '../world/model';
import { percentiles } from '../world/rivals';
import { bodyName, cap, hallName, isNation, isState, memberTitle, nationPlace, placeDef, statePlace, theBody, tierOf } from '../world/places';
import { askLabel, chamber, changeLabel, councilForecast, memberChance, possibleMoves, support, type Support } from '../world/politics';
import type { GroupId, IndicatorId, Lever, Party, PlaceDef } from '../world/types';
import { dayOf, electionDay, formatDay, isMeetingDay, nextMeeting, slotDay, slotOf, weekday, ymd } from './calendar';
import {
  CAMPAIGN, canDeclare, tooYoung, declareForMayor, decided, districtName, filingDeadline, finishCampaignAction, openingDay, opponentsAct, pollNow,
  raceIntention, startCouncilRace, startFirstRace, startMayorRace, startMayorReelection, startNight, winChance,
} from './campaign';
import {
  addRecord, decayOpinion, districtApproval, electorate, finish, gain, message, notice, nudgeFav, nudgeRec, placeOf, push, recognizeAll,
  syncApproval, syncRecognition, fundsLabel, fundsScale, dollars } from './core';
import { closeOffice, officeTitle, setBaseline } from './legacy';
import { monthlyInsight, trailPoint } from './insight';
import { PARTY, partyMonth, runPrimary } from './party';
import { approach, hearProposal, lobbiesOnChange, lobbyDay, wantsOf } from './lobby';
import { appealMult, courseGain, courtShield, craftOf, fundraiseMult, learnedImpact, lobbyMult, marked, ownSkill, practiceFrom, practicePolicy, profileOf, raiseSkill, rankFor, SKILL_MAX, skillLabel, skillName, stageMult, startSkills, trainingDef, type Gender, type Skills } from './skills';
import { actionEndDay, booked, bookingAt, CALENDAR, LOBBY, nextFreeSlot, slotBlock, slotError, slotsUsedOn } from './schedule';
import { makeRng, pick, weighted, type Rng } from './rng';
import { applyTeamFx, newTeam, postTitle, teamExtra, tickTeam } from './team';
import { rememberColleagues, tickStaff } from './staffing';
import { tickWorld } from './wars';
import { noteEnacted, noteFailed, noteProposed, noteSigned, noteVote, refreshCard } from './card';
import { finishPlan, finishSetup, tickWorks } from './works';
import { beginProgram, boostOf, judgeProgram, noteActed } from './program';
import { checkPledges, focusOf, judgeLobbyPledges, volunteerWeek } from './backing';
import { debateToday, PLAY_DEF, playCost, playRuleError, RAISES, runPlay, tickPlays, type PlayDesign } from './plays';
import { watchNumbers } from './numbers';
import { closePledges, judgePledges, noteTaxChange } from './pledges';
import { modeOf, type Mode } from './modes';
import { carriedRecord, checkFormer, chronicle, leavePlace } from './chronicle';
import { MISSION_DAYS, MISSIONS } from '../data/missions';
import { actOnMandate } from './delegate';
import { activeArc, afterArcChoice, arcNames, chainEvent, startArc } from './arcs';
import type { Bill, Deal, Fx, GameState, Impact, Member, PostId, Proposal, Request, ScheduledAction, Seat, Target, Vote } from './types';

export const TUNING = {
  eventChance: 0.06,
  pcPerDay: 0.35,
  energyPerDay: 1.5,
  maxDays: 400,
  proposeCost: 8,
  /** How much of the public's reaction lands on you just for putting a change forward. */
  proposeCredit: 0.12,
  decreeCost: 15,
  churnPerStep: 0.6,
  /** A decree angers lawmakers by decreeBase, plus decreeOpposed if they would all have voted no, times decreePurse for taxes and budgets, plus decreeHabit for each decree in the last year. */
  decreeBase: 10,
  decreeOpposed: 12,
  decreePurse: 1.4,
  decreeHabit: 5,
  vetoAnger: 4,
  /** The same event does not return for this many days. */
  eventCooldown: 300,
  /** Yearly payment on emergency bonds, as a share of what was borrowed. */
  bondRate: 0.11,
  /** What sitting out a vote costs a legislator at home. */
  abstain: 0.8,
  /** Each week the country borrows past nationDeficit, prices cost the president this much with everyone, per point of revenue. */
  prices: 3,
  /** The yearly deficit, as a share of revenue, the country can run before the economy pays for it. */
  nationDeficit: 0.34,
  /** What an emergency costs you with everyone, whatever you choose. */
  fiscalBlame: 2,
  angerWarn: 40,
  angerCensure: 60,
  angerRemoval: 80,
};

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

// ---------- setup ----------

/** One member per district. In a legislature each region sends a delegation; if you sit in it, you hold one of its seats. */
function makeMembers(place: PlaceDef, state: GameState, rng: Rng, mine?: string): Member[] {
  if (place.caucuses) {
    // Congress: six caucuses. If you sit in it, your seat comes out of your own party's mainstream.
    const home = mine ? (state.player.party === 'D' ? 'c-dem' : state.player.party === 'R' ? 'c-gop' : 'c-solvers') : '';
    return place.caucuses.map((c) => ({
      id: `m-${c.id}`, name: c.member, districtId: c.id, party: c.party ?? 'I',
      econ: clamp((c.econ ?? 0) + (rng.next() - 0.5) * 0.2, -1, 1), soc: clamp((c.soc ?? 0) + (rng.next() - 0.5) * 0.2, -1, 1),
      rel: c.party === state.player.party ? 15 : c.party === 'I' ? 5 : -8, seats: (c.seats ?? 1) - (c.id === home ? 1 : 0),
    }));
  }
  return place.districts.filter((d) => !(d.id === mine && !d.seats)).map((d) => makeMember(place, state, rng, d.id, d.id === mine ? -1 : 0));
}

function makeMember(place: PlaceDef, state: GameState, rng: Rng, districtId: string, adjust = 0): Member {
  const d = place.districts.find((x) => x.id === districtId)!;
  const sh = districtShares(place, state.city, d.id);
  let econ = 0;
  let soc = 0;
  for (const g of GROUP_IDS) {
    const ideal = groupIdeal(place, g);
    econ += sh[g] * ideal.econ;
    soc += sh[g] * ideal.soc;
  }
  const tilt = 0.8 * (d.tilt ?? 0);
  econ = clamp(econ * 1.6 + tilt + (rng.next() - 0.5) * 0.5, -1, 1);
  soc = clamp(soc * 1.6 + tilt + (rng.next() - 0.5) * 0.5, -1, 1);
  const x = (econ + soc) / 2;
  const party: Party = Math.abs(x) < 0.04 ? 'I' : x < 0 ? 'D' : 'R';
  return { id: `m-${d.id}`, name: d.member, districtId: d.id, party, econ, soc, rel: party === state.player.party ? 15 : -5, seats: Math.max(1, (d.seats ?? 1) + adjust) };
}

const cycle = (first: number, from: number) => first + 4 * Math.max(0, Math.ceil((from - first) / 4));

/** The year of your own next election. Legislators' and executives' years alternate at every level. */
export function ownElection(place: PlaceDef, seat: Seat, from: number): number {
  const exec = { local: 2028, state: 2030, nation: 2028 }[tierOf(place)];
  return cycle(seat === 'mayor' ? exec : exec === 2028 ? 2030 : 2028, from);
}

/** The next office up, and the year it is on the ballot. A president has nowhere higher to go. */
export function nextOffice(place: PlaceDef, seat: Seat, from: number): { target: string; year: number } {
  const tier = tierOf(place);
  if (seat === 'council') return { target: place.id, year: cycle({ local: 2028, state: 2030, nation: 2028 }[tier], from) };
  if (tier === 'local') return { target: statePlace(place.state).id, year: cycle(2030, from) };
  if (tier === 'state') return { target: nationPlace().id, year: cycle(2028, from) };
  return { target: '', year: 9999 };
}

export interface NewGame {
  name: string;
  party: Party;
  placeId: string;
  districtId: string;
  seat: Seat;
  seed?: number;
  age?: number;
  gender?: Gender;
  /** Your background; without one every skill starts ordinary. */
  profile?: string;
  skills?: Skills;
  mode?: Mode;
  /** The first day, if not 1 January 2027 (a comeback). Must be a 1 January. */
  startDay?: number;
  /** Start with no office, running for a seat on the council in your district. */
  candidate?: boolean;
}

export function newGame(o: NewGame): GameState {
  const place = placeDef(o.placeId);
  const city = newCity(place);
  const seed = o.seed ?? Date.now() % 2 ** 31;
  const cand = !!o.candidate && o.seat === 'council';
  const mayor = o.seat === 'mayor';
  // A career starts on 1 January 2027; a comeback starts later (startDay, always a 1 January).
  // A first run for the council starts on 1 July of the year the seat is on the ballot.
  const d0 = cand ? dayOf(ownElection(place, 'council', ymd(o.startDay ?? 0).y), 6, 1) : (o.startDay ?? 0);
  const y0 = ymd(d0).y;
  const next = nextOffice(place, o.seat, y0);
  const prof = profileOf(o.profile);
  const state: GameState = {
    version: 2, seed, day: d0, placeId: o.placeId, seat: o.seat,
    ...(o.mode && o.mode !== 'standard' ? { mode: o.mode } : {}),
    // Without a character sheet you are ordinary for whatever office you hold, and stay so.
    player: marked({ name: o.name, party: o.party, districtId: o.districtId, age: o.age ?? 40, gender: o.gender, profile: o.profile, skills: o.skills ? startSkills(o.skills, rankFor(place.level, mayor)) : undefined }),
    stats: { approval: 50, recognition: 0, pc: clamp(40 + (prof?.pc ?? 0), 0, 100), energy: 80, funds: Math.round(2000 * (prof?.funds ?? 1)), integrity: clamp(70 + (prof?.integrity ?? 0), 0, 100) },
    city, members: [], proposals: [], nextUid: 1,
    politics: {
      record: Object.fromEntries(GROUP_IDS.map((g) => [g, 0])) as Record<GroupId, number>,
      approval: Object.fromEntries(GROUP_IDS.map((g) => [g, mayor ? city.mood[g] + 4 : 52])) as Record<GroupId, number>,
      anger: 0, warned: false, censured: false, lowDays: 0, lastProtest: -999, lastFiscal: -999, decrees: 0, vetoes: 0,
      requests: [], nextRequest: d0 + 6, suits: [], decreeDays: [], loans: 0,
    },
    opinion: Object.fromEntries(place.districts.map((d) => [d.id, mayor ? { rec: 0.75, fav: 0.1 } : d.id === o.districtId ? (cand ? { rec: 0.22, fav: 0.05 } : { rec: 0.6, fav: 0.15 }) : { rec: cand ? 0.03 : 0.06, fav: 0 }])),
    deals: {}, inbox: [], schedule: [], chains: [], waiting: [], history: [], lastDone: {}, eventLast: {},
    // Legislators' and executives' elections alternate, so a run for the next office never costs you your seat.
    term: { start: d0, electionDay: electionDay(ownElection(place, o.seat, y0)), number: 1 },
    career: { history: [], record: [], mayorYear: next.year, target: next.target },
    lobbies: {}, offers: [], trail: [], nextLobby: d0 + 20, staff: { hired: [], openings: [] },
  };
  if (prof?.recognition) for (const d of place.districts) state.opinion[d.id]!.rec = clamp(state.opinion[d.id]!.rec + prof.recognition, 0, 1);
  city.rank0 = percentiles(place, city, d0);
  const rng = makeRng(seed);
  if (cand) state.candidate = {};
  state.members = makeMembers(place, state, rng, mayor || cand ? undefined : o.districtId);
  if (mayor) state.team = newTeam(place, rng, d0);
  setBaseline(state);
  syncApproval(state);
  syncRecognition(state);
  state.history.push({ day: d0, approval: state.stats.approval });
  state.trail!.push(trailPoint(state));
  const first = nextMeeting(d0 - 1);
  if (cand) {
    startFirstRace(state, rng);
    chronicle(state, 'office', `Ran for ${theBody(place)} of ${place.name}`, 'good');
    state.seed = rng.seed();
    return state;
  }
  if (mayor) {
    message(state, {
      title: `Sworn in as ${place.title.toLowerCase()} of ${place.name}`,
      line: place.tension,
      body:
        `Open ${cap(hallName(place)).replace(/^The /, '')} and pick an area to see its history, its rank and every measure you own. Pick an option to see who supports it and what it should do, then send it to ${theBody(place)} or decree it. ` +
        'Press Continue (or Space) to let the days pass. A place that works needs few changes; every change costs a little goodwill.',
      kind: 'info',
    });
  } else {
    aiPropose(state, rng, 'mayor', first, true);
    aiPropose(state, rng, pick(rng, state.members).id, nextMeeting(first), true);
    message(state, {
      title: `Sworn in for ${districtName(state, o.districtId)}`,
      line: `You sit in ${theBody(place)} of ${place.name}. First session: ${formatDay(first, false)}.`,
      body:
        `Press Continue (or Space) to let the days pass. When ${theBody(place)} meets you vote on changes to the measures in ${cap(hallName(place)).replace(/^The /, '')}; the people you represent judge every vote. ` +
        `You can sponsor a change yourself: open an area there and pick an option. The ${place.title.toLowerCase()}’s office is up in November ${state.career.mayorYear}.`,
      kind: 'info',
    });
  }
  queueMissions(state);
  chronicle(state, 'office', mayor ? `Took office as ${place.title.toLowerCase()} of ${place.name}` : `Took a seat in ${theBody(place)} of ${place.name}`, 'good');
  state.seed = rng.seed();
  if (state.player.party !== 'I') { state.partyTies = cand ? PARTY.start.candidate : PARTY.start.official; state.partyStart = state.day; }
  return state;
}

// ---------- helpers ----------

export function member(state: GameState, id: string): Member {
  const m = state.members.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown member ${id}`);
  return m;
}

export function sponsorName(state: GameState, sponsor: string): string {
  if (sponsor === 'mayor') return placeOf(state).mayor.name;
  if (sponsor === 'player') return 'You';
  return state.members.find((m) => m.id === sponsor)?.name ?? 'A former member';
}

/** "Council Member Ruiz" in a town; state senators already carry their title. */
export const memberLabel = (state: GameState, m: Member) => (isState(placeOf(state)) ? m.name : `${memberTitle(placeOf(state))} ${m.name}`);

/** Who is asking: a group, a member, or a mayor or governor speaking for their place. */
export function requestWho(state: GameState, r: Request): string {
  if (r.group) return GROUPS[r.group].name;
  if (r.who) return r.who;
  const m = state.members.find((x) => x.id === r.memberId);
  return m ? memberLabel(state, m) : 'A former member';
}

export const proposalTitle = (p: Proposal) => p.title ?? changeLabel(p.leverId, p.from, p.to);

/** The pieces of a proposal: one change, or every piece of a bill. */
export const piecesOf = (p: Proposal) => p.clauses ?? [{ leverId: p.leverId, from: p.from, to: p.to }];

/** Every change before the council, on a desk, or passed and waiting to take effect. */
export function livePieces(state: GameState): string[] {
  return state.proposals
    .filter((p) => p.status === 'pending' || p.status === 'desk' || (p.status === 'passed' && p.effective !== undefined && !p.done))
    .flatMap((p) => piecesOf(p).map((k) => k.leverId));
}
export const pendingProposals = (state: GameState) => state.proposals.filter((p) => p.status === 'pending').sort((a, b) => a.voteDay - b.voteDay);

export function reelectionChance(state: GameState): number {
  if (state.race) return winChance(state, state.race);
  return sigmoid((state.stats.approval - 50) / 4.5);
}

const boostViews = (v: Record<string, number>, k: number) => (k === 1 ? v : Object.fromEntries(Object.entries(v).map(([g, x]) => [g, x > 0 ? x * k : x])));
const scaleViews = (sup: Support, k: number) => Object.fromEntries(GROUP_IDS.map((g) => [g, clamp(sup.views[g], -8, 8) * k * IMPACT]));

// ---------- changing policy ----------

function introduce(state: GameState, rng: Rng, leverId: string, to: number, sponsor: string, voteDay: number): Proposal {
  const noise: Record<string, number> = {};
  for (const m of state.members) noise[m.id] = (rng.next() - 0.5) * 1.0;
  const p: Proposal = { uid: state.nextUid++, leverId, from: state.city.settings[leverId] ?? leverDef(leverId).def, to, sponsor, introduced: state.day, voteDay, status: 'pending', lobby: {}, noise };
  state.proposals.push(p);
  return p;
}

/** Has this piece been overtaken since it was written (the policy no longer stands where it did)? */
function isStale(state: GameState, leverId: string, from: number): boolean {
  const pl = leverDef(leverId);
  return pl.plan ? pl.plan.steps.some((x) => (state.city.settings[stepKey(pl.plan!, placeOf(state), x.d)] ?? 0) !== x.from)
    : pl.change ? designNow(leverDef(pl.change.base), state.city.settings, state.city.designs) !== pl.change.from
    : (state.city.settings[leverId] ?? pl.def) !== from;
}

/** How the public takes a bill as a whole: every piece's reaction added up. */
export function bundleSupport(state: GameState, pieces: { leverId: string; to: number }[]): Support {
  const place = placeOf(state);
  const all = pieces.map((k) => support(place, state.city, k.leverId, k.to));
  const views = Object.fromEntries(GROUP_IDS.map((g) => [g, all.reduce((a, x) => a + x.views[g], 0)])) as Record<GroupId, number>;
  const byGroup = Object.fromEntries(GROUP_IDS.map((g) => [g, 1 / (1 + Math.exp(-views[g] / 2.5))])) as Record<GroupId, number>;
  const sh = shares(place, state.city);
  return { views, byGroup, money: all.reduce((a, x) => a + x.money, 0), people: GROUP_IDS.reduce((a, g) => a + sh[g] * byGroup[g], 0), out: all[0]!.out };
}

// ---------- bills: written, drafted, released, studied, voted, in force ----------

/** The most pieces one bill can carry. */
export const BILL_MAX = 8;

/** Days of drafting a bill needs: two weeks for one plain change, up to three months for a big one. */
export function draftDays(pieces: { leverId: string }[]): number {
  let d = 8;
  for (const k of pieces) {
    const l = leverDef(k.leverId);
    d += l.plan || l.months ? 18 : l.change ? 10 : 6;
  }
  return Math.max(14, Math.min(90, d));
}

/** The days of a bill's road once it is released today: two weeks of study, on the agenda the week before the vote. */
export function billSchedule(day: number) {
  const vote = nextMeeting(day + 14 + 6 - 1);
  return { studyUntil: day + 14, agenda: vote - 6, vote, effective: vote + 7 };
}

/** Where one of your bills stands. */
export function billStage(state: GameState, b: Bill): 'open' | 'drafting' | 'ready' {
  if (b.ready === undefined) return 'open';
  return state.day < b.ready ? 'drafting' : 'ready';
}

/** Where a bill before the council stands. */
export function proposalStage(state: GameState, p: Proposal): 'study' | 'agenda' | 'vote' | 'waiting' | 'law' | 'failed' {
  if (p.status === 'failed' || p.status === 'vetoed') return 'failed';
  if (p.status === 'passed') return p.effective !== undefined && !p.done ? 'waiting' : 'law';
  if (p.status === 'desk') return 'vote';
  if (state.day >= p.voteDay) return 'vote';
  return state.day >= p.voteDay - 6 ? 'agenda' : 'study';
}

const billOf = (state: GameState, uid: number) => state.bills?.find((b) => b.uid === uid);

/** Start a new bill (empty). */
export function newBill(prev: GameState, title?: string): GameState {
  const state = structuredClone(prev);
  const uid = state.nextUid++;
  (state.bills ??= []).push({ uid, title: title?.trim() || `Bill ${(state.bills.length + 1)}`, clauses: [], targets: [] });
  return state;
}

/** Why a piece cannot go into a bill, if it cannot. */
export function clauseError(state: GameState, b: Bill | undefined, leverId: string, to: number): string | undefined {
  if (!b) return 'No such bill';
  if (b.ready !== undefined) return 'Drafting has started: no more pieces';
  const err = changeError({ ...state, pending: undefined }, leverId, to);
  if (err) return err;
  const base = (id: string) => (isChange(id) ? parseChange(id).base : isPlan(id) ? parsePlan(id).base : id);
  if (!b.clauses.some((k) => base(k.leverId) === base(leverId)) && b.clauses.length >= BILL_MAX) return `A bill holds at most ${BILL_MAX} pieces`;
  return undefined;
}

/** Put a piece into a bill (replacing any piece about the same measure). */
export function addClause(prev: GameState, billUid: number, leverId: string, to: number): GameState {
  if (clauseError(prev, billOf(prev, billUid), leverId, to)) return prev;
  const state = structuredClone(prev);
  const b = billOf(state, billUid)!;
  const base = (id: string) => (isChange(id) ? parseChange(id).base : isPlan(id) ? parsePlan(id).base : id);
  b.clauses = b.clauses.filter((k) => base(k.leverId) !== base(leverId));
  b.clauses.push({ leverId, to });
  return state;
}

/** Edit a bill that has not gone to drafting: its name, its pieces, its target groups. */
export function editBill(prev: GameState, billUid: number, edit: { title?: string; remove?: number; targets?: Target[] }): GameState {
  const b0 = billOf(prev, billUid);
  if (!b0) return prev;
  const state = structuredClone(prev);
  const b = billOf(state, billUid)!;
  if (edit.title !== undefined && edit.title.trim()) b.title = edit.title.trim().slice(0, 80);
  if (edit.targets) b.targets = edit.targets;
  if (edit.remove !== undefined && b.ready === undefined) b.clauses.splice(edit.remove, 1);
  return state;
}

/** Drop a bill you are writing. */
export function dropBill(prev: GameState, billUid: number): GameState {
  if (!billOf(prev, billUid)) return prev;
  const state = structuredClone(prev);
  state.bills = state.bills!.filter((b) => b.uid !== billUid);
  return state;
}

/** Why a bill cannot go to drafting, if it cannot. */
export function draftError(state: GameState, b: Bill | undefined): string | undefined {
  if (!b) return 'No such bill';
  if (state.candidate) return 'You hold no office';
  if (b.ready !== undefined) return 'Already drafted';
  if (!b.clauses.length) return 'Add at least one piece first';
  for (const k of b.clauses) {
    const err = changeError({ ...state, pending: undefined }, k.leverId, k.to);
    if (err) return `${changeLabel(k.leverId, state.city.settings[k.leverId] ?? leverDef(k.leverId).def, k.to)}: ${err}`;
  }
  return undefined;
}

/** Send a bill to the lawyers: it is ready in two weeks to three months, by how much it does. */
export function startDrafting(prev: GameState, billUid: number): GameState {
  if (draftError(prev, billOf(prev, billUid))) return prev;
  const state = structuredClone(prev);
  const b = billOf(state, billUid)!;
  b.started = state.day;
  b.ready = state.day + draftDays(b.clauses);
  return state;
}

/** Why a drafted bill cannot be released, if it cannot. */
export function releaseError(state: GameState, b: Bill | undefined): string | undefined {
  if (!b) return 'No such bill';
  if (b.ready === undefined) return 'Draft it first';
  if (state.day < b.ready) return `Still being drafted: ready ${formatDay(b.ready, false)}`;
  if (state.stats.pc < TUNING.proposeCost) return `Needs ${TUNING.proposeCost} political capital`;
  if (state.pending || state.gameOver) return 'Not now';
  for (const k of b.clauses) {
    const err = changeError(state, k.leverId, k.to);
    if (err) return `${changeLabel(k.leverId, state.city.settings[k.leverId] ?? leverDef(k.leverId).def, k.to)}: ${err}`;
  }
  return undefined;
}

/**
 * Release a drafted bill to the council. Members get two weeks to study it; it goes on the agenda
 * the week before the vote. Public: you take it to the press too, so people know where you stand
 * and members feel their districts more (good for a popular bill, bad for an unpopular one).
 */
export function releaseBill(prev: GameState, billUid: number, pub: boolean): GameState {
  const b0 = billOf(prev, billUid);
  if (releaseError(prev, b0)) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const b = billOf(state, billUid)!;
  const when = billSchedule(state.day);
  const first = b.clauses[0]!;
  const p = introduce(state, rng, first.leverId, first.to, 'player', when.vote);
  p.clauses = b.clauses.map((k) => ({ leverId: k.leverId, from: state.city.settings[k.leverId] ?? leverDef(k.leverId).def, to: k.to }));
  p.title = b.title;
  p.public = pub;
  if (b.targets.length) p.targets = b.targets;
  state.bills = state.bills!.filter((x) => x.uid !== billUid);
  gain(state, { pc: -TUNING.proposeCost });
  for (const k of b.clauses) {
    practicePolicy(state, leverDef(k.leverId).area, 0.75 / b.clauses.length);
    noteProposed(state, k.leverId, state.city.settings[k.leverId] ?? leverDef(k.leverId).def, k.to);
  }
  if (pub) {
    // Going public puts your name on it now.
    addRecord(state, scaleViews(bundleSupport(state, b.clauses), TUNING.proposeCredit));
    recognizeAll(state, 2);
  }
  message(state, {
    title: `${pub ? 'Released to the council and the press' : 'Released to the council'}: ${b.title}`,
    line: `Members study it until ${formatDay(when.studyUntil, false)}; it goes on the agenda ${formatDay(when.agenda, false)} and is voted ${formatDay(when.vote, false)}. If it passes, it takes effect ${formatDay(when.effective, false)}.`,
    kind: 'vote',
  });
  state.seed = rng.seed();
  return state;
}

/** Energy an interview round about a bill costs. */
export const PITCH_ENERGY = 9;

/** Why you cannot make the case for a bill in the media now, if you cannot. */
export function pitchError(state: GameState, p: Proposal | undefined): string | undefined {
  if (!p || p.status !== 'pending' || p.sponsor !== 'player') return 'Only your own bills before the council';
  if (p.pitched !== undefined && state.day - p.pitched < 7) return 'Once a week';
  if (state.stats.energy < PITCH_ENERGY) return 'Too tired';
  if (state.pending || state.gameOver) return 'Not now';
  return undefined;
}

/**
 * A round of interviews about a bill before the vote. It makes the bill public, and each member
 * feels their own district's view of it a little more: it helps a popular bill and hurts an
 * unpopular one.
 */
export function pitchBill(prev: GameState, uid: number): GameState {
  if (pitchError(prev, prev.proposals.find((x) => x.uid === uid))) return prev;
  const state = structuredClone(prev);
  const p = state.proposals.find((x) => x.uid === uid)!;
  const place = placeOf(state);
  const sup = bundleSupport(state, piecesOf(p));
  const skill = appealMult(state);
  for (const m of state.members) {
    const ds = districtShares(place, state.city, m.districtId);
    const view = GROUP_IDS.reduce((a, g) => a + ds[g] * sup.views[g], 0);
    p.lobby[m.id] = (p.lobby[m.id] ?? 0) + 0.3 * skill * Math.max(-1, Math.min(1, view / 2));
  }
  const went = !p.public;
  p.public = true;
  p.pitched = state.day;
  gain(state, { energy: -PITCH_ENERGY });
  recognizeAll(state, 1);
  message(state, { title: `You made the case: ${proposalTitle(p)}`, line: `${went ? 'It is public now. ' : ''}Members heard from their districts.`, kind: 'action' });
  return state;
}

/** Bills that passed a week ago take effect. */
function bringIntoForce(state: GameState) {
  for (const p of state.proposals) {
    if (p.status !== 'passed' || p.done || p.effective === undefined || p.effective > state.day) continue;
    p.done = true;
    const before = districtSnap(state);
    const expect: Record<string, number> = {};
    const mayor = state.seat === 'mayor' && p.sponsor === 'player';
    const kept: string[] = [];
    const costly = costlyPieces(state, p);
    for (const k of p.clauses ?? []) {
      if (isStale(state, k.leverId, k.from)) continue;
      const f = forecastChange(state, k.leverId, k.to, mayor ? 0.8 : 0.3);
      for (const [d, v] of Object.entries(f.byDistrict)) expect[d] = (expect[d] ?? 0) + v;
      enact(state, k.leverId, k.to, mayor ? 0.8 : 0, undefined, p.sponsor === 'player');
      kept.push(changeLabel(k.leverId, k.from, k.to));
    }
    if (!kept.length) continue;
    message(state, { title: `In force: ${proposalTitle(p)}`, line: kept.length > 1 ? `${kept.length} pieces take effect today.` : `${kept[0]} takes effect today.`, body: kept.join('\n'), kind: 'result' });
    const rng = makeRng(state.seed);
    settleCosts(state, p, rng, costly);
    settleImpact(state, rng, before, proposalTitle(p), expect);
    state.seed = rng.seed();
  }
}

/** Put a change in force. `credit` is how much of the public's reaction lands on your record. */
function enact(state: GameState, leverId: string, to: number, credit: number, sup?: Support, mine = credit >= 0.5) {
  const city = state.city;
  const place = placeOf(state);
  const l = leverDef(leverId);
  const from = city.settings[leverId] ?? l.def;
  if (from === to) return;
  const s = sup ?? support(place, city, leverId, to);
  const wants = wantsOf(state, leverId, to, s);
  // How well it is carried out depends on who wrote it. A plan's care goes to the things it changes.
  const keys = l.plan ? l.plan.steps.map((x) => stepKey(l.plan!, place, x.d)) : l.change ? [l.change.base] : [leverId];
  for (const k of keys) {
    if (mine) (city.craft ??= {})[k] = craftOf(state, l.area);
    else if (city.craft) delete city.craft[k];
  }
  // Getting something into law teaches you the subject.
  if (mine) practicePolicy(state, l.area);
  if (l.plan) {
    // A plan: built at the pace chosen and paid for out of the budget while the work lasts.
    if (l.months && l.capital) {
      const capital = (l.capital * city.pop) / 1000;
      const done = state.day + l.months * 30;
      city.works.push({ id: state.nextUid++, leverId, to, start: state.day, done, rate: capital / (l.months / 12), e: 1, due0: done, cost0: capital });
      message(state, { title: `Approved: ${l.name}`, line: `Work begins. ${dollars((1000 * capital) / l.months)} a month from the budget until about ${formatDay(done, false)}.`, kind: 'result' });
    } else applyPlan(place, city, l.plan);
  } else if (l.change) {
    // A new design: anything to set up is paid for while it is set up; otherwise it holds from today.
    if (l.months && l.capital) {
      const capital = (l.capital * city.pop) / 1000;
      const done = state.day + l.months * 30;
      city.works.push({ id: state.nextUid++, leverId, to, start: state.day, done, rate: capital / (l.months / 12), e: 1, due0: done, cost0: capital });
      message(state, { title: `Approved: ${l.name}`, line: `Setting it up: ${dollars((1000 * capital) / l.months)} a month until about ${formatDay(done, false)}.`, kind: 'result' });
    } else applyDesign(city, l.change);
  } else if (l.months && to > from) {
    // Something to build: the money is borrowed now, and it opens when it is finished.
    const capital = (capitalOf(place, l) * (to - from) * city.pop) / 1000;
    city.debt += capital * bondRate(place, city);
    city.works.push({ leverId, to, done: state.day + l.months * 30 });
    message(state, { title: `Approved: ${l.name}`, line: `Work begins. It should open around ${formatDay(state.day + l.months * 30, false)}.`, kind: 'result' });
  } else city.settings[leverId] = to;
  touch(city);
  if (state.seat === 'mayor') noteTaxChange(state, leverId, from, to);
  city.churn += TUNING.churnPerStep * Math.abs(to - from);
  // What you ran on counts for more: the people it pleases are pleased more.
  if (credit) addRecord(state, boostViews(scaleViews(s, credit), mine ? boostOf(state, l.area, leverId) : 1));
  if (mine) noteActed(state, l.area, leverId);
  lobbiesOnChange(state, leverId, from, to, wants, mine);
  noteEnacted(state, leverId, from, to, mine);
  if (mine && !l.months) chronicle(state, 'law', changeLabel(leverId, from, to));
  // Requests this answers: for a plan, whatever any of its steps answers.
  if (l.plan) for (const x of l.plan.steps) answerRequests(state, stepKey(l.plan, place, x.d), x.to, credit);
  else if (l.change) answerRequests(state, l.change.base, l.change.to === OFF ? 0 : 1, credit);
  else answerRequests(state, leverId, to, credit);
}

function answerRequests(state: GameState, leverId: string, to: number, credit: number) {
  const pol = state.politics;
  for (const r of [...pol.requests]) {
    if (r.leverId !== leverId) continue;
    const met = Math.sign(to - r.from) === Math.sign(r.to - r.from) && Math.abs(to - r.from) >= Math.abs(r.to - r.from);
    if (!met) continue;
    pol.requests = pol.requests.filter((x) => x.id !== r.id);
    // Full thanks when the change was yours; a nod when you only signed it or voted for it.
    if (r.group) addRecord(state, { [r.group]: credit >= 0.5 ? 3 : 1.2 });
    if (r.memberId) {
      const m = state.members.find((x) => x.id === r.memberId);
      if (m) m.rel = clamp(m.rel + 12, -100, 100);
    }
    message(state, { title: 'A request was met', line: `${requestWho(state, r)} got ${askLabel(r.leverId, r.from, r.to)}.`, kind: 'request' });
  }
}

export function changeError(state: GameState, leverId: string, to: number): string | undefined {
  if (state.candidate) return 'You hold no office';
  const l = leverDef(leverId);
  if (l.plan) return planError(state, l);
  if (l.change) return designError(state, l);
  const lock = lockOf(placeOf(state), leverId, to);
  if (lock) return lock;
  if (state.city.settings[leverId] === to) return 'Already in force';
  const why = unavailable(placeOf(state), l);
  if (why) return why;
  const work = state.city.works?.find((w) => w.leverId === leverId || (isPlan(w.leverId) && l.base !== undefined && parsePlan(w.leverId).base === l.base && parsePlan(w.leverId).steps.some((x) => x.d === l.districtId)));
  if (work) return `Under construction until ${formatDay(work.done, false)}`;
  if (to < 0 || to >= l.options.length) return 'No such option';
  if (livePieces(state).some((id) => id === leverId || (isChange(id) && parseChange(id).base === leverId))) return 'A change to this is already before the council';
  if (l.design && state.city.works.some((w) => isChange(w.leverId) && parseChange(w.leverId).base === leverId)) return 'Being set up';
  if (state.pending || state.gameOver) return 'Not now';
  return undefined;
}

/** Why a change of design cannot go ahead, if it cannot. */
function designError(state: GameState, l: Lever): string | undefined {
  const c = l.change!;
  const base = leverDef(c.base);
  const why = unavailable(placeOf(state), base);
  if (why) return why;
  if (c.from === c.to) return 'Nothing in this design changes anything';
  if (designNow(base, state.city.settings, state.city.designs) !== c.from) return 'Things have changed since this was drawn up';
  const same = (id: string) => id === c.base || (isChange(id) && parseChange(id).base === c.base);
  if (state.city.works.some((w) => same(w.leverId))) return 'It is still being set up';
  if (livePieces(state).some(same)) return 'A change to this is already before the council';
  if (state.pending || state.gameOver) return 'Not now';
  return undefined;
}

/** Why a plan cannot go ahead as drawn up, if it cannot. */
function planError(state: GameState, l: Lever): string | undefined {
  const place = placeOf(state);
  const spec = l.plan!;
  const why = unavailable(place, leverDef(spec.base));
  if (why) return why;
  if (!spec.steps.some((x) => x.to !== x.from)) return 'Nothing in this plan changes anything';
  for (const x of spec.steps) {
    const key = stepKey(spec, place, x.d);
    if ((state.city.settings[key] ?? leverDef(key).def) !== x.from) return 'Things have changed since this plan was drawn up';
    const lock = lockOf(place, key, x.to);
    if (lock) return lock;
  }
  const same = (id: string) => isPlan(id) && parsePlan(id).base === spec.base;
  const work = state.city.works?.find((w) => same(w.leverId) || spec.steps.some((x) => stepKey(spec, place, x.d) === w.leverId));
  if (work) return `Already being built: done around ${formatDay(work.done, false)}`;
  if (livePieces(state).some(same)) return 'A plan for this is already before the council';
  if (state.pending || state.gameOver) return 'Not now';
  return undefined;
}

/** Mayor: send a change to the council. */
export function propose(prev: GameState, leverId: string, to: number): GameState {
  if (prev.seat !== 'mayor' || changeError(prev, leverId, to) || prev.stats.pc < TUNING.proposeCost) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const p = introduce(state, rng, leverId, to, 'player', nextMeeting(state.day, 1));
  gain(state, { pc: -TUNING.proposeCost });
  practicePolicy(state, leverDef(leverId).area, 0.75);
  noteProposed(state, leverId, p.from, p.to);
  // Putting it forward already tells people where you stand; passing it is what counts.
  addRecord(state, scaleViews(support(placeOf(state), state.city, leverId, to), TUNING.proposeCredit));
  message(state, { title: `Sent to ${theBody(placeOf(state))}: ${proposalTitle(p)}`, line: `They vote on ${formatDay(p.voteDay, false)}. Lobby the undecided.`, kind: 'vote' });
  state.seed = rng.seed();
  return state;
}

/** What a decree would cost with the council. */
export function decreePreview(state: GameState, leverId: string, to: number) {
  const f = councilForecast(state, { leverId, to, sponsor: 'player' });
  const opposed = f.rows.filter((r) => r.p < 0.5).reduce((a, r) => a + r.member.seats, 0) / Math.max(1, f.total);
  const recent = (state.politics.decreeDays ?? []).filter((d) => state.day - d < 365).length;
  const anger = (TUNING.decreeBase + TUNING.decreeOpposed * opposed) * (leverDef(leverId).purse ? TUNING.decreePurse : 1) + TUNING.decreeHabit * recent;
  return { anger, opposed, rows: f.rows };
}

/** Mayor: enact a change today, around the council. */
export function decree(prev: GameState, leverId: string, to: number): GameState {
  if (prev.seat !== 'mayor' || changeError(prev, leverId, to) || prev.stats.pc < TUNING.decreeCost) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const pol = state.politics;
  const pre = decreePreview(state, leverId, to);
  const from = state.city.settings[leverId] ?? leverDef(leverId).def;
  for (const r of pre.rows) if (r.p < 0.5) r.member.rel = clamp(r.member.rel - 6 - 20 * (0.5 - r.p), -100, 100);
  pol.anger = clamp(pol.anger + pre.anger, 0, 100);
  pol.decrees++;
  (pol.decreeDays ??= []).push(state.day);
  gain(state, { pc: -TUNING.decreeCost });
  const before = districtSnap(state);
  const fc = forecastChange(state, leverId, to, 0.8);
  enact(state, leverId, to, 0.8);
  state.city.churn += 0.3;
  if (leverDef(leverId).purse && !isPlan(leverId) && !isChange(leverId) && rng.next() < clamp(0.35 * (1 - courtShield(state)), 0.05, 0.6)) pol.suits.push({ day: state.day + 60 + Math.floor(rng.next() * 60), leverId, back: from });
  message(state, { title: `Decree: ${changeLabel(leverId, from, to)}`, line: pre.opposed > 0.5 ? `${cap(theBody(placeOf(state)))} is furious: most of them would have voted no.` : `In force today. ${cap(theBody(placeOf(state)))} notes it was not asked.`, kind: 'result' });
  settleImpact(state, rng, before, changeLabel(leverId, from, to), fc.byDistrict);
  state.seed = rng.seed();
  return state;
}

/** Mayor: sign or veto a change the council passed. */
export function signOrVeto(prev: GameState, sign: boolean): GameState {
  if (prev.pending?.kind !== 'sign') return prev;
  const state = structuredClone(prev);
  const uid = (state.pending as { uid: number }).uid;
  const p = state.proposals.find((x) => x.uid === uid)!;
  const sup = support(placeOf(state), state.city, p.leverId, p.to);
  const sponsor = state.members.find((m) => m.id === p.sponsor);
  const title = proposalTitle(p);
  const before = districtSnap(state);
  const fc = forecastChange(state, p.leverId, p.to, sign ? 0.15 : -0.3);
  noteSigned(state, p.leverId, p.from, p.to, sign);
  if (sign) {
    p.status = 'passed';
    enact(state, p.leverId, p.to, 0.15, sup);
    if (sponsor) sponsor.rel = clamp(sponsor.rel + 8, -100, 100);
    message(state, { title: `Signed: ${title}`, line: 'It is in force.', kind: 'result' });
  } else {
    const yes = p.result?.yes ?? 0;
    state.politics.vetoes++;
    state.politics.anger = clamp(state.politics.anger + TUNING.vetoAnger, 0, 100);
    if (sponsor) sponsor.rel = clamp(sponsor.rel - 15, -100, 100);
    if (yes >= chamber(state).twoThirds) {
      p.status = 'passed';
      enact(state, p.leverId, p.to, 0, sup);
      gain(state, { pc: -5 });
      message(state, { title: `Veto overridden: ${title}`, line: `They had ${yes} votes. It is in force anyway.`, kind: 'result' });
    } else {
      p.status = 'vetoed';
      addRecord(state, scaleViews(sup, -0.3));
      message(state, { title: `Vetoed: ${title}`, line: `With ${yes} votes they can’t override.`, kind: 'result' });
    }
  }
  const rng = makeRng(state.seed);
  settleImpact(state, rng, before, `${sign ? 'signing' : 'vetoing'} ${title.charAt(0).toLowerCase()}${title.slice(1)}`, fc.byDistrict);
  state.seed = rng.seed();
  finish(state);
  return state;
}

// ---------- the council ----------

export function whip(state: GameState, p: Proposal) {
  return councilForecast(state, { leverId: p.leverId, to: p.to, sponsor: p.sponsor, lobby: p.lobby, noise: p.noise, clauses: p.clauses, public: p.public, costX: p.costX });
}

/** How your own district sees a change (positive: they want it). */
export function districtView(state: GameState, leverId: string, to: number): number {
  const sup = support(placeOf(state), state.city, leverId, to);
  const sh = electorate(state);
  return GROUP_IDS.reduce((a, g) => a + sh[g] * sup.views[g], 0);
}

function holdMeeting(state: GameState, rng: Rng, uids: number[], votes: Record<number, Vote>) {
  const council = state.seat === 'council' && !state.candidate;
  const exec = state.seat === 'mayor' && !state.candidate;
  const lines: string[] = [];
  const before = districtSnap(state);
  const expect: Record<string, number> = {};
  const add = (f: Forecast) => { for (const [k, v] of Object.entries(f.byDistrict)) expect[k] = (expect[k] ?? 0) + v; };
  for (const uid of uids) {
    const p = state.proposals.find((x) => x.uid === uid)!;
    // Pieces overtaken since they were written are dropped; a bill with nothing left is withdrawn.
    if (p.clauses) p.clauses = p.clauses.filter((k) => !isStale(state, k.leverId, k.from));
    if (p.clauses ? !p.clauses.length : isStale(state, p.leverId, p.from)) {
      p.status = 'failed';
      lines.push(`${proposalTitle(p)}: withdrawn (the policy already changed).`);
      continue;
    }
    const sup = p.clauses ? bundleSupport(state, p.clauses) : support(placeOf(state), state.city, p.leverId, p.to);
    const record: Record<string, Vote> = {};
    let yes = 0;
    let no = 0;
    let pv: Vote = 'abstain';
    if (council) {
      pv = p.sponsor === 'player' ? 'yes' : (votes[uid] ?? 'abstain');
      record.you = pv;
      if (pv === 'yes') yes++;
      if (pv === 'no') no++;
      p.playerVote = pv;
    }
    for (const m of state.members) {
      const v: Vote = rng.next() < memberChance(state, m, p, sup) ? 'yes' : 'no';
      record[m.id] = v;
      if (v === 'yes') yes += m.seats;
      else no += m.seats;
      const deal = state.deals[m.id];
      if (deal && p.sponsor === 'player' && deal.theyOwe > 0 && v === 'yes' && (!deal.mine || piecesOf(p).some((k) => k.leverId === deal.mine!.leverId))) {
        deal.theyOwe--;
        deal.mine = undefined;
      }
      if (!council) continue;
      if (pv !== 'abstain') m.rel = clamp(m.rel + (pv === v ? 2 : -2), -100, 100);
      if (p.sponsor === m.id) {
        m.rel = clamp(m.rel + (pv === 'yes' ? 8 : pv === 'no' ? -8 : -2), -100, 100);
        if (deal && deal.iOwe > 0 && (!deal.theirs || piecesOf(p).some((k) => k.leverId === deal.theirs!.leverId))) {
          deal.iOwe--;
          deal.theirs = undefined;
          if (pv !== 'yes') {
            m.rel = clamp(m.rel - 30, -100, 100);
            gain(state, { integrity: -8 });
            lines.push(`You broke your word to ${m.name}. They won't forget it.`);
          }
        }
      }
    }
    p.result = { yes, no, votes: record };
    const passed = yes > no;
    if (passed && p.sponsor === 'player') earnSpotlight(state, 'passed');
    for (const k of piecesOf(p)) {
      if (council) noteVote(state, k.leverId, k.from, k.to, pv, passed);
      else if (p.sponsor === 'player' && !passed) noteFailed(state, k.leverId);
      if (council && p.sponsor === 'player' && !passed) noteFailed(state, k.leverId);
      if (council && pv !== 'abstain') add(forecastChange(state, k.leverId, k.to, pv === 'yes' ? 0.5 : -0.35));
      if (!council && p.sponsor === 'player' && passed && !p.clauses) add(forecastChange(state, k.leverId, k.to, 0.8));
    }
    if (council) {
      // Your district judges your vote.
      const boost = Math.max(...piecesOf(p).map((k) => boostOf(state, leverDef(k.leverId).area, k.leverId)));
      if (pv === 'yes') addRecord(state, boostViews(scaleViews(sup, 0.5), boost));
      if (pv === 'yes' && passed) for (const k of piecesOf(p)) noteActed(state, leverDef(k.leverId).area, k.leverId);
      if (pv === 'no') addRecord(state, scaleViews(sup, -0.35));
      if (pv === 'abstain') addRecord(state, { all: -TUNING.abstain });
      if (p.sponsor === 'player' && passed) {
        addRecord(state, scaleViews(sup, 0.3));
        recognizeAll(state, 3);
      }
    }
    if (!passed) {
      p.status = 'failed';
      if (p.sponsor === 'player') gain(state, { pc: -3 });
    } else if (exec && p.sponsor !== 'player') {
      p.status = 'desk';
      push(state, { kind: 'sign', uid });
    } else if (p.clauses) {
      // A bill: it takes effect a week after the vote.
      p.status = 'passed';
      p.effective = state.day + 7;
    } else {
      p.status = 'passed';
      enact(state, p.leverId, p.to, !council && p.sponsor === 'player' ? 0.8 : 0, sup, p.sponsor === 'player');
    }
    lines.push(`${proposalTitle(p)}: ${passed ? 'PASSED' : 'FAILED'} ${yes}–${no}${council ? ` (you: ${pv})` : p.status === 'desk' ? ' (on your desk)' : ''}${p.effective ? `. In force from ${formatDay(p.effective, false)}` : ''}`);
  }
  message(state, { title: 'The votes', line: lines[0] ?? 'No votes', body: lines.join('\n'), kind: 'result' });
  if (Object.keys(expect).length) settleImpact(state, rng, before, 'the council votes', expect);
  afterMeeting(state, rng);
}

/** Resolve the council meeting on screen (with your votes, when you sit on the council). */
export function castVotes(prev: GameState, votes: Record<number, Vote>): GameState {
  if (prev.pending?.kind !== 'meeting') return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const uids = (state.pending as { uids: number[] }).uids;
  finish(state);
  holdMeeting(state, rng, uids, votes);
  state.seed = rng.seed();
  return state;
}

/** The change a lawmaker would most like to bring next, by their district and their own lean. */
export function memberWish(state: GameState, m: Member): { leverId: string; to: number } | undefined {
  const place = placeOf(state);
  const own = state.proposals.find((p) => p.sponsor === m.id && p.status === 'pending');
  if (own) return { leverId: own.leverId, to: own.to };
  const dsh = districtShares(place, state.city, m.districtId);
  let best: { leverId: string; to: number; score: number } | undefined;
  for (const mv of possibleMoves(state, m.districtId)) {
    const l = leverDef(mv.leverId);
    const a = l.options[state.city.settings[mv.leverId] ?? l.def]!;
    const b = l.options[mv.to]!;
    const sup = support(place, state.city, mv.leverId, mv.to);
    let score = GROUP_IDS.reduce((s, g) => s + dsh[g] * sup.views[g], 0) / 2.5;
    if (a.econ !== undefined && b.econ !== undefined) score += 1.6 * (Math.abs(a.econ - m.econ) - Math.abs(b.econ - m.econ));
    if (a.soc !== undefined && b.soc !== undefined) score += 1.6 * (Math.abs(a.soc - m.soc) - Math.abs(b.soc - m.soc));
    if (!best || score > best.score) best = { ...mv, score };
  }
  return best && { leverId: best.leverId, to: best.to };
}

/** Strike a deal with a lawmaker: they back your bill, and on the council you back theirs. */
function strikeDeal(state: GameState, m: Member) {
  const d = (state.deals[m.id] ??= { iOwe: 0, theyOwe: 0 });
  d.theyOwe++;
  const mine = state.proposals.filter((p) => p.sponsor === 'player' && p.status === 'pending').sort((a, b) => a.voteDay - b.voteDay)[0];
  d.mine = mine ? { leverId: mine.leverId, to: mine.to } : undefined;
  if (state.seat === 'council') {
    d.iOwe++;
    d.theirs = memberWish(state, m);
  }
  d.day = state.day;
  return d;
}

/** "your bill on X" / "their bill on Y", in words. */
export function dealTerms(state: GameState, m: Member, d: Deal): { theyBack: string; youBack?: string } {
  const label = (x?: { leverId: string; to: number }) => (x ? changeLabel(x.leverId, state.city.settings[x.leverId] ?? leverDef(x.leverId).def, x.to) : undefined);
  return {
    theyBack: label(d.mine) ?? 'your next proposal, whatever it is',
    youBack: state.seat === 'council' ? (label(d.theirs) ?? `${m.name}’s next proposal`) : undefined,
  };
}

/** What an event's option would do to each district, as the arrows show it: worked out on a copy. */
export function eventForecast(state: GameState, index: number): Forecast {
  if (state.pending?.kind !== 'event') return { byDistrict: {}, groups: {}, lean: 0 };
  const copy = structuredClone(state);
  const pending = copy.pending as { eventId: string; memberId?: string; group?: GroupId; post?: PostId };
  const opt = eventDef(pending.eventId).options[index];
  if (!opt) return { byDistrict: {}, groups: {}, lean: 0 };
  const before = districtSnap(copy);
  const rec0 = { ...copy.politics.record };
  applyFx(copy, opt.fx, pending);
  const after = districtSnap(copy);
  const groups = Object.fromEntries(GROUP_IDS.map((g) => [g, copy.politics.record[g] - rec0[g]]));
  return { byDistrict: Object.fromEntries(Object.keys(before).map((k) => [k, (after[k] ?? 0) - (before[k] ?? 0)])), groups, lean: 0 };
}

/** The sitting mayor or a member proposes the one-step change they like best. */
function aiPropose(state: GameState, rng: Rng, sponsor: string, voteDay: number, force = false): Proposal | undefined {
  const place = placeOf(state);
  const m = sponsor === 'mayor' ? undefined : member(state, sponsor);
  // A deal you made: they bring the bill you promised to back.
  const owed = m && (state.deals[m.id]?.iOwe ?? 0) > 0 ? state.deals[m.id]!.theirs : undefined;
  if (owed && possibleMoves(state).some((mv) => mv.leverId === owed.leverId && mv.to === owed.to)) {
    const p = introduce(state, rng, owed.leverId, owed.to, sponsor, voteDay);
    message(state, { title: `Proposed: ${proposalTitle(p)}`, line: `${sponsorName(state, sponsor)} put it forward, as agreed in your deal: you promised a yes. Vote on ${formatDay(voteDay, false)}.`, kind: 'vote' });
    return p;
  }
  // A member looks after their own district; the mayor looks at one district at a time.
  const moves = possibleMoves(state, m?.districtId ?? pick(rng, place.districts).id);
  const who = m ?? place.mayor;
  const dsh = m ? districtShares(place, state.city, m.districtId) : shares(place, state.city);
  const fin = finances(place, state.city, driversOf(state.city));
  const scored = moves.map((mv) => {
    const l = leverDef(mv.leverId);
    const a = l.options[state.city.settings[mv.leverId] ?? l.def]!;
    const b = l.options[mv.to]!;
    const sup = support(place, state.city, mv.leverId, mv.to);
    let own = 0;
    if (a.econ !== undefined && b.econ !== undefined) own += Math.abs(a.econ - who.econ) - Math.abs(b.econ - who.econ);
    if (a.soc !== undefined && b.soc !== undefined) own += Math.abs(a.soc - who.soc) - Math.abs(b.soc - who.soc);
    const base = GROUP_IDS.reduce((s, g) => s + dsh[g] * sup.views[g], 0) / 2.5;
    let score = 1.6 * own + base;
    if (!m && fin.balance < 0) score += (sup.out.dBalance / Math.max(1, fin.revenue)) * 60;
    if (!m && fin.balance >= 0 && sup.out.dBalance < -0.03 * fin.revenue) score -= 1;
    return { ...mv, score };
  }).filter((x) => force || x.score > (state.seat === 'council' ? 0.8 : 1.1));
  if (!scored.length) return undefined;
  scored.sort((a, b) => b.score - a.score);
  const choice = pick(rng, scored.slice(0, 3));
  const p = introduce(state, rng, choice.leverId, choice.to, sponsor, voteDay);
  message(state, { title: `Proposed: ${proposalTitle(p)}`, line: `${sponsorName(state, sponsor)} put it forward. Vote on ${formatDay(voteDay, false)}.`, kind: 'vote' });
  return p;
}

function afterMeeting(state: GameState, rng: Rng) {
  if (pendingProposals(state).length >= 4) return;
  const voteDay = nextMeeting(state.day, 1);
  // A legislator's job is to vote: something should come up most months.
  if (state.seat === 'council' && rng.next() < 0.6) aiPropose(state, rng, 'mayor', voteDay);
  if (rng.next() < 0.3) aiPropose(state, rng, pick(rng, state.members).id, voteDay);
}

// ---------- requests ----------

function makeRequest(state: GameState, rng: Rng) {
  const place = placeOf(state);
  const pol = state.politics;
  const sh = electorate(state);
  const fromMember = state.seat === 'mayor' && rng.next() < 0.4;
  const m = fromMember ? pick(rng, state.members) : undefined;
  let group: GroupId | undefined;
  if (!m) {
    const pool = GROUP_IDS.map((g) => ({ g, weight: sh[g] * (115 - pol.approval[g]) }));
    group = weighted(rng, pool).g;
  }
  const taken = new Set(pol.requests.map((r) => r.leverId));
  const dsh = m ? districtShares(place, state.city, m.districtId) : undefined;
  const scored = possibleMoves(state, m?.districtId ?? null).filter((mv) => !taken.has(mv.leverId)).map((mv) => {
    const sup = support(place, state.city, mv.leverId, mv.to);
    const score = dsh ? GROUP_IDS.reduce((s, g) => s + dsh[g] * sup.views[g], 0) : sup.views[group!];
    return { ...mv, score };
  }).filter((x) => x.score > (m ? 0.8 : 1.5));
  if (!scored.length) return false;
  scored.sort((a, b) => b.score - a.score);
  const c = pick(rng, scored.slice(0, 4));
  const from = state.city.settings[c.leverId] ?? leverDef(c.leverId).def;
  const id = state.nextUid++;
  // In a state, mayors come asking; in Washington, governors do.
  let asker: string | undefined;
  const town = m ? place.districts.find((d) => d.id === m.districtId)?.town : undefined;
  if (m && tierOf(place) === 'state' && town && rng.next() < 0.6) asker = `The mayor of ${placeDef(town).name}`;
  if (m && isNation(place) && rng.next() < 0.5) asker = `The governor of ${pick(rng, place.districts).name}`;
  const req: Request = { id, group, memberId: m?.id, who: asker, leverId: c.leverId, from, to: c.to, day: state.day, deadline: state.day + 120 };
  pol.requests.push(req);
  const who = requestWho(state, req);
  message(state, {
    title: `${who} ${m ? 'asks' : 'ask'} for ${askLabel(c.leverId, from, c.to)}`,
    line: `${changeLabel(c.leverId, from, c.to)}. They will remember the answer.`,
    body: state.seat === 'mayor' ? 'Open it from the requests list to see who else supports it and what it would do. You have about four months.' : 'You could sponsor it yourself (open it from the requests list), or vote for it if someone else does.',
    kind: 'request',
    go: { tab: 'hall', area: leverDef(c.leverId).area, leverId: c.leverId, to: c.to },
  });
  return true;
}

function expireRequests(state: GameState) {
  const pol = state.politics;
  for (const r of pol.requests.filter((x) => x.deadline <= state.day)) {
    if (r.group) addRecord(state, { [r.group]: -0.8 });
    const m = state.members.find((x) => x.id === r.memberId);
    if (m) m.rel = clamp(m.rel - 5, -100, 100);
  }
  pol.requests = pol.requests.filter((x) => x.deadline > state.day);
}

// ---------- actions ----------

/** Why you cannot book this activity (in that slot, or at all), if you cannot. */
/** What a candidate with no office can still do, besides campaigning. */
const CANDIDATE_ACTIONS = ['meet', 'press', 'fundraiser', 'rest', 'coffee'];

export function actionError(state: GameState, defId: string, slot?: number, play?: PlayDesign): string | undefined {
  const def = play ? { ...actionDef(defId), ...playCost(state, play) } : actionDef(defId);
  if (play) {
    const rule = playRuleError(state, play);
    if (rule) return rule;
  }
  if (state.candidate && !def.campaign && !CANDIDATE_ACTIONS.includes(defId)) return 'You hold no office';
  if (def.seat !== 'any' && def.seat !== state.seat) return def.seat === 'mayor' ? 'Mayor only' : 'Council members only';
  if (def.campaign && !state.race) return 'Only during a campaign';
  if (def.special === 'declare' && !canDeclare(state)) return state.race ? 'Already running' : 'Only in the election year, before June';
  const at = slot ?? nextFreeSlot(state, defId, def.slots);
  if (at === undefined || booked(state).length >= CALENDAR.max) return 'Your calendar is full';
  if (slot !== undefined) {
    const clash = slotError(state, defId, slot, def.slots);
    if (clash) return clash;
  }
  // Energy already promised to other bookings is spoken for; a date further off leaves time to rest first.
  const committed = booked(state).reduce((s, a) => s + Math.max(0, costOf(a).energy), 0);
  const rested = Math.min(100, state.stats.energy + 1.2 * Math.max(0, slotDay(at) - state.day - 1));
  if (def.energy > 0 && rested - committed < def.energy) return 'Not enough energy';
  if (state.stats.pc < def.pc) return 'Not enough political capital';
  if (state.stats.funds < def.funds) return 'Not enough money';
  return undefined;
}

type ActionTarget = Omit<ScheduledAction, 'defId' | 'slot' | 'slots' | 'background'>;

/** Book an activity. Without a slot it takes the first one from tomorrow morning where it fits. */
export function scheduleAction(prev: GameState, defId: string, target: ActionTarget = {}, slot?: number): GameState {
  const at = slot ?? nextFreeSlot(prev, defId);
  if (at === undefined || actionError(prev, defId, at)) return prev;
  if (defId === 'sponsor' && (target.leverId === undefined || target.to === undefined || changeError(prev, target.leverId, target.to))) return prev;
  const def = actionDef(defId);
  if (def.target === 'meet' && !target.targetId) return prev;
  const spend = defId === 'lobby' && target.spend ? LOBBY.spend : 0;
  if (prev.stats.funds < def.funds + spend) return prev;
  const state = structuredClone(prev);
  const action: ScheduledAction = { ...target, defId, slot: at, slots: def.slots, spend: spend || undefined };
  gain(state, { pc: -def.pc, funds: -(def.funds + spend) });
  state.schedule.push(action);
  state.schedule.sort((x, y) => x.slot - y.slot);
  return state;
}

/** What a booking costs: its design's price, or the action's fixed one. */
export const costOf = (a: ScheduledAction) => a.cost ?? actionDef(a.defId);

/** Book a campaign move you designed. Without a slot it takes the first one where it fits. */
export function bookPlay(prev: GameState, play: PlayDesign, slot?: number): GameState {
  const defId = PLAY_DEF[play.kind];
  const c = playCost(prev, play);
  const at = slot ?? nextFreeSlot(prev, defId, c.slots);
  if (at === undefined || actionError(prev, defId, at, play)) return prev;
  const state = structuredClone(prev);
  const districtId = play.kind === 'rally' ? play.district : undefined;
  state.schedule.push({ defId, slot: at, slots: c.slots, play, districtId, cost: { funds: c.funds, energy: c.energy, pc: c.pc } });
  gain(state, { pc: -c.pc, funds: -c.funds });
  state.schedule.sort((x, y) => x.slot - y.slot);
  return state;
}

/** Cancel a booking that has not started; `index` is its place in `state.schedule`. What it cost comes back. */
export function cancelAction(prev: GameState, index: number): GameState {
  const victim = prev.schedule[index];
  if (!victim || victim.background || slotDay(victim.slot) <= prev.day) return prev;
  const state = structuredClone(prev);
  const def = costOf(victim);
  gain(state, { pc: def.pc, funds: def.funds + (victim.spend ?? 0) });
  state.schedule.splice(index, 1);
  return state;
}

/** What an activity could have moved, measured before and after it. */
interface Snap {
  approval: number; recognition: number; funds: number; integrity: number; odds?: number;
  rel?: number; chance?: number; yes?: number; total?: number; owed?: number;
  district?: string; dApproval?: number; dRec?: number; dFav?: number; tokens?: number;
}

function snapshot(state: GameState, a: ScheduledAction): Snap {
  const m = a.memberId ? state.members.find((x) => x.id === a.memberId) : undefined;
  const p = a.uid !== undefined ? state.proposals.find((x) => x.uid === a.uid && x.status === 'pending') : undefined;
  const w = p ? whip(state, p) : undefined;
  const district = a.districtId ?? (a.defId === 'office-hours' || a.defId === 'canvass' ? state.player.districtId : undefined);
  const o = district ? state.opinion[district] : undefined;
  return {
    approval: state.stats.approval, recognition: state.stats.recognition, funds: state.stats.funds, integrity: state.stats.integrity,
    odds: state.race ? reelectionChance(state) : undefined,
    rel: m?.rel, chance: w && m ? w.rows.find((r) => r.member.id === m.id)?.p : undefined, yes: w?.expectedYes, total: w?.total,
    owed: m ? (state.deals[m.id]?.theyOwe ?? 0) : undefined,
    district, dApproval: o && district ? districtApproval(state, district) : undefined, dRec: o?.rec, dFav: o?.fav, tokens: state.race?.tokens,
  };
}

/** The rows an action's inbox message shows: what it measurably changed. */
function impactOf(state: GameState, a: ScheduledAction, b: Snap): Impact[] | undefined {
  const n = snapshot(state, a);
  const rows: Impact[] = [];
  const add = (label: string, x0: number | undefined, x1: number | undefined, fmt: (v: number) => string, eps: number, wantUp = true) => {
    if (x0 === undefined || x1 === undefined || Math.abs(x1 - x0) < eps) return;
    rows.push({ label, before: fmt(x0), after: fmt(x1), tone: x1 > x0 === wantUp ? 'up' : 'down' });
  };
  const pc0 = (v: number) => `${Math.round(v * 100)}%`;
  const pc1 = (v: number) => `${v.toFixed(1)}%`;
  const plus = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}`;
  const m = a.memberId ? state.members.find((x) => x.id === a.memberId) : undefined;
  if (m) {
    add(`${m.name}: chance of a Yes`, b.chance, n.chance, pc0, 0.005, !a.against);
    add('Votes expected for it', b.yes, n.yes, (v) => `${v.toFixed(1)} of ${n.total}`, 0.05, !a.against);
    add(`Your standing with ${m.name}`, b.rel, n.rel, plus, 0.5);
    add(`Favors ${m.name} owes you`, b.owed, n.owed, String, 0.5);
  }
  const home = state.seat === 'council' && b.district === state.player.districtId;
  if (b.district) {
    const name = districtName(state, b.district);
    if (!home) add(`Approval in ${name}`, b.dApproval, n.dApproval, pc1, 0.05);
    add(`Known in ${name}`, b.dRec, n.dRec, pc0, 0.005);
    add(`Liked in ${name}`, b.dFav === undefined ? undefined : b.dFav * 100, n.dFav === undefined ? undefined : n.dFav * 100, plus, 0.5);
  }
  add(state.seat === 'mayor' ? 'Approval' : 'Approval at home', b.approval, n.approval, pc1, 0.05);
  add('Name recognition', b.recognition, n.recognition, pc1, 0.05);
  add('Chance of winning', b.odds, n.odds, pc0, 0.005);
  add('War chest', b.funds, n.funds, (v) => fundsLabel(state, v), 0.5);
  add('Integrity', b.integrity, n.integrity, (v) => v.toFixed(0), 0.5);
  add('Volunteer teams', b.tokens, n.tokens, String, 0.5);
  return rows.length ? rows : undefined;
}

/** A booking's day has come. Returns why the clock should stop, if it should. */
function resolveAction(state: GameState, rng: Rng, a: ScheduledAction): string | undefined {
  const def = actionDef(a.defId);
  if (a.background) {
    // Staff work: a bill you filed comes back drafted and goes on the agenda.
    let line = 'Too late: that policy has already moved, or someone else proposed it.';
    let learned: ReturnType<typeof practicePolicy> = [];
    if (a.leverId !== undefined && a.to !== undefined && !changeError(state, a.leverId, a.to)) {
      const p = introduce(state, rng, a.leverId, a.to, 'player', nextMeeting(state.day, 1));
      addRecord(state, scaleViews(support(placeOf(state), state.city, a.leverId, a.to), TUNING.proposeCredit));
      // Writing a bill teaches you its subject.
      learned = practicePolicy(state, leverDef(a.leverId).area);
      noteProposed(state, a.leverId, p.from, p.to);
      line = `${proposalTitle(p)} is before ${theBody(placeOf(state))}. Vote on ${formatDay(p.voteDay, false)}. Line up your votes.`;
    }
    message(state, { title: 'Your bill is drafted', line, kind: 'action', impact: learnedImpact(undefined, learned) });
    return 'Your bill is drafted';
  }
  if (costOf(a).energy > state.stats.energy + 3) {
    gain(state, { pc: costOf(a).pc, funds: costOf(a).funds + (a.spend ?? 0) });
    message(state, { title: `${def.name}: called off`, line: 'You were too worn out to go. What it cost is back in your pocket. Book some time off.', kind: 'action' });
    return `${def.name} called off`;
  }
  const before = snapshot(state, a);
  const line = finishAction(state, rng, a);
  if (!def.campaign || state.race) earnSpotlight(state, a.defId);
  // Doing the work is practice; a skill that reaches a new whole number is worth a line.
  const learned = practiceFrom(state, a.defId);
  if (line) message(state, { title: `${def.name}: done`, line, kind: 'action', impact: learnedImpact(impactOf(state, a, before), learned) });
  return `${def.name} finished`;
}

function finishAction(state: GameState, rng: Rng, a: ScheduledAction): string {
  const cost = costOf(a);
  if (cost.energy > 0) gain(state, { energy: -cost.energy });
  const since = state.day - (state.lastDone[a.defId] ?? -999);
  // B02: doing it again sooner earns proportionally less, down to one day's worth, so repeating an
  // action every day never earns more in a month than doing it once a month.
  const fresh = (cooldown: number) => clamp(since / cooldown, Math.min(0.15, 1 / cooldown), 1);
  state.lastDone[a.defId] = state.day;
  const home = state.player.districtId;
  switch (a.defId) {
    case 'office-hours': {
      const f = fresh(30);
      addRecord(state, { all: 0.8 * f * appealMult(state) });
      nudgeFav(state, home, 0.008 * f);
      return f > 0.6 ? 'A steady line of neighbors. They noticed you showed up.' : 'Only a few people came. You were just here.';
    }
    case 'canvass': {
      const f = fresh(120);
      addRecord(state, { all: 2 * f * appealMult(state) });
      nudgeRec(state, home, 0.1 * f);
      nudgeFav(state, home, 0.02 * f);
      return f > 0.6 ? 'Five days of doors. Your district knows your face now.' : 'Plenty of “you were here already”. It helped a little.';
    }
    case 'press': {
      const f = fresh(60);
      if (rng.next() < clamp(0.2 / stageMult(state), 0.06, 0.4)) {
        recognizeAll(state, 3 * f);
        addRecord(state, { all: -1 });
        return 'A clumsy line made the front page. Everyone knows your name now, not kindly.';
      }
      recognizeAll(state, 5 * f);
      return f > 0.6 ? 'A good profile. People across town know your name.' : 'A short quote on page six. The paper has heard from you lately.';
    }
    case 'press-conf': {
      const f = fresh(30);
      addRecord(state, { all: 0.6 * f * stageMult(state) });
      return f > 0.6 ? 'Your message led the evening news.' : 'The press corps is tired of your podium.';
    }
    case 'town-hall': {
      const f = fresh(45);
      const d = a.districtId ?? home;
      const sh = districtShares(placeOf(state), state.city, d);
      addRecord(state, Object.fromEntries(GROUP_IDS.map((g) => [g, 3 * sh[g] * f * appealMult(state)])));
      nudgeFav(state, d, 0.05 * f);
      return `A packed room in ${districtName(state, d)}.`;
    }
    case 'coffee': {
      const m = member(state, a.memberId!);
      m.rel = clamp(m.rel + 12 * lobbyMult(state), -100, 100);
      return `Coffee with ${m.name} went well.`;
    }
    case 'lobby': {
      const m = member(state, a.memberId!);
      const p = state.proposals.find((x) => x.uid === a.uid);
      if (!p || p.status !== 'pending') return `The vote you lobbied ${m.name} on already happened.`;
      // How well they like you decides how far a talk moves them; money makes the case louder.
      const g = (0.8 + m.rel / 100) * (a.spend ? LOBBY.boost : 1) * lobbyMult(state);
      p.lobby[m.id] = (p.lobby[m.id] ?? 0) + (a.against ? -g : g);
      const what = leverDef(p.leverId).name.toLowerCase();
      const paid = a.spend ? ` The ${fundsLabel(state, a.spend)} you put behind it got their attention.` : '';
      if (g <= 0) return `${m.name} would not hear it from you. Mend the relationship first.${paid}`;
      return a.against ? `${m.name} heard your case against the change to ${what}${g > 1 ? ' and seemed persuaded' : ''}.${paid}` : `${m.name} heard you out on ${what}${g > 1 ? ' and seemed persuaded' : ''}.${paid}`;
    }
    case 'deal': {
      const m = member(state, a.memberId!);
      if (rng.next() < clamp(0.5 + m.rel / 100, 0.1, 0.95)) {
        const d = strikeDeal(state, m);
        if (state.seat !== 'council') m.rel = clamp(m.rel - 4, -100, 100);
        const t = dealTerms(state, m, d);
        return state.seat === 'council' ? `${m.name} shook on it. They vote yes on ${t.theyBack}. You vote yes on ${t.youBack}.` : `${m.name} will vote yes on ${t.theyBack}. It cost you a favor.`;
      }
      m.rel = clamp(m.rel - 3, -100, 100);
      return `${m.name} wasn't interested. Build the relationship first.`;
    }
    case 'sponsor': {
      if (changeError(state, a.leverId!, a.to!)) return 'Too late: that policy has already moved, or someone else proposed it.';
      const ready = state.day + CALENDAR.draftDays;
      state.schedule.push({ defId: 'sponsor', slot: slotOf(ready, 0), slots: 0, background: true, leverId: a.leverId, to: a.to });
      state.schedule.sort((x, y) => x.slot - y.slot);
      return `Filed. Your staff will have it drafted by ${formatDay(ready, false)}; then it goes on the agenda.`;
    }
    case 'fundraiser': {
      // Donors who gave last week are slower to give again.
      const type = a.play?.kind === 'fundraiser' ? a.play.type : 'small';
      const kind = RAISES[type].k * (type === 'online' ? (1 + (state.race?.volunteers ?? 0) / 400) * (state.race && focusOf(state) === 'digital' ? 1.4 : 1) : 1);
      const raised = Math.round((1000 + state.stats.recognition * 80) * fundraiseMult(state) * fresh(3) * kind * (state.candidate ? CAMPAIGN.fullTimeFunds : 1) * (state.race && focusOf(state) === 'money' ? 1.2 : 1));
      gain(state, { funds: raised });
      if (type === 'big' && rng.next() < 0.2) {
        gain(state, { integrity: -2 });
        for (const d of placeOf(state).districts) nudgeFav(state, d.id, -0.015);
        return `You raised ${fundsLabel(state, raised)}. A columnist asked what your hosts expect in return.`;
      }
      return `You raised ${fundsLabel(state, raised)}${type === 'online' ? ' online' : ''}.`;
    }
    case 'meet':
      // They make their case; that files its own message, and may put a decision in front of you.
      hearProposal(state, rng, a.targetId!);
      return '';
    case 'rest':
      const recovery = state.stats.energy < 25 && state.mode !== 'expert' ? 45 : 35;
      gain(state, { energy: recovery });
      return recovery === 45 ? 'You needed that break. You recovered 10 extra energy.' : 'You come back rested.';
    case 'declare':
      return declareForMayor(state, rng);
    case 'gotv':
      return runPlay(state, rng, a.play ?? { kind: 'gotv', districts: [], effort: 1 });
    case 'debate-prep':
      return runPlay(state, rng, a.play ?? { kind: 'prep' });
    default:
      return a.play ? runPlay(state, rng, a.play) : finishCampaignAction(state, a.defId, a.districtId);
  }
}

// ---------- events ----------

/** The tax an emergency raises: property tax in a town; income tax (or sales tax, where that is barred) in a state. */
function mainTax(state: GameState): { id: string; canRaise: boolean } {
  const place = placeOf(state);
  let id = 'propertyTax';
  if (isNation(place)) id = 'n-income';
  else if (isState(place)) id = lockOf(place, 's-income', state.city.settings['s-income']! + 1) ? 's-sales' : 's-income';
  const next = state.city.settings[id]! + 1;
  return { id, canRaise: next < leverDef(id).options.length && !lockOf(place, id, next) };
}

function applyFx(state: GameState, fx: Fx, ctx: { memberId?: string; group?: GroupId; post?: PostId }) {
  const city = state.city;
  const place = placeOf(state);
  if (ctx.post) applyTeamFx(state, ctx.post, fx);
  if (fx.groups) addRecord(state, fx.groups, 0.6);
  if (fx.who && ctx.group) addRecord(state, { [ctx.group]: fx.who });
  if (fx.rec) recognizeAll(state, fx.rec);
  gain(state, fx);
  if (fx.rel && ctx.memberId) {
    const m = state.members.find((x) => x.id === ctx.memberId);
    if (m) m.rel = clamp(m.rel + fx.rel, -100, 100);
  }
  if (fx.council) for (const m of state.members) m.rel = clamp(m.rel + fx.council, -100, 100);
  if (fx.deal && ctx.memberId) {
    const m = state.members.find((x) => x.id === ctx.memberId);
    if (m) {
      const t = dealTerms(state, m, strikeDeal(state, m));
      message(state, { title: `A deal with ${m.name}`, line: `They vote yes on ${t.theyBack}.${t.youBack ? ` You vote yes on ${t.youBack}.` : ''}`, kind: 'info', go: { tab: 'hall' } });
    }
  }
  if (fx.ind) for (const [i, v] of Object.entries(fx.ind)) city.ind[i as IndicatorId] = clamp(city.ind[i as IndicatorId] + v, 0, 100);
  if (fx.cost && state.seat === 'mayor') city.reserve -= (fx.cost * EVENT_COST * city.pop) / 1000;
  if (fx.anger) state.politics.anger = clamp(state.politics.anger + fx.anger, 0, 100);
  if (fx.cycle) city.cycle = clamp((city.cycle ?? 0) + fx.cycle, -1.4, 1);
  if (fx.macro && city.macro) for (const [k, v] of Object.entries(fx.macro)) if (city.macro[k] !== undefined) city.macro[k] += v;
  if (fx.followUp) state.chains.push({ day: state.day + fx.followUp.inDays, eventId: fx.followUp.eventId });
  if (fx.works && state.seat === 'mayor') {
    // The biggest project under way.
    const w = city.works.filter((x) => (x.rate ?? 0) > 0 && x.done > state.day).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0];
    if (w) {
      if (fx.works.e) w.e = clamp((w.e ?? 1) + fx.works.e, 0.3, 1);
      if (fx.works.delay) {
        const left = Math.max(1, w.done - state.day);
        w.rate = ((w.rate ?? 0) * left) / (left + fx.works.delay);
        w.done += fx.works.delay;
      }
    }
  }
  if (fx.special) {
    const rev = finances(place, city, driversOf(city)).revenue;
    // The hole is not forgiven: it becomes bonds, paid off over a decade. The nation simply owes every dollar.
    const refinance = (extra = 0) => {
      if (isNation(place)) return;
      const need = Math.max(0, 0.01 * rev - city.reserve) + extra;
      city.reserve += need;
      city.debt += need * TUNING.bondRate;
    };
    const raise = () => {
      const tax = mainTax(state);
      if (tax.canRaise) enact(state, tax.id, city.settings[tax.id]! + 1, 0.8);
    };
    // In an emergency people blame the cuts on the emergency more than on you.
    const funded = () => leversOf(place).filter((l) => l.fund && city.settings[l.id]! > 0);
    const cut = () => {
      for (const l of funded()) enact(state, l.id, city.settings[l.id]! - 1, 0.15);
    };
    // The biggest budgets give up a step: three in a budget deal, four in an emergency.
    const trim = (n: number) => {
      const depts = finances(place, city, driversOf(city)).depts;
      for (const l of funded().sort((a, b) => depts[b.fund!] - depts[a.fund!]).slice(0, n)) enact(state, l.id, city.settings[l.id]! - 1, 0.15);
    };
    if (fx.special === 'trim') trim(3);
    else if (fx.special === 'raise') raise();
    else if (fx.special === 'emTax') {
      raise();
      refinance();
    } else if (fx.special === 'emCut') {
      trim(4);
      refinance();
    } else {
      const pol = state.politics;
      pol.loans = (pol.loans ?? 0) + 1;
      if (pol.loans > 2) {
        // Nobody lends a third time. The creditors write the budget.
        raise();
        cut();
        refinance();
        addRecord(state, { all: -3 });
        message(state, { title: 'The lenders said no', line: 'A third emergency loan found no takers. A control board raised the main tax and cut every service a step.', kind: 'info' });
      } else {
        refinance(0.08 * rev);
        addRecord(state, { all: -1 });
      }
    }
  }
}

export function chooseEventOption(prev: GameState, index: number): GameState {
  if (prev.pending?.kind !== 'event') return prev;
  const state = structuredClone(prev);
  const pending = state.pending as { eventId: string; memberId?: string; group?: GroupId; post?: PostId };
  const ev = eventDef(pending.eventId);
  const opt = ev.options[index];
  if (!opt) return prev;
  const before = districtSnap(state);
  const fc = eventForecast(prev, index);
  applyFx(state, opt.fx, pending);
  message(state, { title: eventText(state, ev.title, pending), line: `You chose: ${eventText(state, opt.label, pending)}.`, kind: 'event' });
  const rng = makeRng(state.seed);
  settleImpact(state, rng, before, eventText(state, opt.label, pending).toLowerCase(), fc.byDistrict);
  state.seed = rng.seed();
  const ended = afterArcChoice(state, pending.eventId, index);
  if (ended) message(state, { title: `Story closed: ${ended}`, line: 'It is in your record.', kind: 'info' });
  finish(state);
  return state;
}

/** Fill {place}, {member}, {mayor}, {group}, {district} in event text. */
export function eventText(state: GameState, text: string, ctx: { memberId?: string; group?: GroupId; post?: PostId }): string {
  const p = placeOf(state);
  return arcNames(state, text)
    .replaceAll('{head}', ctx.post ? (state.team?.posts[ctx.post]?.name ?? 'Your appointee') : '')
    .replaceAll('{post}', ctx.post ? postTitle(p, ctx.post) : '')
    .replaceAll('{place}', p.name)
    .replaceAll('{mayor}', p.mayor.name)
    .replaceAll('{hall}', hallName(p))
    .replaceAll('{body}', bodyName(p))
    .replaceAll('{town}', ctx.memberId ? (placeTownOf(state, ctx.memberId) ?? 'a small town') : 'a small town')
    .replaceAll('{district}', districtName(state, state.player.districtId))
    .replaceAll('{member}', ctx.memberId ? (state.members.find((m) => m.id === ctx.memberId)?.name ?? 'A colleague') : '')
    .replaceAll('{group}', ctx.group ? GROUPS[ctx.group].name : '')
    .replace(/\{\$(\d+)\}/g, (_, n: string) => fundsLabel(state, Number(n)));
}

function placeTownOf(state: GameState, memberId: string): string | undefined {
  const m = state.members.find((x) => x.id === memberId);
  const town = placeOf(state).districts.find((d) => d.id === m?.districtId)?.town;
  return town ? placeDef(town).name : undefined;
}

export function dismissNotice(prev: GameState): GameState {
  if (prev.pending?.kind !== 'notice') return prev;
  const state = structuredClone(prev);
  finish(state);
  return state;
}

// ---------- resigning to run full time ----------

/** Why you cannot resign to run right now, if you cannot. */
export function resignError(state: GameState): string | undefined {
  if (state.candidate) return 'You already hold no office';
  if (!state.career.target) return 'There is no office above this one';
  const running = !!state.race && (state.race.placeId !== state.placeId || (state.race.office === 'mayor' && state.seat === 'council'));
  if (!running && !canDeclare(state)) return 'Only in an election year, before the filing deadline';
  if (state.pending) return 'Deal with what is in front of you first';
  return undefined;
}

/** Leave the office you hold to run for the next one full time: all your days, energy and money go to the race. Lose, and you have nothing to go back to. */
export function resignToRun(prev: GameState): GameState {
  if (resignError(prev)) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const place = placeOf(state);
  const title = officeTitle(state);
  if (!state.race) startMayorRace(state, rng);
  judgeProgram(state);
  judgeLobbyPledges(state);
  closeOffice(state);
  closePledges(state);
  state.candidate = { resigned: title };
  // What you were doing in office stops: your bills, your requests, your deals and anything booked for the job.
  for (const p of state.proposals) if (p.status === 'pending' && p.sponsor === 'player') p.status = 'failed';
  state.bills = [];
  state.politics.requests = [];
  state.deals = {};
  state.chains = [];
  state.schedule = state.schedule.filter((a) => !!actionDef(a.defId).campaign || CANDIDATE_ACTIONS.includes(a.defId));
  gain(state, { energy: 15 });
  chronicle(state, 'office', `Resigned as ${title.toLowerCase()} to run full time`, 'bad');
  message(state, {
    title: 'You resigned to run full time',
    line: `${place.name} has an acting ${place.title.toLowerCase()} until the election. Every day is a campaign day now: rallies, doors and fundraisers go further. Lose, and there is no office to go back to.`,
    kind: 'info',
    go: { tab: 'campaign' },
  });
  state.seed = rng.seed();
  return state;
}

// ---------- taking the mayor's office after winning it ----------

export function takeOffice(prev: GameState): GameState {
  if (!prev.career.elect) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const year = ymd(state.day).y + 1;
  const target = dayOf(year, 0, 1);
  const from = placeOf(state);
  const place = placeDef(state.career.elect!);
  const moving = place.id !== from.id;
  // Promises are judged where they were made, before the move. If you resigned to run, that was done then.
  if (!state.candidate) {
    judgeProgram(state);
    judgeLobbyPledges(state);
    closeOffice(state);
    closePledges(state);
  }
  state.candidate = undefined;
  if (moving) leavePlace(state);
  // The weeks until 1 January pass under the outgoing administration.
  while (state.day < target) {
    state.day++;
    if (!moving) tickCity(place, state.city, () => rng.next());
  }
  if (moving) {
    // A new, bigger place: its own numbers, its own legislature, a home region.
    state.city = newCity(place);
    state.placeId = place.id;
    state.player.districtId = place.districts.find((d) => d.town === from.id)?.id ?? place.districts[0]!.id;
    rememberColleagues(state);
    state.members = makeMembers(place, state, rng);
    state.proposals = [];
    state.deals = {};
    state.chains = [];
    const kept = Object.fromEntries(place.districts.map((d) => [d.id, state.opinion[d.id] ?? { rec: 0.5, fav: 0 }]));
    state.opinion = kept;
  } else {
    for (const p of state.proposals) if (p.status === 'pending') p.status = 'failed';
    if (place.caucuses) {
      // You leave Congress: your seat goes back to your caucus.
      for (const m of state.members) m.seats = place.caucuses.find((c) => c.id === m.districtId)!.seats ?? m.seats;
    } else {
      const mine = state.members.find((m) => m.districtId === state.player.districtId);
      const d = place.districts.find((x) => x.id === state.player.districtId)!;
      if (mine) mine.seats = d.seats ?? 1;
      else state.members.push(makeMember(place, state, rng, d.id));
    }
  }
  state.seat = 'mayor';
  state.career.elect = undefined;
  const next = nextOffice(place, 'mayor', year);
  state.career.mayorYear = next.year;
  state.career.target = next.target;
  state.team = newTeam(place, rng, state.day);
  state.term = { start: state.day, electionDay: electionDay(year + 3), number: 1 };
  state.schedule = [];
  state.pending = undefined;
  state.waiting = [];
  state.stopReason = undefined;
  const pol = state.politics;
  for (const g of GROUP_IDS) {
    pol.record[g] = 0;
    pol.approval[g] = clamp(state.city.mood[g] + 4, 0, 100);
  }
  pol.requests = [];
  pol.nextRequest = state.day + 6;
  pol.anger = 0;
  pol.warned = false;
  pol.censured = false;
  pol.removalDay = undefined;
  pol.recallDay = undefined;
  pol.lowDays = 0;
  pol.suits = [];
  pol.decreeDays = [];
  pol.loans = 0;
  pol.emergencies = 0;
  pol.decrees = 0;
  pol.vetoes = 0;
  for (const d of place.districts) state.opinion[d.id]!.rec = Math.max(state.opinion[d.id]!.rec, 0.75);
  state.lastDone = {};
  syncApproval(state);
  syncRecognition(state);
  setBaseline(state);
  message(state, {
    title: `Sworn in as ${place.title.toLowerCase()} of ${place.name}`,
    line: place.tension,
    body: `Every measure is yours now: send changes to ${theBody(place)}, or decree them and take the consequences. ${cap(theBody(place))} passes its own changes too; they land on your desk to sign or veto.`,
    kind: 'info',
  });
  queueMissions(state);
  beginProgram(state);
  chronicle(state, 'office', `Sworn in as ${place.title.toLowerCase()} of ${place.name}`, 'good');
  const carried = moving ? carriedRecord(state, from.id) : [];
  if (carried.length) message(state, { title: `Your record follows you to ${place.name}`, line: carried[0]!, body: carried.join('\n\n'), kind: 'info' });
  state.seed = rng.seed();
  return state;
}


// ---------- the clock ----------

function mayorChecks(state: GameState, rng: Rng, stop: (r: string) => void) {
  const pol = state.politics;
  const place = placeOf(state);
  const city = state.city;
  // Courts.
  for (const s of pol.suits.filter((x) => x.day <= state.day)) {
    if (city.settings[s.leverId] !== s.back && rng.next() < 0.6) {
      const from = city.settings[s.leverId]!;
      enact(state, s.leverId, s.back, 0);
      gain(state, { pc: -5 });
      notice(state, 'In court', 'A judge struck down your decree', `${changeLabel(s.leverId, from, s.back)}. Taxes and budgets belong to the council, the ruling says.`, 'bad');
      stop('A decree was struck down');
    }
  }
  pol.suits = pol.suits.filter((x) => x.day > state.day);
  // Your people.
  const teamStop = tickTeam(state, rng);
  if (teamStop) stop(teamStop);
  // Money. A town or a state that runs dry is in an emergency; the nation just owes more.
  if (isNation(place)) {
    const grown = debtRatio(city) - city.s0.debt;
    if (grown > 0.6 * ((pol.debtStep ?? 0) + 1)) {
      pol.debtStep = (pol.debtStep ?? 0) + 1;
      addRecord(state, { all: -TUNING.fiscalBlame * modeOf(state).blame });
      pol.emergencies = (pol.emergencies ?? 0) + 1;
      push(state, { kind: 'event', eventId: 'n-debt-ceiling' });
      stop('The debt ceiling');
    }
  } else if (city.reserve < 0 && state.day - pol.lastFiscal > 180) {
    pol.lastFiscal = state.day;
    addRecord(state, { all: -TUNING.fiscalBlame * modeOf(state).blame });
    pol.emergencies = (pol.emergencies ?? 0) + 1;
    push(state, { kind: 'event', eventId: 'fiscal' });
    stop('Fiscal emergency');
  }
  // The council's patience.
  if (pol.anger < 30) {
    pol.warned = false;
    pol.censured = false;
  }
  if (!pol.warned && pol.anger >= TUNING.angerWarn) {
    pol.warned = true;
    notice(state, cap(bodyName(place)), 'A public warning', 'Members say you are governing around them. Keep decreeing and they will act.', 'bad');
    stop(`${cap(theBody(place))} warns you`);
  }
  if (!pol.censured && pol.anger >= TUNING.angerCensure) {
    pol.censured = true;
    chronicle(state, 'scandal', `Censured by ${theBody(place)}`, 'bad');
    addRecord(state, { all: -2 });
    gain(state, { integrity: -3 });
    notice(state, cap(bodyName(place)), 'You have been censured', 'A formal rebuke, on the front page. Your proposals will get a harder hearing until tempers cool.', 'bad');
    stop('Censured');
  }
  if (pol.removalDay === undefined && pol.anger >= TUNING.angerRemoval) {
    pol.removalDay = state.day + 30;
    notice(state, cap(bodyName(place)), isState(place) ? 'Impeachment proceedings begin' : 'A removal hearing is set', `On ${formatDay(pol.removalDay, false)} ${theBody(place)} votes on removing you from office. Two-thirds is enough. Mend fences now.`, 'bad');
    stop('Removal hearing set');
  }
  if (pol.removalDay === state.day) {
    const { total, twoThirds: need } = chamber(state);
    const votes = state.members.filter((m) => rng.next() < sigmoid((-m.rel - 5) / 12 + (pol.anger - 75) / 12)).reduce((a, m) => a + m.seats, 0);
    pol.removalDay = undefined;
    if (votes >= need) {
      state.gameOver = `${cap(theBody(place))} removed you from office, ${votes} votes to ${total - votes}.`;
      state.lostBy = 'removal';
      chronicle(state, 'scandal', state.gameOver, 'bad');
      notice(state, 'Removal hearing', 'Removed from office', state.gameOver, 'bad');
    } else {
      pol.anger = Math.max(0, pol.anger - 25);
      notice(state, 'Removal hearing', 'You survive', `${votes} voted to remove you; they needed ${need}. They have made their point.`, 'good');
    }
    stop('Removal hearing');
  }
  // The people's patience.
  pol.lowDays = state.stats.approval < 30 ? pol.lowDays + 1 : 0;
  if (pol.recallDay === undefined && pol.lowDays >= 45 && !isNation(place)) {
    pol.recallDay = state.day + 60;
    notice(state, 'The people', 'A recall petition qualifies', `Enough signatures were gathered. ${place.name} votes on ${formatDay(pol.recallDay, false)} on whether you keep your job.`, 'bad');
    stop('Recall petition');
  }
  if (pol.recallDay === state.day) {
    const keep = 50 + (state.stats.approval - 40) * 1.2 + (rng.next() - 0.5) * 8;
    pol.recallDay = undefined;
    pol.lowDays = 0;
    if (keep < 50) {
      state.lostBy = 'removal';
    state.gameOver = `${place.name} recalled you: ${(100 - keep).toFixed(0)}% voted to remove you.`;
      notice(state, 'Recall election', 'Recalled', state.gameOver, 'bad');
    } else notice(state, 'Recall election', 'You keep your job', `${keep.toFixed(0)}% voted to keep you. It was a warning.`, 'good');
    stop('Recall election');
  }
  const sh = shares(place, city);
  const angry = GROUP_IDS.find((g) => sh[g] >= 0.1 && pol.approval[g] < 25);
  if (angry && state.day - pol.lastProtest > 120) {
    pol.lastProtest = state.day;
    push(state, { kind: 'event', eventId: 'protest', group: angry });
    stop('A protest');
  }
}

/** What moves the targets besides policy: your integrity, the legislature's anger, and your people. */
export function targetsExtra(state: GameState): Partial<Record<IndicatorId, number>> {
  const extra = teamExtra(state);
  extra.trust = (extra.trust ?? 0) + (state.stats.integrity - 60) * 0.2 - state.politics.anger * 0.15;
  // Bond payments crowd out everything else, and everyone can see whose bonds they are.
  const service = state.city.debt / Math.max(1, state.city.s0.rev);
  if (service > 0) {
    extra.trust -= 150 * service;
    extra.economy = (extra.economy ?? 0) - 60 * service;
  }
  // The country can borrow a third of what it collects for years. Past that, prices and interest rates answer.
  const place = placeOf(state);
  if (isNation(place)) {
    const f = finances(place, state.city, driversOf(state.city));
    const excess = Math.max(0, -f.balance / f.revenue - TUNING.nationDeficit);
    if (excess > 0) {
      extra.economy = (extra.economy ?? 0) - 120 * excess;
      extra.trust -= 40 * excess;
    }
  }
  return extra;
}

/** How the clock runs: `quiet` lets routine news (an activity done, applications in, a request) go to the inbox without stopping; `untilDay` stops on that day. */
export interface RunOpts {
  quiet?: boolean;
  untilDay?: number;
  /** The reason shown when the clock stops on `untilDay`. */
  untilLabel?: string;
}

/** Advance one day. Returns why the clock should stop, if it should. */
function tick(state: GameState, rng: Rng, quiet = false): string | undefined {
  state.day++;
  const place = placeOf(state);
  const city = state.city;
  const pol = state.politics;
  const s = state.stats;
  let reason: string | undefined;
  const stop = (r: string) => (reason ??= r);
  /** Routine news: it stops the clock only when the player asked to see everything. */
  const soft = (r: string) => {
    if (!quiet) stop(r);
  };

  tickCity(place, city, () => rng.next(), targetsExtra(state));
  for (const g of GROUP_IDS) {
    pol.record[g] *= 0.996;
    const base = state.seat === 'mayor' ? city.mood[g] : 50 + 0.25 * (city.mood[g] - 50);
    const target = clamp(base + pol.record[g] + (s.integrity - 60) * 0.08, 0, 100);
    pol.approval[g] += (target - pol.approval[g]) * 0.03;
  }
  pol.anger = Math.max(0, pol.anger - 0.04);
  s.pc = clamp(s.pc + TUNING.pcPerDay * modeOf(state).capital, 0, 100);
  // You recover in the parts of the day you keep free.
  s.energy = clamp(s.energy + (TUNING.energyPerDay * modeOf(state).energy * (state.candidate ? CAMPAIGN.fullTimeEnergy : 1) * (3 - slotsUsedOn(state, state.day))) / 3, 0, 100);
  decayOpinion(state);
  tickPlays(state, rng);
  runPrimary(state, rng);
  syncApproval(state);

  // Mondays: polls, donations, the weekly summary.
  if (weekday(state.day) === 1) {
    if (state.race) {
      volunteerWeek(state);
      opponentsAct(state, rng);
      pollNow(state, rng);
      const race = state.race;
      const d = decided(raceIntention(state, race));
      const order = race.candidates.map((c, i) => [c, d[i]!] as const).sort((a, b) => b[1] - a[1]);
      message(state, { title: 'New poll', line: order.map(([c, x]) => `${c.player ? 'You' : c.name} ${(x * 100).toFixed(0)}%`).join(' · '), body: race.log.slice(0, 3).map((l) => l.text).join('\n'), kind: 'summary' });
    }
    s.funds += Math.round(s.recognition * 4);
    if (state.seat === 'mayor' && isNation(place)) {
      const f = finances(place, city, driversOf(city));
      const excess = Math.max(0, -f.balance / f.revenue - TUNING.nationDeficit);
      if (excess > 0) addRecord(state, { all: -Math.min(1.2, TUNING.prices * excess) });
    }
    const last = state.history[state.history.length - 1]!;
    state.history.push({ day: state.day, approval: s.approval });
    const d = s.approval - last.approval;
    message(state, { title: 'Week in review', line: `Approval ${s.approval.toFixed(0)}% (${d >= 0 ? '+' : ''}${d.toFixed(1)}).`, kind: 'summary' });
    const acted = state.candidate ? { state, note: undefined } : actOnMandate(state);
    if (acted.state !== state) {
      state.schedule = acted.state.schedule;
      state.stats = acted.state.stats;
      state.lastDone = acted.state.lastDone;
    }
    if (acted.note) message(state, { title: 'Your week, booked', line: acted.note, kind: 'info', go: { tab: 'calendar' } });
  }

  // What you booked for today, morning first; and staff work that is due.
  const due = state.schedule.filter((a) => actionEndDay(a) <= state.day);
  if (due.length) {
    state.schedule = state.schedule.filter((a) => !due.includes(a));
    const reasons = due.map((a) => resolveAction(state, rng, a)).filter(Boolean);
    if (reasons.length) soft(reasons.length > 1 ? `${reasons.length} things on your calendar are done` : reasons[0]!);
  }

  if (state.seat === 'mayor' && !state.candidate) mayorChecks(state, rng, stop);
  // Works under way: now and then something goes wrong.
  const worksStop = tickWorks(state, rng);
  if (worksStop) stop(worksStop);
  // Abroad: only the president has wars to run.
  const worldStop = tickWorld(state, rng);
  if (worldStop) stop(worldStop);
  // The people you pay yourself, whatever office you hold.
  const staffStop = tickStaff(state, rng);
  if (staffStop) (staffStop === 'Job applications arrived' ? soft : stop)(staffStop);
  // A legislator's town or state runs dry: the sitting executive handles it (an executive's own emergency is in mayorChecks).
  if (state.seat === 'council' && !state.candidate && city.reserve < 0 && !isNation(place) && state.day - pol.lastFiscal > 180) {
    pol.lastFiscal = state.day;
    const raise = mainTax(state).canRaise;
    applyFx(state, { special: raise ? 'emTax' : 'emCut' }, {});
    message(state, { title: 'Fiscal emergency', line: `${place.mayor.name} declared an emergency: ${raise ? 'taxes went up' : 'every service was cut'}.`, kind: 'info' });
  }

  // Building projects that are finished open their doors.
  for (const w of city.works.filter((x) => x.done <= state.day)) {
    const l = leverDef(w.leverId);
    recognizeAll(state, 2);
    if (l.plan) {
      applyPlan(place, city, l.plan, w.e ?? 1);
      finishPlan(state, l, w);
      continue;
    }
    if (l.change) {
      applyDesign(city, l.change);
      const credit = finishSetup(state, l, w);
      message(state, { title: `Under way: ${l.name}`, line: `${l.options[1]!.label}. It is set up and running.`, body: credit || undefined, kind: 'result', go: { tab: 'hall', area: l.area } });
      continue;
    }
    city.settings[w.leverId] = w.to;
    touch(city);
    message(state, { title: `Opened: ${l.name}`, line: `${l.options[w.to]!.label}. The ribbon is cut; now it has to be run.`, kind: 'result', go: { tab: 'hall', area: l.area } });
    if (state.seat === 'mayor') chronicle(state, 'works', `Opened: ${l.name}`, 'good');
  }
  if (city.works.some((x) => x.done <= state.day)) city.works = city.works.filter((x) => x.done > state.day);

  // A course you are taking: one session each weekday.
  const tr = state.training;
  if (tr && state.day >= tr.start) {
    const def = trainingDef(tr.id);
    if (slotBlock(state, slotOf(state.day, def.slot === 'morning' ? 0 : def.slot === 'afternoon' ? 1 : 2)) === def.name) {
      tr.left--;
      gain(state, { energy: -1.5 });
    }
    if (tr.left <= 0 || state.day >= tr.end) {
      const r = raiseSkill(state, def.skill, courseGain(state, def.skill));
      state.training = undefined;
      message(state, { title: `${def.name}: finished`, line: `It was worth the hours. Your ${skillName(def.skill).toLowerCase()} is better for it.`, kind: 'action', impact: [{ label: skillName(def.skill), before: skillLabel(r.before), after: skillLabel(r.after), tone: 'up' }] });
      soft(`${def.name} finished`);
    }
  }

  // Interest groups: deadlines, and now and then one of them comes to you.
  lobbyDay(state);
  if (state.day >= (state.nextLobby ?? 40)) {
    state.nextLobby = state.day + 60 + Math.floor(rng.next() * 60);
    if ((state.offers ?? []).filter((o) => o.accepted).length < 2 && approach(state, rng)) stop('An offer from an interest group');
  }
  if (ymd(state.day).d === 1) {
    monthlyInsight(state);
    partyMonth(state);
    checkFormer(state);
    checkPledges(state);
    // A new year: each district's beliefs and schooling drift a little; good schools pull schooling up.
    if (ymd(state.day).m === 1 && !isNation(place)) driftPeople(place, city, () => rng.next() * 2 - 1, { edu: (city.ind.schools - 55) / 40 });
    refreshCard(state);
    for (const eventId of state.candidate ? [] : watchNumbers(state)) {
      push(state, { kind: 'event', eventId });
      stop(eventDef(eventId).title);
    }
  }

  // Requests.
  expireRequests(state);
  if (state.day >= pol.nextRequest && !state.candidate) {
    pol.nextRequest = state.day + 30 + Math.floor(rng.next() * 30);
    if (pol.requests.length < 4 && makeRequest(state, rng)) soft('A request');
  }

  // Elections.
  const today = ymd(state.day);
  if (state.career.target && today.m === 0 && today.d === 1 && today.y > state.career.mayorYear) state.career.mayorYear += 4;
  if (state.career.target && state.day === openingDay(state) && !state.race && tooYoung(state)) {
    message(state, { title: `Too young to run for ${placeDef(state.career.target).title.toLowerCase()}`, line: `The law asks for ${tooYoung(state)} years. You will have to wait for the next one.`, kind: 'info' });
  } else if (state.career.target && state.day === openingDay(state) && !state.race) {
    state.career.mayorRetires = rng.next() < 0.6;
    push(state, { kind: 'opening' });
    stop(`The race for ${placeDef(state.career.target).title.toLowerCase()}`);
  }
  // A president may serve two terms.
  const termLimited = isNation(place) && state.seat === 'mayor' && state.term.number >= 2;
  if (termLimited && state.day === state.term.electionDay) {
    state.gameOver = 'Two terms served. The Constitution says that is enough.';
    state.lostBy = 'limit';
    notice(state, 'Election Day', 'Your successor is elected', 'You have served two terms. In January you hand over the keys, and the historians start writing.', 'good');
    stop('Your last election day in office');
  }
  if (!state.race && !termLimited && state.day === dayOf(ymd(state.term.electionDay).y, 8, 1)) {
    judgeProgram(state);
    judgeLobbyPledges(state);
    if (state.seat === 'mayor') {
      judgePledges(state);
      startMayorReelection(state, rng);
    }
    else startCouncilRace(state, rng);
    stop('The campaign begins');
  }
  if (debateToday(state)) {
    push(state, { kind: 'debate' });
    stop('Debate night');
  }
  if (state.race && state.day === state.race.electionDay) {
    startNight(state, rng);
    stop('Election night');
  }

  bringIntoForce(state);
  {
    const rng = makeRng(state.seed);
    budgetTick(state, rng);
    state.seed = rng.seed();
  }
  for (const b of state.bills ?? []) {
    if (b.ready === state.day) message(state, { title: `Draft ready: ${b.title}`, line: 'Release it to the council when you are ready, quietly or with the press.', kind: 'vote' });
  }

  // Council meeting.
  if (isMeetingDay(state.day)) {
    const due = state.proposals.filter((p) => p.status === 'pending' && p.voteDay <= state.day);
    const watch = !state.candidate && (state.seat === 'council' || due.some((p) => p.sponsor === 'player'));
    if (due.length && watch) {
      push(state, { kind: 'meeting', uids: due.map((p) => p.uid) });
      stop(`${isState(place) ? `${cap(theBody(place))} meets` : 'Council meeting'}: ${due.length} vote${due.length > 1 ? 's' : ''}`);
    } else if (due.length) {
      holdMeeting(state, rng, due.map((p) => p.uid), {});
      if (state.pending) stop('A change is on your desk');
    } else afterMeeting(state, rng);
  }

  // Follow-ups, then chance.
  const chainIdx = state.chains.findIndex((c) => c.day <= state.day);
  if (chainIdx >= 0) {
    const [c] = state.chains.splice(chainIdx, 1);
    const eventId = chainEvent(state, c!);
    push(state, { kind: 'event', eventId });
    stop(eventText(state, eventDef(eventId).title, {}));
  } else if (!state.pending && state.seat === 'mayor' && ymd(state.day).d === 1 && startArc(state)) {
    const eventId = state.arcs![activeArc(state)!]!.stage;
    push(state, { kind: 'event', eventId });
    stop(eventText(state, eventDef(eventId).title, {}));
  } else if (!state.pending && !state.candidate && rng.next() < TUNING.eventChance * modeOf(state).events) {
    const tier = tierOf(place);
    const fits = (lv: string) => lv === 'any' || lv === tier || (lv === 'upper' && tier !== 'local');
    const last = (state.eventLast ??= {});
    // A slump does not start while the last one is still on.
    const slump = (city.cycle ?? 0) < -0.25;
    const pool = EVENTS.filter((e) => !e.chainOnly && !(slump && (e.cycle ?? 0) < 0) && (e.seat === 'any' || e.seat === state.seat) && fits(e.level ?? 'local') && (!e.tags || e.tags.some((t) => place.tags.includes(t))) && state.day - (last[e.id] ?? -9999) >= TUNING.eventCooldown);
    if (pool.length) {
      const ev = weighted(rng, pool);
      last[ev.id] = state.day;
      if (ev.shock && state.seat === 'mayor') for (const [i, v] of Object.entries(ev.shock)) city.ind[i as IndicatorId] = clamp(city.ind[i as IndicatorId] + v, 0, 100);
      if (ev.cycle) city.cycle = clamp((city.cycle ?? 0) + ev.cycle, -1.4, 1);
      push(state, { kind: 'event', eventId: ev.id, memberId: ev.member ? pick(rng, state.members).id : undefined });
      stop(ev.title);
    }
  }
  return reason;
}

/** D06: the first month's decisions for the office you now hold. */
function queueMissions(state: GameState) {
  const list = state.seat === 'council' ? MISSIONS.council : MISSIONS[tierOf(placeOf(state))];
  list.forEach((e, i) => state.chains.push({ day: state.day + MISSION_DAYS[i]!, eventId: e.id }));
}

const blocked = (s: GameState) => !!s.pending || !!s.gameOver || !!s.career.elect;

// ---------- improving yourself ----------

/** The weekdays a course would meet on, starting tomorrow. */
function courseDays(state: GameState, id: string): number[] {
  const def = trainingDef(id);
  const part = def.slot === 'morning' ? 0 : def.slot === 'afternoon' ? 1 : 2;
  const days: number[] = [];
  for (let d = state.day + 1; days.length < def.sessions && d < state.day + 120; d++) {
    if (weekday(d) < 1 || weekday(d) > 5 || slotBlock(state, slotOf(d, part))) continue;
    days.push(d);
  }
  return days;
}

export function trainingError(state: GameState, id: string): string | undefined {
  const def = trainingDef(id);
  if (state.training) return `You are already taking the ${trainingDef(state.training.id).name.toLowerCase()}`;
  if (ownSkill(state, def.skill) >= SKILL_MAX) return 'You have nothing left to learn here';
  if (courseGain(state, def.skill) <= 0) return 'No course will take this further: it is not one of your three strengths';
  if (state.stats.funds * fundsScale(state) < def.cost) return 'Not enough money';
  if (state.pending || state.gameOver) return 'Not now';
  const part = def.slot === 'morning' ? 0 : def.slot === 'afternoon' ? 1 : 2;
  const clash = courseDays(state, id).find((d) => bookingAt(state, slotOf(d, part)));
  if (clash !== undefined) return `Clashes with something booked on ${formatDay(clash, false)}`;
  return undefined;
}

/** Sign up for a course. It takes its part of every weekday until it is done. */
export function enroll(prev: GameState, id: string): GameState {
  if (trainingError(prev, id)) return prev;
  const state = structuredClone(prev);
  const def = trainingDef(id);
  const days = courseDays(state, id);
  // The fee is a personal one: the same dollars whatever office you hold.
  gain(state, { funds: -def.cost / fundsScale(state) });
  state.training = { id, left: def.sessions, start: days[0]!, end: days[days.length - 1]! };
  message(state, { title: `Enrolled: ${def.name}`, line: `${def.sessions} ${def.slot}s, from ${formatDay(days[0]!, false)} to ${formatDay(days[days.length - 1]!, false)}. Those ${def.slot}s are taken on your calendar.`, kind: 'action' });
  return state;
}

/** Run the days until something needs you (or until the day asked for). */
export function continueSim(prev: GameState, opts: RunOpts = {}): GameState {
  if (blocked(prev)) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  let reason: string | undefined;
  // A decision that blocks the clock stops it the same day, whether or not a reason was given.
  for (let i = 0; i < TUNING.maxDays && !reason && !blocked(state); i++) {
    reason = tick(state, rng, opts.quiet);
    if (!reason && opts.untilDay !== undefined && state.day >= opts.untilDay) reason = opts.untilLabel ?? 'Paused';
  }
  state.seed = rng.seed();
  state.stopReason = reason ?? 'Paused';
  return state;
}

/** Advance exactly one day. */
export function stepDay(prev: GameState, opts: RunOpts = {}): GameState {
  if (blocked(prev)) return prev;
  const state = structuredClone(prev);
  carry(prev.city, state.city);
  const rng = makeRng(state.seed);
  state.stopReason = tick(state, rng, opts.quiet) ?? (opts.untilDay !== undefined && state.day >= opts.untilDay ? (opts.untilLabel ?? 'Paused') : 'Paused');
  state.seed = rng.seed();
  return state;
}

/** Known milestones ahead, soonest first. */
export function upcoming(state: GameState, limit = 6) {
  const items: { day: number; title: string; kind: 'meeting' | 'action' | 'election' }[] = [];
  const byDay = new Map<number, number>();
  for (const p of pendingProposals(state)) byDay.set(p.voteDay, (byDay.get(p.voteDay) ?? 0) + 1);
  for (const [d, n] of byDay) items.push({ day: d, title: `${isState(placeOf(state)) ? cap(bodyName(placeOf(state))) : 'Council meeting'}: ${n} vote${n > 1 ? 's' : ''}`, kind: 'meeting' });
  for (const a of state.schedule) items.push({ day: actionEndDay(a), title: a.background ? 'Your bill is drafted' : a.slots > 3 ? `${actionDef(a.defId).name} ends` : actionDef(a.defId).name, kind: 'action' });
  const pol = state.politics;
  if (pol.removalDay) items.push({ day: pol.removalDay, title: isState(placeOf(state)) ? 'Impeachment vote' : 'Removal hearing', kind: 'election' });
  if (pol.recallDay) items.push({ day: pol.recallDay, title: 'Recall election', kind: 'election' });
  if (state.race?.debateDay) items.push({ day: state.race.debateDay, title: 'Debate', kind: 'election' });
  if (state.career.target && !state.race) {
    const office = placeDef(state.career.target).title.toLowerCase();
    if (state.day < openingDay(state)) items.push({ day: openingDay(state), title: `The race for ${office} opens`, kind: 'election' });
    else if (canDeclare(state)) items.push({ day: filingDeadline(state), title: `Last day to file for ${office}`, kind: 'election' });
  }
  items.push({ day: state.race?.electionDay ?? state.term.electionDay, title: state.race || state.seat === 'mayor' ? 'Election Day' : 'Your seat is up', kind: 'election' });
  return items.filter((i) => i.day > state.day).sort((a, b) => a.day - b.day).slice(0, limit);
}
