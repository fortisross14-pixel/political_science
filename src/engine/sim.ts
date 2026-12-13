// The daily simulation: Continue runs day by day until something needs you.
import { actionDef } from '../data/actions';
import { billDef, POOL, IDEAS, BUDGET_BILL } from '../data/bills';
import { projectDef } from '../data/projects';
import { EVENTS, eventDef } from '../data/events';
import { ISSUES, MAYOR, MEMBER_SEEDS, WARDS } from '../data/watertown';
import { dayOf, electionDay, formatDay, isMeetingDay, nextMeeting, weekday, ymd } from './calendar';
import {
  CAMPAIGN,
  canDeclareForMayor,
  declareForMayor,
  decayOpinion,
  finishCampaignAction,
  gainRecognitionEverywhere,
  initWardOpinion,
  nudgeFav,
  opponentsAct,
  pollNow,
  raceIntention,
  decided,
  startCouncilRace,
  startMayorReelection,
  startNight,
  voteEchoes,
  winChance,
} from './campaign';
import { clamp, makeRng, pick, weighted, type Rng } from './rng';
import {
  budgetSupportScore,
  issueDirective,
  judgeCitywide,
  nudgeCityApproval,
  openMayorBudget,
  settleMayorBudget,
  applyMayorEffects,
  tickMayor,
} from './mayor';
import { directiveDef } from '../data/cityhall';
import type {
  DeptId,
  Bill,
  CouncilMember,
  GameState,
  IndicatorId,
  Message,
  Party,
  ScheduledAction,
  Stats,
  Vote,
  Ward,
} from './types';

export const TUNING = {
  eventChancePerDay: 0.1,
  approvalPull: 0.02,
  moodScale: 0.15,
  recordDecay: 0.998,
  recordCap: 20,
  pcPerDay: 0.35,
  energyPerDay: 1.5,
  billChancePerMeeting: 0.9,
  maxDaysPerContinue: 400,
};

// ---------- setup ----------

export function newGame(name: string, party: Party, wardId: string, seed = Date.now() % 2 ** 31): GameState {
  const wards = structuredClone(WARDS);
  const members: CouncilMember[] = MEMBER_SEEDS.filter((m) => m.wardId !== wardId).map(({ tilt, ...m }) => {
    const ward = wards.find((w) => w.id === m.wardId)!;
    const stances = { ...ward.opinion };
    for (const [k, v] of Object.entries(tilt)) stances[k as keyof typeof stances] = clamp(stances[k as keyof typeof stances] + v, -2, 2);
    return { ...m, stances, relationship: m.party === party ? 15 : -5 };
  });
  let state: GameState = {
    version: 1,
    seed,
    day: 0,
    player: { name, party, wardId },
    stats: { approval: 52, recognition: 8, pc: 40, energy: 80, funds: 2000, integrity: 70 },
    record: 0,
    city: { indicators: { jobs: 46, safety: 52, roads: 44, affordability: 55, quality: 50 }, reserve: 4000 },
    wards,
    members,
    mayor: structuredClone(MAYOR),
    bills: [],
    laws: [],
    nextUid: 1,
    inbox: [],
    queue: [],
    chains: [],
    lastDone: {},
    deals: {},
    projects: [],
    wardOpinion: {},
    career: { office: 'council', history: [], mayorRaceYear: CAMPAIGN.mayorYear },
    history: [{ day: 0, approval: 52 }],
    term: { start: 0, electionDay: electionDay(2030), number: 1 },
  };
  initWardOpinion(state);
  const rng = makeRng(seed);
  const first = nextMeeting(-1);
  introduceBill(state, rng, 'pothole-blitz', 'mayor', first);
  introduceBill(state, rng, 'police-overtime', 'mayor', nextMeeting(first));
  introduceBill(state, rng, 'riverfront-trail', pick(rng, state.members.filter((m) => m.bloc !== 'neighborhood')).id, nextMeeting(first));
  state.seed = rng.seed();
  const ward = playerWard(state);
  state = message(state, {
    title: `Sworn in for ${ward.name}`,
    line: `You're the new council member for ${ward.name}. First meeting: ${formatDay(first, false)}.`,
    body:
      'Press Continue (or Space) to let the days pass. The clock stops when something needs you: a council vote, a call, a finished task. ' +
      'Schedule actions in the Actions tab. Keep your ward happy, build a name citywide, and get ready for the next step.',
    kind: 'info',
  });
  return state;
}

// ---------- helpers ----------

export function playerWard(state: GameState): Ward {
  return state.wards.find((w) => w.id === state.player.wardId)!;
}

export function member(state: GameState, id: string): CouncilMember {
  const m = state.members.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown member ${id}`);
  return m;
}

export function sponsorName(state: GameState, sponsor: string): string {
  if (sponsor === 'mayor') return state.mayor.name;
  if (sponsor === 'player') return 'You';
  return member(state, sponsor).name;
}

export function message(state: GameState, m: Omit<Message, 'id' | 'day' | 'read'>): GameState {
  const id = (state.inbox[0]?.id ?? 0) + 1;
  state.inbox.unshift({ ...m, id, day: state.day, read: false });
  if (state.inbox.length > 200) state.inbox.length = 200;
  return state;
}

export function applyStats(state: GameState, fx: Partial<Stats>) {
  const s = state.stats;
  // Moves get harder near the extremes.
  const a = fx.approval ?? 0;
  if (state.cityHall) {
    if (a) nudgeCityApproval(state, a);
  } else s.approval = clamp(s.approval + a * (a > 0 ? (100 - s.approval) / 50 : s.approval / 50), 0, 100);
  if (fx.recognition) gainRecognitionEverywhere(state, fx.recognition);
  s.pc = clamp(s.pc + (fx.pc ?? 0), 0, 100);
  s.energy = clamp(s.energy + (fx.energy ?? 0), 0, 100);
  s.funds = Math.max(0, s.funds + (fx.funds ?? 0));
  s.integrity = clamp(s.integrity + (fx.integrity ?? 0), 0, 100);
}

export function addRecord(state: GameState, x: number) {
  state.record = clamp(state.record + x, -TUNING.recordCap, TUNING.recordCap);
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

// ---------- bills and the council ----------

function introduceBill(state: GameState, rng: Rng, defId: string, sponsor: string, voteDay: number): Bill {
  const noise: Record<string, number> = {};
  for (const m of state.members) noise[m.id] = (rng.next() - 0.5) * 1.2;
  const bill: Bill = { uid: state.nextUid++, defId, sponsor, introduced: state.day, voteDay, status: 'committee', lobby: {}, noise };
  state.bills.push(bill);
  return bill;
}

/** What a bill does on each issue. The budget's push on spending depends on the mayor's plan. */
export function billPositions(state: GameState, defId: string): Partial<Record<keyof Ward['opinion'], number>> {
  if (defId === BUDGET_BILL.id && state.cityHall) return {};
  if (defId === BUDGET_BILL.id) return { spending: (state.budget?.change ?? 2) / 2.5 };
  return billDef(defId).positions;
}

/** Chance (0..1) that a member votes yes. */
export function supportChance(state: GameState, bill: Bill, m: CouncilMember): number {
  let score = 0;
  for (const [issue, pos] of Object.entries(billPositions(state, bill.defId))) score += (pos ?? 0) * m.stances[issue as keyof typeof m.stances] * 0.6;
  if (bill.defId === BUDGET_BILL.id) score += state.cityHall?.proposal ? budgetSupportScore(state, m) : 1; // everyone wants a budget
  if (bill.sponsor === 'player' && state.cityHall) score += 0.3; // the mayor's agenda gets a hearing
  if (bill.sponsor === 'player' && (state.deals[m.id]?.theyOwe ?? 0) > 0) score += 4;
  if (bill.sponsor === 'mayor') score += (m.mayorLoyalty - 0.5) * 1.5 + (m.party === state.mayor.party ? 0.4 : -0.2);
  else if (bill.sponsor === 'player') score += m.relationship / 40;
  else if (bill.sponsor === m.id) score += 3;
  else score += member(state, bill.sponsor).bloc === m.bloc ? 0.5 : 0;
  score += (bill.lobby[m.id] ?? 0) + (bill.noise[m.id] ?? 0);
  return sigmoid(score * 1.3);
}

export type Lean = 'Yes' | 'Lean yes' | 'Undecided' | 'Lean no' | 'No';
export function leanLabel(p: number): Lean {
  if (p >= 0.8) return 'Yes';
  if (p >= 0.6) return 'Lean yes';
  if (p > 0.4) return 'Undecided';
  if (p > 0.2) return 'Lean no';
  return 'No';
}

/** Expected yes votes among colleagues (the player's vote is added by the caller). */
export function whipCount(state: GameState, bill: Bill) {
  const rows = state.members.map((m) => ({ member: m, p: supportChance(state, bill, m) }));
  const expectedYes = rows.reduce((s, r) => s + r.p, 0);
  return { rows, expectedYes };
}

/** How your ward feels about a bill: positive means they want it. */
export function wardView(state: GameState, defId: string): number {
  const ward = playerWard(state);
  let v = defId === BUDGET_BILL.id ? (state.budget?.projects.length ?? 0) * 1.2 : 0;
  for (const [issue, pos] of Object.entries(billPositions(state, defId))) {
    const k = issue as keyof typeof ward.opinion;
    v += (pos ?? 0) * ward.opinion[k] * ward.salience[k];
  }
  return v;
}

export function billsDueOn(state: GameState, day: number): Bill[] {
  return state.bills.filter((b) => b.status === 'committee' && b.voteDay === day);
}

/** Resolve the council meeting with the player's votes. */
export function castVotes(prev: GameState, votes: Record<number, Vote>): GameState {
  if (prev.pending?.kind !== 'meeting') return prev;
  const state = structuredClone(prev);
  holdMeeting(state, (state.pending as { kind: 'meeting'; billUids: number[] }).billUids, votes);
  return state;
}

/** As mayor you don't vote: the seven members decide; what they pass comes to your desk. */
function mayorMeeting(state: GameState, rng: Rng, uids: number[], lines: string[]) {
  const ch = state.cityHall!;
  for (const uid of uids) {
    const bill = state.bills.find((b) => b.uid === uid)!;
    const def = billDef(bill.defId);
    const record: Record<string, Vote> = {};
    let yes = 0;
    let no = 0;
    for (const m of state.members) {
      const v: Vote = rng.next() < supportChance(state, bill, m) ? 'yes' : 'no';
      record[m.id] = v;
      if (v === 'yes') yes++;
      else no++;
      const deal = state.deals[m.id];
      if (deal && bill.sponsor === 'player' && deal.theyOwe > 0 && v === 'yes') deal.theyOwe--;
    }
    bill.result = { yes, no, votes: record };
    bill.status = yes > no ? 'passed' : 'failed';
    const title = bill.defId === BUDGET_BILL.id ? 'Your budget' : def.title;
    if (bill.defId === BUDGET_BILL.id) settleMayorBudget(state, bill.status === 'passed', lines);
    else if (bill.sponsor === 'player') {
      if (bill.status === 'passed') {
        state.laws.push({ billUid: bill.uid, defId: bill.defId, enacted: state.day });
        judgeCitywide(state, def.positions, 1);
        applyStats(state, { recognition: 2 });
      } else applyStats(state, { pc: -5 });
    } else if (bill.status === 'passed') ch.toSign.push(bill.uid);
    lines.push(`${title}: ${bill.status === 'passed' ? 'PASSED' : 'FAILED'} ${yes}–${no}${bill.status === 'passed' && bill.sponsor !== 'player' && bill.defId !== BUDGET_BILL.id ? ' (on your desk)' : ''}`);
  }
}

function holdMeeting(state: GameState, uids: number[], votes: Record<number, Vote>) {
  const rng = makeRng(state.seed);
  const lines: string[] = [];
  if (state.cityHall) mayorMeeting(state, rng, uids, lines);
  else for (const uid of uids) {
    const bill = state.bills.find((b) => b.uid === uid)!;
    const def = billDef(bill.defId);
    const pv: Vote = bill.sponsor === 'player' ? 'yes' : (votes[uid] ?? 'abstain');
    const record: Record<string, Vote> = { you: pv };
    let yes = pv === 'yes' ? 1 : 0;
    let no = pv === 'no' ? 1 : 0;
    for (const m of state.members) {
      const v: Vote = rng.next() < supportChance(state, bill, m) ? 'yes' : 'no';
      record[m.id] = v;
      if (v === 'yes') yes++;
      else no++;
      // Colleagues remember how you voted.
      const sameSide = pv !== 'abstain' && pv === v;
      const delta = pv === 'abstain' ? 0 : sameSide ? 3 : -3;
      const sponsorBonus = bill.sponsor === m.id ? (pv === 'yes' ? 10 : pv === 'no' ? -10 : -3) : 0;
      m.relationship = clamp(m.relationship + delta + sponsorBonus, -100, 100);
      // Vote deals: they pay you back, and you pay them back (or break your word).
      const deal = state.deals[m.id];
      if (deal && bill.sponsor === 'player' && deal.theyOwe > 0 && v === 'yes') deal.theyOwe--;
      if (deal && bill.sponsor === m.id && deal.iOwe > 0) {
        deal.iOwe--;
        if (pv === 'yes') m.relationship = clamp(m.relationship + 5, -100, 100);
        else {
          m.relationship = clamp(m.relationship - 30, -100, 100);
          applyStats(state, { integrity: -8 });
          lines.push(`You broke your word to ${m.name}. They won't forget it.`);
        }
      }
    }
    bill.playerVote = pv;
    bill.result = { yes, no, votes: record };
    bill.status = yes > no ? 'passed' : 'failed';
    if (bill.defId === BUDGET_BILL.id) settleBudget(state, rng, bill.status === 'passed', lines);
    else if (bill.status === 'passed') state.laws.push({ billUid: bill.uid, defId: bill.defId, enacted: state.day });
    // Your ward judges your vote.
    const view = wardView(state, bill.defId);
    const wardDelta = pv === 'yes' ? view * 1.2 : pv === 'no' ? -view * 0.8 : -Math.abs(view) * 0.3 - 0.2;
    applyStats(state, { approval: wardDelta });
    addRecord(state, wardDelta * 1.5);
    voteEchoes(state, billPositions(state, bill.defId), pv === 'yes' ? 1 : pv === 'no' ? -1 : 0);
    if (bill.sponsor === 'mayor') applyStats(state, { pc: pv === 'yes' ? 2 : pv === 'no' ? -2 : 0 });
    if (bill.sponsor === 'player' && bill.status === 'passed') applyStats(state, { recognition: 4, approval: 1 });
    lines.push(`${def.title}: ${bill.status === 'passed' ? 'PASSED' : 'FAILED'} ${yes}–${no} (you: ${pv})`);
  }
  state.seed = rng.seed();
  state.pending = state.cityHall?.toSign.length ? { kind: 'sign', billUid: state.cityHall.toSign[0]! } : undefined;
  state.stopReason = undefined;
  message(state, { title: 'Council votes', line: lines[0] ?? 'No votes', body: lines.join('\n'), kind: 'result' });
  afterMeeting(state);
}

// ---------- the budget ----------

function openBudgetSeason(state: GameState, rng: Rng) {
  const year = ymd(state.day).y;
  const change = pick(rng, [-2, 0, 1, 2, 3, 4]);
  const voteDay = nextMeeting(dayOf(year, 5, 1) - 1);
  const bill = introduceBill(state, rng, BUDGET_BILL.id, 'mayor', voteDay);
  state.budget = { year, billUid: bill.uid, change, projects: [], tried: [] };
  message(state, {
    title: `Budget season: FY${year + 1}`,
    line: `The mayor proposes ${change >= 0 ? '+' : ''}${change}% spending. Vote on ${formatDay(voteDay, false)}.`,
    body: 'Until the vote you can fight to write projects for your ward into the budget (Actions → Fight for a ward project). Each costs political capital and needs friends on the council.',
    kind: 'vote',
  });
}

export function budgetOpen(state: GameState): boolean {
  const b = state.budget;
  if (!b) return false;
  return state.bills.find((x) => x.uid === b.billUid)?.status === 'committee';
}

function settleBudget(state: GameState, rng: Rng, passed: boolean, lines: string[]) {
  const b = state.budget;
  if (!b) return;
  if (passed) {
    for (const id of b.projects) {
      state.projects.push({ id, opens: state.day + 60 + Math.floor(rng.next() * 90), done: false });
      state.city.reserve -= projectDef(id).cost;
    }
    lines.push(b.projects.length ? `Your ward gets: ${b.projects.map((p) => projectDef(p).name.toLowerCase()).join(', ')}.` : 'Nothing in it for your ward this year.');
  } else {
    applyStats(state, { pc: -5 });
    lines.push('No budget: the city runs on last year’s numbers and your projects are gone.');
  }
  state.budget = undefined;
}

function afterMeeting(state: GameState) {
  const rng = makeRng(state.seed);
  if (rng.next() < TUNING.billChancePerMeeting) {
    // Bills not yet seen, or that failed more than a year ago, can (re)appear.
    const blocked = new Set(
      state.bills.filter((b) => b.status !== 'failed' || state.day - b.voteDay < 365).map((b) => b.defId),
    );
    for (const l of state.laws) blocked.add(l.defId);
    const fresh = (state.cityHall ? [...POOL, ...IDEAS] : POOL).filter((b) => !blocked.has(b.id));
    if (fresh.length) {
      const def = pick(rng, fresh);
      const sponsor = !state.cityHall && rng.next() < 0.5 ? 'mayor' : pick(rng, state.members).id;
      const bill = introduceBill(state, rng, def.id, sponsor, nextMeeting(state.day, 1));
      message(state, {
        title: `New bill: ${def.title}`,
        line: `${sponsorName(state, sponsor)} introduced it. Vote on ${formatDay(bill.voteDay, false)}.`,
        body: def.line,
        kind: 'vote',
      });
    }
  }
  state.seed = rng.seed();
}

// ---------- the city ----------

export function lawContribution(state: GameState, id: IndicatorId, day = state.day): number {
  let total = 0;
  for (const law of state.laws) {
    for (const fx of billDef(law.defId).effects) {
      if (fx.indicator !== id) continue;
      const t = (day - law.enacted - fx.startsIn) / Math.max(1, fx.rampDays);
      total += fx.delta * clamp(t, 0, 1);
    }
  }
  return total;
}

export function indicator(state: GameState, id: IndicatorId): number {
  return clamp(state.city.indicators[id] + lawContribution(state, id), 0, 100);
}

/** Effects still to land from passed laws. */
export function pendingEffects(state: GameState) {
  const out: { title: string; indicator: IndicatorId; delta: number; startDay: number; fullDay: number; landed: number }[] = [];
  for (const law of state.laws) {
    const def = billDef(law.defId);
    for (const fx of def.effects) {
      const startDay = law.enacted + fx.startsIn;
      const fullDay = startDay + fx.rampDays;
      const landed = clamp((state.day - startDay) / Math.max(1, fx.rampDays), 0, 1);
      out.push({ title: def.title, indicator: fx.indicator, delta: fx.delta, startDay, fullDay, landed });
    }
  }
  return out;
}

function approvalTarget(state: GameState): number {
  const ward = playerWard(state);
  let mood = 0;
  for (const issue of ISSUES) mood += ward.salience[issue.id] * (indicator(state, issue.indicator) - 50) * TUNING.moodScale;
  return clamp(46 + state.record + mood + (state.stats.integrity - 60) * 0.05, 5, 95);
}

// ---------- actions ----------

export function actionError(state: GameState, defId: string): string | undefined {
  const def = actionDef(defId);
  if (defId === 'budget-ask' && !budgetOpen(state)) return 'Budget season opens in April';
  const committedEnergy = [state.action, ...state.queue].reduce((s, a) => s + Math.max(0, a ? actionDef(a.defId).energy : 0), 0);
  if (def.energy > 0 && state.stats.energy - committedEnergy < def.energy) return 'Not enough energy';
  if (def.campaign && !state.race) return 'Only during a campaign';
  const office = def.office ?? 'council';
  if (office !== 'any' && office !== state.career.office) return office === 'mayor' ? 'Mayor only' : 'Council members only';
  if (def.targetDirective && state.cityHall && DIRECTIVE_IDS_LEFT(state) === 0) return 'No directives left';
  if (def.special === 'declare' && !canDeclareForMayor(state)) return state.race ? 'Already running' : 'Only in 2028, before June';
  if (state.stats.funds < def.funds) return 'Not enough money';
  if (state.stats.pc < def.pc) return 'Not enough political capital';
  if (state.queue.length >= 4) return 'Your calendar is full';
  return undefined;
}

const DIRECTIVE_IDS_LEFT = (state: GameState) => 7 - (state.cityHall?.directives.length ?? 0);

export function scheduleAction(prev: GameState, defId: string, target: { memberId?: string; billUid?: number; ideaId?: string; projectId?: string; wardId?: string; directiveId?: string } = {}): GameState {
  const err = actionError(prev, defId);
  if (err) return prev;
  const state = structuredClone(prev);
  const def = actionDef(defId);
  const last = state.queue[state.queue.length - 1] ?? state.action;
  const start = Math.max(state.day + 1, (last?.end ?? state.day) + 1);
  const action: ScheduledAction = { defId, start, end: start + def.days - 1, ...target };
  const extraPc = defId === 'directive' && target.directiveId ? directiveDef(target.directiveId).pc : 0;
  if (state.stats.pc < def.pc + extraPc) return prev;
  applyStats(state, { pc: -def.pc - extraPc, funds: -def.funds });
  if (!state.action) state.action = action;
  else state.queue.push(action);
  return state;
}

export function cancelAction(prev: GameState, index: number): GameState {
  const state = structuredClone(prev);
  const all = [state.action, ...state.queue].filter(Boolean) as ScheduledAction[];
  const victim = all[index];
  if (!victim || victim.start <= state.day) return prev; // started actions can't be cancelled
  applyStats(state, { pc: actionDef(victim.defId).pc, funds: actionDef(victim.defId).funds });
  all.splice(index, 1);
  // Re-pack the rest.
  let cursor = state.day + 1;
  for (const a of all) {
    if (a.start <= state.day) {
      cursor = a.end + 1;
      continue;
    }
    const len = a.end - a.start;
    a.start = cursor;
    a.end = cursor + len;
    cursor = a.end + 1;
  }
  state.action = all[0];
  state.queue = all.slice(1);
  return state;
}

function finishAction(state: GameState, rng: Rng, a: ScheduledAction): string {
  const def = actionDef(a.defId);
  if (def.energy > 0) applyStats(state, { energy: -def.energy });
  // Doing the same thing again soon gives less.
  const since = state.day - (state.lastDone[a.defId] ?? -999);
  const fresh = (cooldown: number) => clamp(since / cooldown, 0.15, 1);
  state.lastDone[a.defId] = state.day;
  switch (a.defId) {
    case 'office-hours': {
      const f = fresh(30);
      applyStats(state, { approval: 1.2 * f });
      return f > 0.6 ? 'A steady line of neighbors. They noticed you showed up.' : 'Only a few people came. You were just here.';
    }
    case 'canvass': {
      const f = fresh(120);
      applyStats(state, { approval: 3 * f, recognition: 0.5 * f });
      return f > 0.6 ? 'Five days of doors. Your ward knows your face now.' : 'Plenty of "you were here already". It helped a little.';
    }
    case 'press': {
      const f = fresh(60);
      if (rng.next() < 0.2) {
        applyStats(state, { recognition: 3 * f, approval: -2 });
        return 'A clumsy line about the North Side made the front page. Everyone knows your name now, not kindly.';
      }
      applyStats(state, { recognition: 5 * f });
      return f > 0.6 ? 'A good profile in the Times. People across the city know your name.' : 'A short quote on page 6. The paper has heard from you lately.';
    }
    case 'coffee': {
      const m = member(state, a.memberId!);
      m.relationship = clamp(m.relationship + 12, -100, 100);
      return `Coffee with ${m.name} went well.`;
    }
    case 'lobby': {
      const m = member(state, a.memberId!);
      const bill = state.bills.find((b) => b.uid === a.billUid);
      if (!bill || bill.status !== 'committee') return `The vote you lobbied ${m.name} on already happened.`;
      const gain = 0.8 + m.relationship / 100;
      bill.lobby[m.id] = (bill.lobby[m.id] ?? 0) + gain;
      return `${m.name} heard you out on ${billDef(bill.defId).title}${gain > 1 ? ' and seemed persuaded' : ''}.`;
    }
    case 'draft': {
      const idea = IDEAS.find((i) => i.id === a.ideaId)!;
      const voteDay = nextMeeting(state.day, 1);
      introduceBill(state, rng, idea.id, 'player', voteDay);
      return `${idea.title} is introduced. It goes to a vote on ${formatDay(voteDay, false)}. Line up your votes.`;
    }
    case 'rally':
    case 'doors':
    case 'tv-ad':
    case 'attack-ad':
      return finishCampaignAction(state, a.defId, a.wardId);
    case 'declare':
      return declareForMayor(state, rng);
    case 'directive':
      return issueDirective(state, rng, a.directiveId!);
    case 'propose': {
      const def = billDef(a.ideaId!);
      const voteDay = nextMeeting(state.day, 1);
      introduceBill(state, rng, def.id, 'player', voteDay);
      return `${def.title} goes before the council on ${formatDay(voteDay, false)}. Lobby the undecided.`;
    }
    case 'press-conf': {
      const f = clamp((state.day - (state.lastDone['press-conf-prev'] ?? -999)) / 30, 0.2, 1);
      state.lastDone['press-conf-prev'] = state.day;
      applyStats(state, { approval: 1.2 * f, recognition: 2 * f });
      return f > 0.6 ? 'Good coverage: your message led the evening news.' : 'The press corps is tired of your podium.';
    }
    case 'town-hall': {
      const ch = state.cityHall!;
      const w = a.wardId ?? state.player.wardId;
      ch.approval[w] = clamp(ch.approval[w]! + 3 * fresh(60), 0, 100);
      nudgeFav(state, w, 0.04);
      return `A packed town hall in ${state.wards.find((x) => x.id === w)!.name}.`;
    }
    case 'deal': {
      const m = member(state, a.memberId!);
      if (rng.next() < clamp(0.5 + m.relationship / 100, 0.1, 0.95)) {
        const d = (state.deals[m.id] ??= { iOwe: 0, theyOwe: 0 });
        d.iOwe++;
        d.theyOwe++;
        return `${m.name} shook on it: they'll back your next bill, and you'll back theirs.`;
      }
      m.relationship = clamp(m.relationship - 3, -100, 100);
      return `${m.name} wasn't interested. Build the relationship first.`;
    }
    case 'budget-ask': {
      const b = state.budget;
      const p = projectDef(a.projectId!);
      if (!b || !budgetOpen(state)) return 'Too late: the budget was already voted on.';
      if (!b.tried.includes(p.id)) b.tried.push(p.id);
      const avgRel = state.members.reduce((s, m) => s + m.relationship, 0) / state.members.length;
      const chance = clamp(0.4 + avgRel / 120 + state.stats.recognition / 300, 0.15, 0.9);
      if (rng.next() < chance) {
        b.projects.push(p.id);
        return `${p.name} is in the budget. Now the budget has to pass.`;
      }
      return `The budget committee said no to ${p.name.toLowerCase()} this year.`;
    }
    case 'fundraiser': {
      const raised = Math.round(1000 + state.stats.recognition * 80);
      applyStats(state, { funds: raised });
      return `You raised $${raised.toLocaleString()}.`;
    }
    case 'rest':
      applyStats(state, { energy: 35 });
      return 'You come back rested.';
  }
  return 'Done.';
}

// ---------- events ----------

export function chooseEventOption(prev: GameState, index: number): GameState {
  if (prev.pending?.kind !== 'event') return prev;
  const state = structuredClone(prev);
  const pending = state.pending as { kind: 'event'; eventId: string; memberId?: string; deptId?: DeptId };
  const ev = eventDef(pending.eventId);
  const opt = ev.options[index];
  if (!opt) return prev;
  const { relationship, followUp, deal, indicators, cityCost, fireHead, headLoyalty, council, taxChange, deptCut, borrow, ...stats } = opt.effects;
  applyMayorEffects(state, { indicators, cityCost, fireHead, headLoyalty, council, taxChange, deptCut, borrow }, pending.deptId);
  if (deal && pending.memberId) {
    const d = (state.deals[pending.memberId] ??= { iOwe: 0, theyOwe: 0 });
    d.iOwe++;
    d.theyOwe++;
  }
  applyStats(state, stats);
  if (stats.approval) addRecord(state, stats.approval * 0.1);
  if (relationship && pending.memberId) {
    const m = member(state, pending.memberId);
    m.relationship = clamp(m.relationship + relationship, -100, 100);
  }
  if (followUp) state.chains.push({ day: state.day + followUp.inDays, eventId: followUp.eventId });
  state.pending = undefined;
  state.stopReason = undefined;
  message(state, { title: ev.title, line: `You chose: ${opt.label}.`, kind: 'event' });
  return state;
}

// ---------- elections ----------

export function reelectionChance(state: GameState): number {
  if (state.race) return winChance(state, state.race);
  const money = Math.min(state.stats.funds / 15000, 1) * 0.4;
  return sigmoid((state.stats.approval - 54) / 5 + money);
}

export function resolveElection(prev: GameState): GameState {
  if (prev.pending?.kind !== 'election') return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const won = rng.next() < reelectionChance(state);
  state.seed = rng.seed();
  state.pending = undefined;
  if (won) {
    const nextYear = ymd(state.term.electionDay).y + 4;
    state.term = { start: state.day, electionDay: electionDay(nextYear), number: state.term.number + 1 };
    message(state, { title: 'Re-elected!', line: `${playerWard(state).name} sends you back for term ${state.term.number}.`, kind: 'result' });
  } else {
    state.gameOver = `You lost your seat in ${playerWard(state).name}.`;
    message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
  }
  return state;
}

// ---------- the clock ----------

/** Advance one day. Returns a stop reason, or undefined to keep going. */
function tick(state: GameState, rng: Rng): string | undefined {
  state.day++;
  const s = state.stats;

  // Slow forces.
  let mayorStop: string | undefined;
  state.record *= TUNING.recordDecay;
  if (state.cityHall) mayorStop = tickMayor(state, rng);
  else {
    for (const id of Object.keys(state.city.indicators) as IndicatorId[]) {
      const v = state.city.indicators[id];
      state.city.indicators[id] = clamp(v + (rng.next() - 0.5) * 0.3 + (50 - v) * 0.001, 0, 100);
    }
    for (const law of state.laws) state.city.reserve -= billDef(law.defId).cost / 365;
    decayOpinion(state);
    s.approval = clamp(s.approval + (approvalTarget(state) - s.approval) * TUNING.approvalPull, 0, 100);
  }
  if (mayorStop) return mayorStop;
  s.pc = clamp(s.pc + TUNING.pcPerDay, 0, 100);
  if (!state.action || state.action.start > state.day) s.energy = clamp(s.energy + TUNING.energyPerDay, 0, 100);

  // Mondays: small donations and the weekly summary.
  if (weekday(state.day) === 1 && state.race) {
    opponentsAct(state, rng);
    pollNow(state, rng);
    const race = state.race;
    const d = decided(raceIntention(state, race).shares);
    const lead = race.candidates.map((c, i) => [c, d[i]!] as const).sort((a, b) => b[1] - a[1]);
    message(state, {
      title: 'New poll',
      line: lead.map(([c, x]) => `${c.player ? 'You' : c.name} ${(x * 100).toFixed(0)}%`).join(' · '),
      body: race.log.slice(0, 3).map((l) => l.text).join('\n'),
      kind: 'summary',
    });
  }
  if (weekday(state.day) === 1) {
    s.funds += Math.round(s.recognition * 4);
    const last = state.history[state.history.length - 1]!;
    state.history.push({ day: state.day, approval: s.approval });
    const d = s.approval - last.approval;
    message(state, {
      title: 'Week in review',
      line: `${state.cityHall ? 'Citywide' : 'Ward'} approval ${s.approval.toFixed(0)}% (${d >= 0 ? '+' : ''}${d.toFixed(1)}).`,
      kind: 'summary',
    });
  }

  // Your scheduled action.
  let stop: string | undefined;
  const a = state.action;
  if (a && a.end === state.day) {
    const result = finishAction(state, rng, a);
    message(state, { title: `${actionDef(a.defId).name}: done`, line: result, kind: 'action' });
    state.action = state.queue.shift();
    stop = `${actionDef(a.defId).name} finished`;
  }

  // Budget season opens on 1 April.
  const today = ymd(state.day);
  if (today.m === 3 && today.d === 1) {
    if (state.cityHall) {
      openMayorBudget(state);
      return 'Write the city budget';
    }
    openBudgetSeason(state, rng);
    stop = 'Budget season opens';
  }

  // Ward projects open.
  for (const p of state.projects) {
    if (p.done || p.opens > state.day) continue;
    p.done = true;
    const def = projectDef(p.id);
    applyStats(state, { approval: def.approval, recognition: 1 });
    nudgeFav(state, state.player.wardId, 0.05);
    addRecord(state, def.approval * 0.8);
    if (def.indicator) state.city.indicators[def.indicator.id] = clamp(state.city.indicators[def.indicator.id] + def.indicator.delta, 0, 100);
    message(state, { title: `Ribbon cutting: ${def.name}`, line: 'You cut the ribbon in front of your neighbors. They remember who fought for it.', kind: 'result' });
    stop = `Ribbon cutting: ${def.name}`;
  }

  // The mayor's seat opens (or not) in January of the mayoral year.
  if (state.day === CAMPAIGN.openingDay && state.career.office === 'council' && !state.race) {
    state.career.mayorRetires = rng.next() < (state.inbox.some((m) => m.title === 'A rumor about the mayor') ? 0.85 : 0.6);
    state.pending = { kind: 'opening' };
    return 'The mayor’s race';
  }

  // Your seat: challengers appear on 1 September of the election year.
  const elec = ymd(state.term.electionDay);
  if (!state.race && state.day === dayOf(elec.y, 8, 1)) {
    if (state.cityHall) startMayorReelection(state, rng);
    else startCouncilRace(state, rng);
    stop = state.cityHall ? 'Your re-election campaign begins' : 'A challenger for your seat';
  }

  // Debate night and Election Day.
  if (state.race?.debateDay === state.day) {
    state.pending = { kind: 'debate' };
    return 'Debate night';
  }
  if (state.race && state.day === state.race.electionDay) {
    startNight(state, rng);
    return 'Election night';
  }

  // Council meeting.
  if (isMeetingDay(state.day)) {
    const due = billsDueOn(state, state.day);
    // As mayor, only meetings with your own bills stop the clock (to watch the vote).
    if (due.length && state.cityHall && !due.some((b) => b.sponsor === 'player')) {
      holdMeeting(state, due.map((b) => b.uid), {});
      if (state.pending) return 'A bill is on your desk';
    } else if (due.length) {
      state.pending = { kind: 'meeting', billUids: due.map((b) => b.uid) };
      return `Council meeting: ${due.length} vote${due.length > 1 ? 's' : ''}`;
    }
    if (!due.length) {
      message(state, { title: 'Council meeting', line: 'No votes tonight. Committee reports only.', kind: 'info' });
      afterMeeting(state);
    }
  }

  // Follow-up events, then random ones.
  const chainIdx = state.chains.findIndex((c) => c.day <= state.day);
  if (chainIdx >= 0) {
    const [c] = state.chains.splice(chainIdx, 1);
    state.pending = { kind: 'event', eventId: c!.eventId };
    return eventDef(c!.eventId).title;
  }
  if (rng.next() < TUNING.eventChancePerDay) {
    const office = state.career.office;
    const ev = weighted(rng, EVENTS.filter((e) => !e.chainOnly && ((e.office ?? 'council') === office || e.office === 'any')));
    state.pending = { kind: 'event', eventId: ev.id, memberId: ev.member ? pick(rng, state.members).id : undefined };
    return ev.title;
  }
  return stop;
}

/** Run the days until something needs the player. */
export function continueSim(prev: GameState): GameState {
  if (prev.pending || prev.gameOver || prev.career.chapterDone) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  let reason: string | undefined;
  for (let i = 0; i < TUNING.maxDaysPerContinue && !reason; i++) reason = tick(state, rng);
  state.seed = rng.seed();
  state.stopReason = reason ?? 'Paused';
  return state;
}

/** Advance exactly one day (stops early if something happens). */
export function stepDay(prev: GameState): GameState {
  if (prev.pending || prev.gameOver || prev.career.chapterDone) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  state.stopReason = tick(state, rng) ?? 'Paused';
  state.seed = rng.seed();
  return state;
}

/** Known upcoming milestones, soonest first. */
export function upcoming(state: GameState, limit = 6) {
  const items: { day: number; title: string; kind: 'meeting' | 'action' | 'election' }[] = [];
  if (state.race?.debateDay) items.push({ day: state.race.debateDay, title: 'Mayoral debate', kind: 'election' });
  if (state.day < CAMPAIGN.openingDay && state.career.office === 'council') items.push({ day: CAMPAIGN.openingDay, title: 'Mayor’s race opens', kind: 'election' });
  if (canDeclareForMayor(state)) items.push({ day: CAMPAIGN.filingDeadline, title: 'Last day to run for mayor', kind: 'election' });
  const voteDays = new Set(state.bills.filter((b) => b.status === 'committee').map((b) => b.voteDay));
  for (const d of voteDays) {
    const n = billsDueOn(state, d).length;
    items.push({ day: d, title: `Council meeting: ${n} vote${n > 1 ? 's' : ''}`, kind: 'meeting' });
  }
  for (const a of [state.action, ...state.queue]) if (a) items.push({ day: a.end, title: `${actionDef(a.defId).name} ends`, kind: 'action' });
  items.push(state.race ? { day: state.race.electionDay, title: state.race.office === 'mayor' ? 'Mayoral election' : 'Election Day', kind: 'election' } : { day: state.term.electionDay, title: state.cityHall ? 'Mayoral election' : 'Your seat is up', kind: 'election' });
  return items.filter((i) => i.day > state.day).sort((a, b) => a.day - b.day).slice(0, limit);
}
