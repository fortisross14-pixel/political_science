// The mayor's office: departments and money move the city slowly; you write the budget, sign or
// veto what the council passes, issue directives and appoint department heads (DESIGN §5).
import { billDef, BUDGET_BILL } from '../data/bills';
import { BLOC_BUDGET, DEPTS, deptDef, directiveDef, HEAD_NAMES } from '../data/cityhall';
import { MEMBER_SEEDS, WARDS } from '../data/watertown';
import { dayOf, electionDay, formatDay, nextMeeting, ymd } from './calendar';
import { nudgeFav, syncRecognition } from './campaign';
import { clamp, makeRng, pick, type Rng } from './rng';
import { addRecord, applyStats, message } from './sim';
import type { Appointee, CityHall, CouncilMember, DeptId, GameState, IndicatorId, Ward } from './types';

export const CITY = {
  /** Property tax: $k of revenue per mill. */
  perMill: 1300,
  baseRate: 12,
  sales: 8500,
  fees: 2000,
  /** Pensions, debt service, insurance: $k a year. */
  fixed: 7500,
  /** How fast an indicator moves toward what its department can deliver (per day). */
  drift: 0.004,
  approvalPull: 0.02,
};

const DEPT_IDS: DeptId[] = DEPTS.map((d) => d.id);
const TOTAL_POP = WARDS.reduce((s, w) => s + w.population, 0);

// ---------- people ----------

export function makeAppointee(rng: Rng, day: number, quality = 0, used: Set<string> = new Set()): Appointee {
  const free = HEAD_NAMES.filter((n) => !used.has(n));
  const name = pick(rng, free.length ? free : HEAD_NAMES);
  used.add(name);
  return {
    id: `a${Math.floor(rng.next() * 1e9)}`,
    name,
    competence: clamp(Math.round(1.5 + rng.next() * 3 + quality), 1, 5),
    loyalty: clamp(0.35 + rng.next() * 0.6, 0, 1),
    scandal: rng.next() ** 2,
    since: day,
  };
}

function freshCandidates(rng: Rng, day: number, used: Set<string>): Appointee[] {
  return [makeAppointee(rng, day, 0.6, used), makeAppointee(rng, day, 0, used), makeAppointee(rng, day, -0.4, used)];
}

/** Names already on the team or on a shortlist, so nobody appears twice. */
function namesInUse(ch: CityHall): Set<string> {
  const used = new Set<string>();
  for (const id of DEPT_IDS) {
    if (ch.depts[id].head) used.add(ch.depts[id].head!.name);
    for (const c of ch.candidates[id] ?? []) used.add(c.name);
  }
  return used;
}

// ---------- taking office ----------

/** The mayor-elect is sworn in on 1 January. */
export function takeOffice(prev: GameState): GameState {
  if (prev.career.chapterDone !== 'Mayor of Watertown') return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const year = ymd(state.day).y + 1;
  state.day = dayOf(year, 0, 1);
  state.career = { ...state.career, office: 'mayor', chapterDone: undefined };
  state.term = { start: state.day, electionDay: electionDay(year + 3), number: 1 };
  state.action = undefined;
  state.queue = [];
  state.pending = undefined;
  state.stopReason = undefined;
  state.budget = undefined;
  state.race = undefined;
  // Bills before the old council die with the session.
  for (const b of state.bills) if (b.status === 'committee') b.status = 'failed';
  // Your old seat goes to its previous holder; colleagues remember how you treated them.
  const seed = MEMBER_SEEDS.find((m) => m.wardId === state.player.wardId)!;
  if (!state.members.some((m) => m.id === seed.id)) {
    const ward = state.wards.find((w) => w.id === seed.wardId)!;
    const { tilt, ...rest } = seed;
    const stances = { ...ward.opinion };
    for (const [k, v] of Object.entries(tilt)) stances[k as keyof typeof stances] = clamp(stances[k as keyof typeof stances] + v, -2, 2);
    const successor: CouncilMember = { ...rest, stances, relationship: seed.party === state.player.party ? 10 : -10 };
    state.members.push(successor);
  }
  const used = new Set<string>();
  const depts = Object.fromEntries(
    DEPT_IDS.map((id) => [id, { id, funding: deptDef(id).need, head: makeAppointee(rng, state.day, -0.2, used) }]),
  ) as CityHall['depts'];
  const approval: Record<string, number> = {};
  for (const w of WARDS) approval[w.id] = clamp(55 + state.wardOpinion[w.id]!.fav * 40, 30, 80);
  state.cityHall = {
    depts,
    taxRate: CITY.baseRate,
    stateAid: 4000,
    approval,
    candidates: Object.fromEntries(DEPT_IDS.map((id) => [id, freshCandidates(rng, state.day, used)])) as CityHall['candidates'],
    directives: [],
    toSign: [],
    vetoes: 0,
    budgetFailures: 0,
    debtService: 0,
  };
  syncCityApproval(state);
  for (const w of WARDS) state.wardOpinion[w.id]!.rec = Math.max(state.wardOpinion[w.id]!.rec, 0.7);
  syncRecognition(state);
  state.record = 0;
  state.lastDone = {};
  state.seed = rng.seed();
  message(state, {
    title: 'Sworn in as Mayor of Watertown',
    line: 'Five departments, a $30 million budget and a council that will test you.',
    body:
      'You inherited the old mayor’s department heads: review them in Team. The City tab shows every department, its funding and what it does to the city — ' +
      'underfunding shows up slowly, in potholes and patrols. In April you write the budget; the council votes in June. ' +
      'You no longer vote in council: you propose laws, and you sign or veto what they pass.',
    kind: 'info',
  });
  return state;
}

// ---------- money ----------

export function finances(state: GameState) {
  const ch = state.cityHall!;
  const property = ch.taxRate * CITY.perMill;
  const lawCost = state.laws.reduce((s, l) => s + billDef(l.defId).cost, 0);
  const deptTotal = DEPT_IDS.reduce((s, id) => s + ch.depts[id].funding, 0);
  const revenue = property + CITY.sales * (0.9 + state.city.indicators.jobs / 500) + ch.stateAid + CITY.fees;
  const debt = ch.debtService ?? 0;
  const spending = deptTotal + CITY.fixed + lawCost + debt;
  return { property, sales: revenue - property - ch.stateAid - CITY.fees, aid: ch.stateAid, fees: CITY.fees, revenue, deptTotal, lawCost, fixed: CITY.fixed, debt, spending, balance: revenue - spending };
}

/** What a department can deliver: the level its indicator drifts toward. */
export function deptTarget(state: GameState, id: DeptId, funding = state.cityHall!.depts[id].funding, taxRate = state.cityHall!.taxRate): number {
  const d = state.cityHall!.depts[id];
  const ratio = funding / deptDef(id).need;
  const comp = d.head ? d.head.competence : 1.5;
  let t = 50 + clamp(30 * (ratio - 1), -18, 14) + (comp - 3) * 4.5;
  const ind = deptDef(id).indicator;
  if (ind === 'affordability') t -= (taxRate - CITY.baseRate) * 1.5;
  if (ind === 'jobs') t -= (taxRate - CITY.baseRate) * 0.8;
  return clamp(t, 5, 95);
}

// ---------- approval by ward ----------

export function wardApprovalTarget(state: GameState, w: Ward): number {
  const ch = state.cityHall!;
  let mood = 0;
  const map: Record<IndicatorId, keyof Ward['salience']> = { jobs: 'business', safety: 'policing', roads: 'spending', affordability: 'housing', quality: 'environment' };
  for (const [ind, issue] of Object.entries(map) as [IndicatorId, keyof Ward['salience']][]) {
    const v = state.city.indicators[ind] + lawShift(state, ind);
    mood += (0.4 + w.salience[issue]) * (v - 50) * 0.22;
  }
  const tax = -(ch.taxRate - CITY.baseRate) * (1 + w.salience.spending) * 1.4;
  const broke = state.city.reserve < 0 ? -6 : 0;
  return clamp(47 + mood + tax + broke + state.record + (state.stats.integrity - 60) * 0.06, 5, 95);
}

function lawShift(state: GameState, id: IndicatorId) {
  let total = 0;
  for (const law of state.laws)
    for (const fx of billDef(law.defId).effects)
      if (fx.indicator === id) total += fx.delta * clamp((state.day - law.enacted - fx.startsIn) / Math.max(1, fx.rampDays), 0, 1);
  return total;
}

export function syncCityApproval(state: GameState) {
  const ch = state.cityHall!;
  state.stats.approval = WARDS.reduce((s, w) => s + ch.approval[w.id]! * w.population, 0) / TOTAL_POP;
}

/** Move approval in every ward (with headroom), e.g. from an event. */
export function nudgeCityApproval(state: GameState, delta: number) {
  const ch = state.cityHall!;
  for (const w of WARDS) {
    const a = ch.approval[w.id]!;
    ch.approval[w.id] = clamp(a + delta * (delta > 0 ? (100 - a) / 50 : a / 50), 0, 100);
  }
  syncCityApproval(state);
}

/** Every ward judges something you did by its own opinions. */
export function judgeCitywide(state: GameState, positions: Partial<Record<keyof Ward['opinion'], number>>, k: number) {
  const ch = state.cityHall!;
  for (const w of WARDS) {
    let view = 0;
    for (const [key, pos] of Object.entries(positions)) {
      const issue = key as keyof Ward['opinion'];
      view += (pos ?? 0) * w.opinion[issue] * w.salience[issue];
    }
    ch.approval[w.id] = clamp(ch.approval[w.id]! + view * k, 0, 100);
    nudgeFav(state, w.id, view * 0.02 * Math.sign(k));
  }
  syncCityApproval(state);
}

/** Population-weighted view of a bill across the city (positive: the city wants it). */
export function cityView(_state: GameState, positions: Partial<Record<keyof Ward['opinion'], number>>): number {
  let v = 0;
  for (const w of WARDS) {
    let view = 0;
    for (const [key, pos] of Object.entries(positions)) {
      const issue = key as keyof Ward['opinion'];
      view += (pos ?? 0) * w.opinion[issue] * w.salience[issue];
    }
    v += (view * w.population) / TOTAL_POP;
  }
  return v;
}

// ---------- the daily beat ----------

/** Called every day while you are mayor. Returns a stop reason if something needs you. */
export function tickMayor(state: GameState, rng: Rng): string | undefined {
  const ch = state.cityHall!;
  // Departments pull their indicators toward what they can deliver.
  for (const id of DEPT_IDS) {
    const ind = deptDef(id).indicator;
    const v = state.city.indicators[ind];
    state.city.indicators[ind] = clamp(v + (deptTarget(state, id) - v) * CITY.drift + (rng.next() - 0.5) * 0.25, 0, 100);
  }
  // Money in, money out.
  state.city.reserve += finances(state).balance / 365;
  // Ward approval drifts toward how the city is doing; ward goodwill follows approval.
  for (const w of WARDS) {
    const a = ch.approval[w.id]!;
    ch.approval[w.id] = clamp(a + (wardApprovalTarget(state, w) - a) * CITY.approvalPull, 0, 100);
    const o = state.wardOpinion[w.id]!;
    o.fav += ((ch.approval[w.id]! - 50) / 60 - o.fav) * 0.01;
    o.rec = Math.max(o.rec, 0.7); // everyone knows the mayor
  }
  syncCityApproval(state);
  syncRecognition(state);
  // Running out of money is an emergency (at most every six months).
  if (state.city.reserve < 0 && state.day - (ch.lastCrisis ?? -999) > 180) {
    ch.lastCrisis = state.day;
    state.pending = { kind: 'event', eventId: 'm-fiscal-crisis' };
    return 'Fiscal emergency';
  }
  // People: scandals and resignations.
  for (const id of DEPT_IDS) {
    const head = ch.depts[id].head;
    if (!head) continue;
    if (rng.next() < head.scandal * 0.0006) {
      state.pending = { kind: 'event', eventId: 'dept-scandal', deptId: id };
      return `Scandal at ${deptDef(id).name}`;
    }
    if (rng.next() < (1 - head.loyalty) * 0.0004) {
      state.pending = { kind: 'event', eventId: 'head-quits', deptId: id };
      return `${head.name} is leaving`;
    }
  }
  return undefined;
}

// ---------- the budget ----------

export function openMayorBudget(state: GameState) {
  state.pending = { kind: 'mayor-budget' };
}

/** How much a council member likes your budget proposal (added to their vote score). */
export function budgetSupportScore(state: GameState, m: CouncilMember): number {
  const ch = state.cityHall!;
  const p = ch.proposal;
  if (!p) return 0;
  const prefs = BLOC_BUDGET[m.bloc]!;
  let score = 1; // everyone wants a budget
  for (const id of DEPT_IDS) {
    const change = (p.funding[id] - ch.depts[id].funding) / deptDef(id).need;
    score += (prefs.depts[id] ?? 0) * change * 6;
    // Their own ward's priorities: cutting something they care about hurts.
    const ward = WARDS.find((w) => w.id === m.wardId)!;
    const issue = { police: 'policing', works: 'spending', parks: 'environment', housing: 'housing', econ: 'business' }[id] as keyof Ward['salience'];
    score += change * ward.salience[issue] * 2;
  }
  score += prefs.tax * (p.taxRate - ch.taxRate);
  // A budget that runs a deficit worries everyone.
  const bal = proposedBalance(state, p.funding, p.taxRate);
  if (bal < 0) score += bal / 800;
  return score;
}

export function proposedBalance(state: GameState, funding: Record<DeptId, number>, taxRate: number) {
  const f = finances(state);
  const depts = DEPT_IDS.reduce((s, id) => s + funding[id], 0);
  return f.revenue + (taxRate - state.cityHall!.taxRate) * CITY.perMill - (depts + f.fixed + f.lawCost);
}

export function submitBudget(prev: GameState, funding: Record<DeptId, number>, taxRate: number): GameState {
  if (prev.pending?.kind !== 'mayor-budget') return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const year = ymd(state.day).y;
  const voteDay = nextMeeting(dayOf(year, 5, 1) - 1);
  const noise: Record<string, number> = {};
  for (const m of state.members) noise[m.id] = (rng.next() - 0.5) * 1.0;
  const uid = state.nextUid++;
  state.bills.push({ uid, defId: BUDGET_BILL.id, sponsor: 'player', introduced: state.day, voteDay, status: 'committee', lobby: {}, noise });
  state.cityHall!.proposal = { funding, taxRate, billUid: uid, year };
  state.pending = undefined;
  state.stopReason = undefined;
  state.seed = rng.seed();
  message(state, {
    title: `Your FY${year + 1} budget is before the council`,
    line: `Vote on ${formatDay(voteDay, false)}. Lobby members who are on the fence.`,
    kind: 'vote',
  });
  return state;
}

export function settleMayorBudget(state: GameState, passed: boolean, lines: string[]) {
  const ch = state.cityHall!;
  const p = ch.proposal;
  if (!p) return;
  if (passed) {
    const taxUp = p.taxRate - ch.taxRate;
    for (const id of DEPT_IDS) ch.depts[id].funding = p.funding[id];
    ch.taxRate = p.taxRate;
    if (taxUp > 0) nudgeCityApproval(state, -taxUp * 2);
    lines.push(`Your budget takes effect 1 July.${taxUp > 0 ? ' Homeowners noticed the tax increase.' : taxUp < 0 ? ' Homeowners like the tax cut.' : ''}`);
    applyStats(state, { pc: 5 });
  } else {
    ch.budgetFailures++;
    nudgeCityApproval(state, -3);
    addRecord(state, -4);
    applyStats(state, { pc: -10 });
    lines.push('Your budget failed. The city runs on last year’s numbers, and the papers call it a defeat.');
  }
  ch.proposal = undefined;
}

// ---------- signing and vetoing ----------

export function signOrVeto(prev: GameState, sign: boolean): GameState {
  if (prev.pending?.kind !== 'sign') return prev;
  const state = structuredClone(prev);
  const ch = state.cityHall!;
  const uid = (state.pending as { kind: 'sign'; billUid: number }).billUid;
  const bill = state.bills.find((b) => b.uid === uid)!;
  const def = billDef(bill.defId);
  ch.toSign = ch.toSign.filter((u) => u !== uid);
  const sponsor = state.members.find((m) => m.id === bill.sponsor);
  if (sign) {
    state.laws.push({ billUid: uid, defId: bill.defId, enacted: state.day });
    judgeCitywide(state, def.positions, 0.8);
    if (sponsor) sponsor.relationship = clamp(sponsor.relationship + 8, -100, 100);
    message(state, { title: `You signed: ${def.title}`, line: 'It is now law.', kind: 'result' });
  } else {
    ch.vetoes++;
    const yes = bill.result?.yes ?? 0;
    if (sponsor) sponsor.relationship = clamp(sponsor.relationship - 15, -100, 100);
    if (yes >= 5) {
      // Override: five of seven.
      state.laws.push({ billUid: uid, defId: bill.defId, enacted: state.day });
      applyStats(state, { pc: -10 });
      for (const m of state.members) if (bill.result?.votes[m.id] === 'yes') m.relationship = clamp(m.relationship - 5, -100, 100);
      message(state, { title: `Veto overridden: ${def.title}`, line: `The council had ${yes} votes. It becomes law anyway.`, kind: 'result' });
    } else {
      judgeCitywide(state, def.positions, -0.8);
      message(state, { title: `You vetoed: ${def.title}`, line: `With only ${yes} votes, the council can’t override.`, kind: 'result' });
    }
  }
  state.pending = ch.toSign.length ? { kind: 'sign', billUid: ch.toSign[0]! } : undefined;
  state.stopReason = undefined;
  return state;
}

// ---------- directives ----------

export function issueDirective(state: GameState, rng: Rng, id: string): string {
  const ch = state.cityHall!;
  const d = directiveDef(id);
  if (ch.directives.some((x) => x.id === id)) return 'That directive is already in force.';
  ch.directives.push({ id, day: state.day });
  for (const [ind, delta] of Object.entries(d.indicators) as [IndicatorId, number][])
    state.city.indicators[ind] = clamp(state.city.indicators[ind] + delta, 0, 100);
  state.city.reserve -= d.cost;
  judgeCitywide(state, d.positions, 0.8);
  if (rng.next() < d.legalRisk) state.chains.push({ day: state.day + 45 + Math.floor(rng.next() * 60), eventId: 'directive-lawsuit' });
  return `${d.name}: signed and in force.`;
}

// ---------- appointments ----------

export function appoint(prev: GameState, deptId: DeptId, candidateId: string): GameState {
  const ch = prev.cityHall;
  if (!ch) return prev;
  const cand = ch.candidates[deptId].find((c) => c.id === candidateId);
  if (!cand || prev.stats.pc < 10) return prev;
  const state = structuredClone(prev);
  const hall = state.cityHall!;
  const rng = makeRng(state.seed);
  const old = hall.depts[deptId].head;
  hall.depts[deptId].head = { ...cand, since: state.day };
  hall.candidates[deptId] = [];
  hall.candidates[deptId] = freshCandidates(rng, state.day, namesInUse(hall));
  applyStats(state, { pc: -10, recognition: 1 });
  message(state, {
    title: `${cand.name} runs ${deptDef(deptId).name}`,
    line: old ? `${old.name} is out. The council confirmed your pick.` : 'The council confirmed your pick.',
    kind: 'result',
  });
  state.seed = rng.seed();
  return state;
}

/** What the player sees of a candidate's competence before hiring: a range of stars. */
export function competenceRange(a: Appointee): [number, number] {
  return [Math.max(1, a.competence - 1), Math.min(5, a.competence + (a.competence % 2 === 0 ? 0 : 1))];
}

/** Apply mayor-specific effects of an event option. */
export function applyMayorEffects(
  state: GameState,
  fx: { indicators?: Partial<Record<IndicatorId, number>>; cityCost?: number; fireHead?: boolean; headLoyalty?: number; council?: number; taxChange?: number; deptCut?: number; borrow?: number },
  deptId?: DeptId,
) {
  const ch = state.cityHall;
  if (!ch) return;
  for (const [ind, delta] of Object.entries(fx.indicators ?? {}) as [IndicatorId, number][])
    state.city.indicators[ind] = clamp(state.city.indicators[ind] + delta, 0, 100);
  if (fx.cityCost) state.city.reserve -= fx.cityCost;
  if (fx.council) for (const m of state.members) m.relationship = clamp(m.relationship + fx.council, -100, 100);
  if (fx.taxChange) ch.taxRate = clamp(ch.taxRate + fx.taxChange, 6, 20);
  if (fx.deptCut) for (const id of DEPT_IDS) ch.depts[id].funding = Math.round(ch.depts[id].funding * (1 - fx.deptCut));
  if (fx.borrow) {
    state.city.reserve += fx.borrow;
    ch.debtService = (ch.debtService ?? 0) + fx.borrow * 0.09; // ~12 years at 4.5%
  }
  if (deptId && ch.depts[deptId].head) {
    if (fx.headLoyalty) ch.depts[deptId].head!.loyalty = clamp(ch.depts[deptId].head!.loyalty + fx.headLoyalty, 0, 1);
    if (fx.fireHead) {
      const name = ch.depts[deptId].head!.name;
      ch.depts[deptId].head = undefined;
      message(state, { title: `${name} is out`, line: `${deptDef(deptId).name} has no head. Appoint one in Team.`, kind: 'info' });
    } else if (fx.headLoyalty === undefined && ch.depts[deptId].head) {
      // A scandal survived lowers the chance of the next one.
      ch.depts[deptId].head!.scandal *= 0.5;
    }
  }
  addRecord(state, 0);
}

export { DEPT_IDS };

/** Expected council support for a budget you are still writing: chance per member. */
export function budgetForecast(state: GameState, funding: Record<DeptId, number>, taxRate: number) {
  const ch = state.cityHall!;
  const saved = ch.proposal;
  ch.proposal = { funding, taxRate, billUid: -1, year: 0 };
  const rows = state.members.map((m) => {
    const score = budgetSupportScore(state, m) + m.relationship / 40 + 0.3 + ((state.deals[m.id]?.theyOwe ?? 0) > 0 ? 4 : 0);
    return { member: m, p: 1 / (1 + Math.exp(-score * 1.3)) };
  });
  ch.proposal = saved;
  return { rows, expectedYes: rows.reduce((s, r) => s + r.p, 0) };
}
