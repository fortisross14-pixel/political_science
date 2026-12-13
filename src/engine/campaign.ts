// Campaigns: ward opinion of you, races, polls, opponents, debates and election night.
// The vote model follows Political Chronicle's (liked × known + known + party fit, softmax with
// an undecided option). Opponents choose moves with utility scoring (ai-behavior-trees-utility-ai).
import { WARDS } from '../data/watertown';
import { dayOf, electionDay, formatDay, weekday, ymd } from './calendar';
import { clamp, makeRng, pick, type Rng } from './rng';
import { addRecord, applyStats, member, message, playerWard } from './sim';
import type { Candidate, GameState, Night, OfficeKind, Party, Race, Ward } from './types';

export const CAMPAIGN = {
  mayorYear: 2028,
  openingDay: dayOf(2028, 0, 12),
  filingDeadline: dayOf(2028, 5, 1),
  undecided: 0.45,
  temperature: 0.5,
  nightSteps: 12,
};

const PARTY_LEAN: Record<Party, number> = { D: -0.4, R: 0.4, I: 0 };
const wardById = (id: string): Ward => WARDS.find((w) => w.id === id)!;
/** Ward partisan position on the same -1..1 scale as candidates. */
const wardPos = (w: Ward) => w.lean * 2 - 0.6;
const weight = (id: string) => wardById(id).population;

// ---------- the player's standing across the city ----------

export function initWardOpinion(state: GameState) {
  state.wardOpinion = Object.fromEntries(
    WARDS.map((w) => [w.id, w.id === state.player.wardId ? { rec: 0.6, fav: 0.15 } : { rec: 0.06, fav: 0 }]),
  );
  syncRecognition(state);
}

/** Citywide recognition stat (0..100) = population-weighted ward recognition. */
export function syncRecognition(state: GameState) {
  const total = WARDS.reduce((s, w) => s + w.population, 0);
  state.stats.recognition = (WARDS.reduce((s, w) => s + w.population * state.wardOpinion[w.id]!.rec, 0) / total) * 100;
}

export function nudgeRec(state: GameState, wardId: string, gain: number) {
  const o = state.wardOpinion[wardId]!;
  o.rec = clamp(o.rec + gain * (1 - o.rec), 0, 1);
}

export function nudgeFav(state: GameState, wardId: string, delta: number) {
  const o = state.wardOpinion[wardId]!;
  const headroom = 1 - Math.max(0, o.fav * Math.sign(delta));
  o.fav = clamp(o.fav + delta * headroom, -1, 1);
}

/** Recognition gained citywide, in points of the 0..100 stat. Spread over every ward. */
export function gainRecognitionEverywhere(state: GameState, points: number) {
  for (const w of WARDS) {
    if (points >= 0) nudgeRec(state, w.id, points / 100);
    else state.wardOpinion[w.id]!.rec = clamp(state.wardOpinion[w.id]!.rec + points / 100, 0, 1);
  }
  syncRecognition(state);
}

/** Daily: recognition fades toward a floor (higher at home). */
export function decayOpinion(state: GameState) {
  for (const w of WARDS) {
    const o = state.wardOpinion[w.id]!;
    const floor = w.id === state.player.wardId ? 0.45 : 0.04;
    if (o.rec > floor) o.rec -= (o.rec - floor) * 0.003;
    o.fav *= 0.9995;
  }
  syncRecognition(state);
}

/** A council vote shifts how every ward sees you, a little. */
export function voteEchoes(state: GameState, positions: Partial<Record<keyof Ward['opinion'], number>>, sign: number) {
  if (!sign) return;
  for (const w of WARDS) {
    let view = 0;
    for (const [k, pos] of Object.entries(positions)) {
      const key = k as keyof Ward['opinion'];
      view += (pos ?? 0) * w.opinion[key] * w.salience[key];
    }
    nudgeFav(state, w.id, view * 0.02 * sign * (0.3 + state.wardOpinion[w.id]!.rec));
  }
}

// ---------- the vote model ----------

function playerAsCandidate(state: GameState, office: OfficeKind): Candidate {
  const lean = PARTY_LEAN[state.player.party];
  return {
    id: 'you',
    name: state.player.name,
    party: state.player.party,
    lean,
    player: true,
    incumbent: office === 'council',
    rec: {},
    fav: {},
    funds: state.stats.funds,
    blurb: 'You',
  };
}

function recFav(state: GameState, race: Race, c: Candidate, wardId: string): [number, number] {
  if (!c.player) return [c.rec[wardId] ?? 0, c.fav[wardId] ?? 0];
  const o = state.wardOpinion[wardId]!;
  let fav = o.fav + (state.stats.integrity - 60) / 200;
  let rec = o.rec;
  if (state.cityHall) {
    // An incumbent mayor is judged on the job, ward by ward.
    fav = 0.4 * fav + 0.6 * clamp((state.cityHall.approval[wardId]! - 50) / 30, -1, 1);
    return [Math.max(rec, 0.8), clamp(fav, -1, 1)];
  }
  if (wardId === state.player.wardId) {
    fav = 0.5 * fav + 0.5 * clamp((state.stats.approval - 50) / 30, -1, 1);
    rec = Math.max(rec, 0.6);
  }
  void race;
  return [rec, clamp(fav, -1, 1)];
}

function utility(state: GameState, race: Race, c: Candidate, wardId: string): number {
  const [rec, fav] = recFav(state, race, c, wardId);
  const fit = 1 - Math.abs(c.lean - wardPos(wardById(wardId))) / 1.2;
  let u = 1.6 * fav * rec + 0.6 * rec + 0.4 * fit;
  if (c.incumbent) {
    if (c.player && race.office === 'council') u += 3 * (state.stats.approval / 100 - 0.5);
    else if (c.player && state.cityHall) u += 3 * (state.cityHall.approval[wardId]! / 100 - 0.5);
    else u += 0.3;
  }
  return u;
}

/** Vote intention in one ward: shares per candidate plus undecided (sum 1). */
export function wardIntention(state: GameState, race: Race, wardId: string): { shares: number[]; undecided: number } {
  const us = race.candidates.map((c) => utility(state, race, c, wardId));
  const all = [...us, CAMPAIGN.undecided];
  const max = Math.max(...all);
  const ex = all.map((u) => Math.exp((u - max) / CAMPAIGN.temperature));
  const sum = ex.reduce((a, b) => a + b, 0);
  return { shares: ex.slice(0, -1).map((e) => e / sum), undecided: ex[ex.length - 1]! / sum };
}

/** Race-wide intention, weighted by population. */
export function raceIntention(state: GameState, race: Race) {
  const total = race.wards.reduce((s, w) => s + weight(w), 0);
  const shares = race.candidates.map(() => 0);
  let undecided = 0;
  for (const w of race.wards) {
    const i = wardIntention(state, race, w);
    i.shares.forEach((x, k) => (shares[k]! += (x * weight(w)) / total));
    undecided += (i.undecided * weight(w)) / total;
  }
  return { shares, undecided };
}

/** Decided-only shares (sum 1), used for "if the election were today". */
export function decided(shares: number[]) {
  const s = shares.reduce((a, b) => a + b, 0) || 1;
  return shares.map((x) => x / s);
}

export function winChance(state: GameState, race: Race): number {
  const d = decided(raceIntention(state, race).shares);
  const best = Math.max(...d.slice(1));
  const daysLeft = Math.max(0, race.electionDay - state.day);
  const sd = 0.045 + daysLeft * 0.0008;
  return clamp(normCdf((d[0]! - best) / sd), 0.01, 0.99);
}

function normCdf(z: number) {
  // Abramowitz–Stegun approximation.
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

// ---------- starting races ----------

function opponent(id: string, name: string, party: Party, blurb: string, funds: number, recAll: number, fav: number, home?: string, incumbent = false): Candidate {
  const rec: Record<string, number> = {};
  const favs: Record<string, number> = {};
  for (const w of WARDS) {
    rec[w.id] = w.id === home ? Math.max(recAll, 0.6) : recAll;
    favs[w.id] = fav + (w.id === home ? 0.15 : 0);
  }
  return { id, name, party, lean: PARTY_LEAN[party], rec, fav: favs, funds, blurb, incumbent };
}

export function canDeclareForMayor(state: GameState): boolean {
  return (
    state.career.office === 'council' &&
    !state.race &&
    ymd(state.day).y === CAMPAIGN.mayorYear &&
    state.day <= CAMPAIGN.filingDeadline &&
    !state.career.history.some((h) => h.office === 'mayor' && h.year === CAMPAIGN.mayorYear)
  );
}

export function startMayorRace(state: GameState, rng: Rng) {
  const retiring = state.career.mayorRetires ?? true;
  const year = CAMPAIGN.mayorYear;
  let thursday = dayOf(year, 9, 1);
  while (weekday(thursday) !== 4) thursday++;
  const candidates = [playerAsCandidate(state, 'mayor')];
  if (!retiring) {
    candidates.push(opponent('deluca', state.mayor.name, state.mayor.party, 'The incumbent. Everyone knows him; not everyone likes him.', 24000, 0.85, -0.04, undefined, true));
  } else {
    const rivals = state.members.filter((m) => m.party === 'R' || m.bloc === 'business');
    const m = rivals.length ? pick(rng, rivals) : pick(rng, state.members);
    candidates.push(opponent(m.id, m.name, m.party, `Your council colleague from ${wardById(m.wardId).name}.`, 15000, 0.22, 0.1, m.wardId));
  }
  candidates.push(opponent('pike', 'Sharon Pike', 'I', 'Owns three car dealerships. Spends her own money.', 25000, 0.15, 0.02));
  state.race = {
    office: 'mayor',
    wards: WARDS.map((w) => w.id),
    electionDay: electionDay(year),
    debateDay: thursday + 14,
    candidates,
    polls: [],
    tokens: 2,
    log: [],
  };
  message(state, {
    title: 'You are running for mayor',
    line: `Election Day is ${formatDay(state.race.electionDay)}. ${candidates.length - 1} opponents.`,
    body:
      'Campaign actions are now in the Actions tab: rallies and door-knocking in any ward, TV ads, attack ads. Watch the Campaign tab for polls. ' +
      'If you lose, you keep your council seat.',
    kind: 'info',
  });
  pollNow(state, rng);
}

export function startMayorReelection(state: GameState, rng: Rng) {
  const year = ymd(state.term.electionDay).y;
  let thursday = dayOf(year, 9, 1);
  while (weekday(thursday) !== 4) thursday++;
  const you = playerAsCandidate(state, 'mayor');
  you.incumbent = true;
  const rivals = state.members.filter((m) => m.relationship < 10);
  const m = rivals.length ? pick(rng, rivals) : pick(rng, state.members);
  const challenger = opponent(m.id, m.name, m.party, `Council member from ${wardById(m.wardId).name}. Says City Hall has lost its way.`, 18000, 0.35, 0.08, m.wardId);
  state.race = {
    office: 'mayor',
    wards: WARDS.map((w) => w.id),
    electionDay: state.term.electionDay,
    debateDay: thursday + 14,
    candidates: [you, challenger],
    polls: [],
    tokens: 2,
    log: [],
  };
  message(state, {
    title: `${m.name} is running for mayor`,
    line: `Your record is on the ballot on ${formatDay(state.race.electionDay, false)}.`,
    body: 'As the incumbent, voters judge you ward by ward on how the city is doing. Campaigning still helps; neglecting the city while you campaign does not.',
    kind: 'info',
  });
  pollNow(state, rng);
}

export function startCouncilRace(state: GameState, rng: Rng) {
  const ward = playerWard(state);
  const party: Party = state.player.party === 'R' ? 'D' : 'R';
  const names = ['Mike Garrow', 'Linda Stoddard', 'Chris Pelletier', 'Joanne Babcock', 'Dave Ferris'];
  const c = opponent('challenger', pick(rng, names), party, `Challenging you in ${ward.name}.`, 6000, 0.35, 0.12, undefined);
  state.race = {
    office: 'council',
    wards: [ward.id],
    electionDay: state.term.electionDay,
    candidates: [playerAsCandidate(state, 'council'), c],
    polls: [],
    tokens: 2,
    log: [],
  };
  message(state, {
    title: `${c.name} is running against you`,
    line: `Your seat is up on ${formatDay(state.race.electionDay, false)}. Campaign in your ward.`,
    kind: 'info',
  });
  pollNow(state, rng);
}

// ---------- the weekly beat: polls and opponents ----------

export function pollNow(state: GameState, rng: Rng) {
  const race = state.race;
  if (!race) return;
  const i = raceIntention(state, race);
  const shares = i.shares.map((x) => clamp(x + (rng.next() - 0.5) * 0.03, 0, 1));
  race.polls.push({ day: state.day, shares });
}

/** Opponents' weekly move: score each option 0..1 and pick by softmax (temperature 0.2). */
export function opponentsAct(state: GameState, rng: Rng) {
  const race = state.race;
  if (!race) return;
  // Before Labor Day, opponents only campaign about once a month.
  const fallStart = dayOf(ymd(race.electionDay).y, 8, 1);
  if (state.day < fallStart && Math.floor(state.day / 7) % 4 !== 0) return;
  const d = decided(raceIntention(state, race).shares);
  race.candidates.forEach((c, idx) => {
    if (c.player) return;
    c.funds += race.office === 'mayor' ? 800 : 200;
    for (const w of race.wards) c.fav[w] = (c.fav[w] ?? 0) * 0.99; // shine wears off
    const options: { score: number; run: () => string }[] = [];
    // Rally where they are least known, weighted by population.
    const maxPop = Math.max(...race.wards.map(weight));
    for (const w of race.wards) {
      const need = 1 - (c.rec[w] ?? 0);
      const size = weight(w) / maxPop;
      options.push({
        score: Math.sqrt(need * size) * 0.8,
        run: () => {
          c.rec[w] = clamp((c.rec[w] ?? 0) + 0.08 * (1 - (c.rec[w] ?? 0)), 0, 1);
          c.fav[w] = clamp((c.fav[w] ?? 0) + 0.02, -1, 1);
          return `${c.name} held a rally in ${wardById(w).name}.`;
        },
      });
    }
    if (c.funds >= 5000 && race.office === 'mayor') {
      const avgNeed = race.wards.reduce((s, w) => s + 1 - (c.rec[w] ?? 0), 0) / race.wards.length;
      options.push({
        score: 0.4 + avgNeed * 0.5,
        run: () => {
          c.funds -= 5000;
          for (const w of race.wards) {
            c.rec[w] = clamp((c.rec[w] ?? 0) + 0.05 * (1 - (c.rec[w] ?? 0)), 0, 1);
            c.fav[w] = clamp((c.fav[w] ?? 0) + 0.01, -1, 1);
          }
          return `${c.name} is on TV all week.`;
        },
      });
    }
    // Attack whoever leads them, when behind.
    const behind = clamp((d[0]! - d[idx]!) * 4, 0, 1);
    if (c.funds >= 3000 && behind > 0) {
      options.push({
        score: behind * 0.9,
        run: () => {
          c.funds -= 3000;
          for (const w of race.wards) nudgeFav(state, w, -0.03);
          for (const w of race.wards) c.fav[w] = clamp((c.fav[w] ?? 0) - 0.01, -1, 1); // backlash
          return `${c.name} ran an attack ad against you.`;
        },
      });
    }
    // Softmax pick (subtract the max first so exp never overflows).
    const max = Math.max(...options.map((o) => o.score));
    const ex = options.map((o) => Math.exp((o.score - max) / 0.2));
    let r = rng.next() * ex.reduce((a, b) => a + b, 0);
    const choice = options.find((_, k) => (r -= ex[k]!) <= 0) ?? options[0]!;
    race.log.unshift({ day: state.day, text: choice.run() });
  });
  race.log.length = Math.min(race.log.length, 30);
}

// ---------- campaign actions (finished by the clock) ----------

export function finishCampaignAction(state: GameState, defId: string, wardId?: string): string {
  const race = state.race;
  if (!race) return 'The campaign is over.';
  switch (defId) {
    case 'rally': {
      const w = wardId!;
      nudgeRec(state, w, 0.12);
      nudgeFav(state, w, 0.05);
      syncRecognition(state);
      return `A good crowd in ${wardById(w).name}.`;
    }
    case 'doors': {
      const w = wardId!;
      nudgeRec(state, w, 0.08);
      nudgeFav(state, w, 0.09);
      race.tokens = Math.min(6, race.tokens + 1);
      syncRecognition(state);
      return race.tokens < 6
        ? `Three days of doors in ${wardById(w).name}. Volunteers signed up for Election Day (+1 get-out-the-vote team).`
        : `Three days of doors in ${wardById(w).name}. Your Election Day teams are full (6).`;
    }
    case 'tv-ad':
      for (const w of race.wards) {
        nudgeRec(state, w, 0.07);
        nudgeFav(state, w, 0.025);
      }
      syncRecognition(state);
      return 'Your ad ran on every channel in the North Country.';
    case 'attack-ad': {
      const d = decided(raceIntention(state, race).shares);
      let target = 1;
      d.forEach((x, k) => k > 0 && x > d[target]! && (target = k));
      const c = race.candidates[target]!;
      for (const w of race.wards) {
        c.fav[w] = clamp((c.fav[w] ?? 0) - 0.08, -1, 1);
        nudgeFav(state, w, -0.015);
      }
      applyStats(state, { integrity: -2 });
      return `Your ad hit ${c.name} hard. Some voters didn't like the tone.`;
    }
  }
  return 'Done.';
}

// ---------- the debate ----------

export const DEBATE_OPTIONS = [
  { label: 'Go on the attack', line: 'Pin the front-runner on their record. Risky.' },
  { label: 'Talk policy', line: 'Calm, prepared, specific. Safe.' },
  { label: 'Tell Watertown stories', line: 'Warm and local. Works if they already like you.' },
];

export function chooseDebate(prev: GameState, index: number): GameState {
  if (prev.pending?.kind !== 'debate' || !prev.race) return prev;
  const state = structuredClone(prev);
  const race = state.race!;
  const rng = makeRng(state.seed);
  let text = '';
  if (index === 0) {
    if (rng.next() < 0.55) {
      const d = decided(raceIntention(state, race).shares);
      let t = 1;
      d.forEach((x, k) => k > 0 && x > d[t]! && (t = k));
      for (const w of race.wards) race.candidates[t]!.fav[w] = clamp((race.candidates[t]!.fav[w] ?? 0) - 0.1, -1, 1);
      text = `You landed the punch. ${race.candidates[t]!.name} stumbled.`;
    } else {
      for (const w of race.wards) nudgeFav(state, w, -0.05);
      text = 'It came across as mean. The papers called it a cheap shot.';
    }
  } else if (index === 1) {
    for (const w of race.wards) {
      nudgeFav(state, w, 0.035);
      nudgeRec(state, w, 0.05);
    }
    text = 'Solid and serious. Nobody will remember a line, but you looked ready.';
  } else {
    const liked = race.wards.reduce((s, w) => s + state.wardOpinion[w]!.fav, 0) / race.wards.length;
    if (rng.next() < 0.45 + liked) {
      for (const w of race.wards) nudgeFav(state, w, 0.06);
      text = 'The room laughed with you. Clips are everywhere.';
    } else {
      for (const w of race.wards) nudgeFav(state, w, -0.02);
      text = 'The stories fell flat. People wanted answers.';
    }
  }
  syncRecognition(state);
  state.seed = rng.seed();
  state.pending = undefined;
  state.stopReason = undefined;
  message(state, { title: 'Debate night', line: text, kind: 'result' });
  return state;
}

// ---------- election night ----------

export function startNight(state: GameState, rng: Rng) {
  const race = state.race!;
  const common = race.candidates.map(() => (rng.next() - 0.5) * 0.03);
  const wards = race.wards.map((id, k) => {
    const i = wardIntention(state, race, id);
    const dec = decided(i.shares).map((x, c) => Math.max(0.01, x + common[c]! + (rng.next() - 0.5) * 0.05));
    const shares = decided(dec);
    return {
      id,
      shares,
      start: race.wards.length === 1 ? 1 : Math.floor(rng.next() * 4) + (k % 2),
      length: 3 + Math.floor(rng.next() * 4),
      skew: race.candidates.map(() => (rng.next() - 0.5) * 0.12),
      turnout: weight(id),
    };
  });
  state.night = { step: 0, wards, tokens: race.tokens, mobilized: [] };
  state.pending = { kind: 'night' };
}

export function counted(night: Night, w: Night['wards'][number]) {
  return clamp((night.step - w.start) / w.length, 0, 1);
}

/** What the screen shows for a ward: shares drift from skewed early returns to the truth. */
export function shownShares(night: Night, w: Night['wards'][number]) {
  const k = counted(night, w);
  return decided(w.shares.map((s, c) => Math.max(0.001, s + w.skew[c]! * (1 - k))));
}

export function nightTotals(state: GameState) {
  const night = state.night!;
  const race = state.race!;
  const est = decided(race.polls[race.polls.length - 1]?.shares ?? race.candidates.map(() => 1));
  const totalW = night.wards.reduce((s, w) => s + w.turnout, 0);
  const countedShares = race.candidates.map(() => 0);
  let countedW = 0;
  const expected = race.candidates.map(() => 0);
  for (const w of night.wards) {
    const k = counted(night, w);
    const shown = shownShares(night, w);
    countedW += k * w.turnout;
    shown.forEach((x, c) => {
      countedShares[c]! += x * k * w.turnout;
      expected[c]! += (x * k + est[c]! * (1 - k)) * (w.turnout / totalW);
    });
  }
  const reported = countedW / totalW;
  const current = countedW > 0 ? countedShares.map((x) => x / countedW) : race.candidates.map(() => 0);
  const best = Math.max(...expected.slice(1));
  const sd = 0.06 * (1 - reported) + 0.004;
  const needle = reported >= 1 ? (current[0]! > Math.max(...current.slice(1)) ? 1 : 0) : normCdf((expected[0]! - best) / sd);
  return { reported, current, needle };
}

export function wardCalled(night: Night, w: Night['wards'][number]): number | undefined {
  const k = counted(night, w);
  if (k <= 0) return undefined;
  const s = shownShares(night, w);
  const order = s.map((x, i) => [x, i] as const).sort((a, b) => b[0] - a[0]);
  const lead = order[0]![0] - order[1]![0];
  return k >= 1 || lead > 0.09 * (1 - k) + 0.02 ? order[0]![1] : undefined;
}

export function nightAdvance(prev: GameState): GameState {
  if (prev.pending?.kind !== 'night' || !prev.night) return prev;
  const state = structuredClone(prev);
  state.night!.step++;
  if (state.night!.wards.every((w) => counted(state.night!, w) >= 1)) return finishNight(state);
  return state;
}

export function nightMobilize(prev: GameState, wardId: string): GameState {
  const n = prev.night;
  if (prev.pending?.kind !== 'night' || !n || n.tokens <= 0) return prev;
  const w = n.wards.find((x) => x.id === wardId);
  if (!w || counted(n, w) >= 1) return prev;
  const state = structuredClone(prev);
  const night = state.night!;
  const ward = night.wards.find((x) => x.id === wardId)!;
  const left = 1 - counted(night, ward);
  ward.shares[0] = ward.shares[0]! + 0.025 * left;
  ward.shares = decided(ward.shares);
  night.tokens--;
  night.mobilized.push(wardId);
  return state;
}

function finishNight(state: GameState): GameState {
  const race = state.race!;
  const night = state.night!;
  const totalW = night.wards.reduce((s, w) => s + w.turnout, 0);
  const totals = race.candidates.map((_, c) => night.wards.reduce((s, w) => s + w.shares[c]! * w.turnout, 0) / totalW);
  const won = totals[0]! > Math.max(...totals.slice(1));
  const year = ymd(state.day).y;
  state.career.history.push({ year, office: race.office, result: won ? 'won' : 'lost', share: totals[0]! });
  state.pending = undefined;
  state.night = undefined;
  state.race = undefined;
  state.stopReason = undefined;
  const pct = `${(totals[0]! * 100).toFixed(1)}%`;
  if (race.office === 'mayor' && state.cityHall) {
    if (won) {
      state.term = { start: state.day, electionDay: electionDay(year + 4), number: state.term.number + 1 };
      addRecord(state, 2);
      message(state, { title: 'Four more years!', line: `Watertown re-elects you with ${pct}.`, kind: 'result' });
    } else {
      state.gameOver = `Watertown voted you out with ${pct}.`;
      message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
    }
  } else if (race.office === 'mayor') {
    if (won) {
      state.career.chapterDone = 'Mayor of Watertown';
      message(state, { title: 'You are the next mayor of Watertown!', line: `You won with ${pct}.`, kind: 'result' });
      applyStats(state, { recognition: 10 });
    } else {
      message(state, { title: 'You lost the mayor’s race', line: `${pct} wasn’t enough. You keep your council seat.`, kind: 'result' });
      applyStats(state, { pc: -10 });
    }
  } else if (won) {
    state.term = { start: state.day, electionDay: electionDay(year + 4), number: state.term.number + 1 };
    addRecord(state, 2);
    message(state, { title: 'Re-elected!', line: `${playerWard(state).name} sends you back with ${pct}.`, kind: 'result' });
  } else {
    state.gameOver = `You lost your seat in ${playerWard(state).name} with ${pct}.`;
    message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
  }
  return state;
}

// ---------- the opening ----------

export function answerOpening(prev: GameState, run: boolean): GameState {
  if (prev.pending?.kind !== 'opening') return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  state.pending = undefined;
  state.stopReason = undefined;
  if (run) startMayorRace(state, rng);
  else {
    state.career.declinedMayor = true;
    message(state, { title: 'Not this time', line: `You can still declare until ${formatDay(CAMPAIGN.filingDeadline, false)} (Actions).`, kind: 'info' });
  }
  state.seed = rng.seed();
  return state;
}

export function declareForMayor(state: GameState, rng: Rng): string {
  if (!canDeclareForMayor(state)) return 'Too late to file for mayor.';
  startMayorRace(state, rng);
  return 'You filed your petitions. You are running for mayor.';
}

/** Name of a candidate for display. */
export const candidateName = (state: GameState, c: Candidate) => (c.player ? `${state.player.name} (you)` : c.name);
export const memberName = (state: GameState, id: string) => member(state, id).name;
