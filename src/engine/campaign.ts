// Campaigns: races, polls, opponents, the debate and election night, district by district.
// Vote model after Political Chronicle; opponents pick moves by utility scoring.
import { GROUP_IDS, GROUPS } from '../world/groups';
import { clamp } from '../world/model';
import { cap, memberTitle, placeDef } from '../world/places';
import type { PlaceDef } from '../world/types';
import { dayOf, electionDay, formatDay, weekday, ymd } from './calendar';
import { addRecord, districtApproval, finish, gain, message, nudgeFav, nudgeRec, ownerOf, placeOf, push, recognizeAll, sharesIn, syncRecognition } from './core';
import { makeRng, pick, type Rng } from './rng';
import type { Candidate, GameState, Night, NightDistrict, Party, Race, Seat } from './types';

export const CAMPAIGN = { undecided: 0.45, temperature: 0.5, ecPersonal: 0.24, ecParty: 0.35, ecFatigue: 0.05 };
export const openingDay = (state: GameState) => dayOf(state.career.mayorYear, 0, 12);
export const filingDeadline = (state: GameState) => dayOf(state.career.mayorYear, 5, 1);

const PARTY_LEAN: Record<Party, number> = { D: -0.4, R: 0.4, I: 0 };
const OUTSIDERS = ['Sharon Pike', 'Victor Amato', 'Gloria Mendez', 'Neil Thackeray', 'Bonnie Yates'];
const NOMINEES = ['Sen. Catherine Marsh', 'Sen. William Tolliver', 'Gov. Andrea Castillo', 'Sen. Robert Kincaid'];
const CHALLENGERS = ['Mike Garrow', 'Linda Stoddard', 'Chris Pelletier', 'Joanne Babcock', 'Dave Ferris'];

const districtOf = (state: GameState, id: string) => {
  const p = ownerOf(state, id);
  return p.districts.find((d) => d.id === id) ?? p.caucuses!.find((d) => d.id === id)!;
};
export const evOf = (state: GameState, id: string) => districtOf(state, id).ev ?? 0;
const weightOf = (state: GameState, id: string) => districtOf(state, id).weight;
export const districtName = (state: GameState, id: string) => districtOf(state, id).name;

/** A district's partisan position, from the place and the people who live there. */
export function districtLean(state: GameState, id: string): number {
  const sh = sharesIn(state, id);
  const owner = ownerOf(state, id);
  let x = owner.lean + 0.5 * (owner.districts.find((d) => d.id === id)?.tilt ?? 0);
  for (const g of GROUP_IDS) x += 1.5 * sh[g] * GROUPS[g].lean;
  return clamp(x, -1, 1);
}

// ---------- the vote model ----------

function playerCandidate(state: GameState, incumbent: boolean): Candidate {
  return { id: 'you', name: state.player.name, party: state.player.party, lean: PARTY_LEAN[state.player.party], player: true, incumbent, rec: {}, fav: {}, funds: state.stats.funds, blurb: 'You' };
}

function recFav(state: GameState, c: Candidate, id: string): [number, number] {
  if (!c.player) return [c.rec[id] ?? 0, c.fav[id] ?? 0];
  const o = state.opinion[id]!;
  const fav = 0.5 * o.fav + 0.5 * clamp((districtApproval(state, id) - 50) / 30, -1, 1) + (state.stats.integrity - 60) / 200;
  const home = ownerOf(state, id).id === state.placeId;
  const rec = !home ? o.rec : state.seat === 'mayor' ? Math.max(o.rec, 0.8) : id === state.player.districtId ? Math.max(o.rec, 0.6) : o.rec;
  return [rec, clamp(fav, -1, 1)];
}

function utility(state: GameState, c: Candidate, id: string): number {
  const [rec, fav] = recFav(state, c, id);
  const fit = 1 - Math.abs(c.lean - districtLean(state, id)) / 1.2;
  let u = 1.6 * fav * rec + 0.6 * rec + 0.4 * fit;
  if (c.incumbent) u += c.player ? 3 * (districtApproval(state, id) / 100 - 0.5) : 0.3;
  return u;
}

export function districtIntention(state: GameState, race: Race, id: string) {
  let us = race.candidates.map((c) => utility(state, c, id));
  if (race.ec) {
    // A presidential race is half decided before it starts: the state's party first, the candidates second.
    const lean = districtLean(state, id);
    const fits = race.candidates.map((c) => 1 - Math.abs(c.lean - lean) / 1.2);
    const mu = us.reduce((a, b) => a + b, 0) / us.length;
    const mf = fits.reduce((a, b) => a + b, 0) / fits.length;
    us = us.map((u, k) => mu + CAMPAIGN.ecPersonal * (u - mu) + CAMPAIGN.ecParty * (fits[k]! - mf) - (race.candidates[k]!.incumbent ? CAMPAIGN.ecFatigue : 0));
  }
  const all = [...us, CAMPAIGN.undecided];
  const max = Math.max(...all);
  const ex = all.map((u) => Math.exp((u - max) / CAMPAIGN.temperature));
  const sum = ex.reduce((a, b) => a + b, 0);
  return { shares: ex.slice(0, -1).map((e) => e / sum), undecided: ex[ex.length - 1]! / sum };
}

export function raceIntention(state: GameState, race: Race) {
  const total = race.districts.reduce((s, d) => s + weightOf(state, d), 0);
  const shares = race.candidates.map(() => 0);
  for (const d of race.districts) districtIntention(state, race, d).shares.forEach((x, k) => (shares[k]! += (x * weightOf(state, d)) / total));
  return shares;
}

export function decided(shares: number[]) {
  const s = shares.reduce((a, b) => a + b, 0) || 1;
  return shares.map((x) => x / s);
}

function normCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/** Electoral votes if every state went to whoever leads it now, and your chance of a majority. */
export function electoral(state: GameState, race: Race, sd = 0.05) {
  const ev = race.candidates.map(() => 0);
  let exp = 0;
  let variance = 0;
  let total = 0;
  for (const id of race.districts) {
    const d = decided(districtIntention(state, race, id).shares);
    const votes = evOf(state, id);
    ev[d.indexOf(Math.max(...d))]! += votes;
    total += votes;
    const p = normCdf((d[0]! - Math.max(...d.slice(1))) / sd);
    exp += votes * p;
    variance += votes * votes * p * (1 - p);
  }
  const need = Math.floor(total / 2) + 1;
  return { ev, need, total, chance: clamp(normCdf((exp - need + 0.5) / Math.sqrt(variance + 25)), 0.01, 0.99) };
}

export function winChance(state: GameState, race: Race): number {
  if (race.ec) return electoral(state, race, 0.05 + Math.max(0, race.electionDay - state.day) * 0.0008).chance;
  const d = decided(raceIntention(state, race));
  const best = Math.max(...d.slice(1));
  const sd = 0.045 + Math.max(0, race.electionDay - state.day) * 0.0008;
  return clamp(normCdf((d[0]! - best) / sd), 0.01, 0.99);
}

// ---------- starting races ----------

function opponent(place: PlaceDef, id: string, name: string, party: Party, blurb: string, funds: number, recAll: number, fav: number, home?: string, incumbent = false): Candidate {
  const rec: Record<string, number> = {};
  const favs: Record<string, number> = {};
  for (const d of place.districts) {
    rec[d.id] = d.id === home ? Math.max(recAll, 0.6) : recAll;
    favs[d.id] = fav + (d.id === home ? 0.15 : 0);
  }
  return { id, name, party, lean: PARTY_LEAN[party], rec, fav: favs, funds, blurb, incumbent };
}

const debateDayOf = (year: number) => {
  let thursday = dayOf(year, 9, 1);
  while (weekday(thursday) !== 4) thursday++;
  return thursday + 14;
};

export function canDeclare(state: GameState): boolean {
  return (
    !!state.career.target && !state.race && !state.career.elect &&
    ymd(state.day).y === state.career.mayorYear && state.day <= filingDeadline(state) &&
    !state.career.history.some((h) => h.office === 'mayor' && h.year === state.career.mayorYear)
  );
}

function startRace(state: GameState, rng: Rng, race: Omit<Race, 'polls' | 'tokens' | 'log'>, title: string, line: string, body?: string) {
  state.race = { ...race, polls: [], tokens: 2, log: [] };
  message(state, { title, line, body, kind: 'info' });
  pollNow(state, rng);
}

/** Run for the next office up: the top job of your own place, of your state, or of the country. */
export function startMayorRace(state: GameState, rng: Rng) {
  const own = placeOf(state);
  const p = placeDef(state.career.target);
  const up = p.id !== own.id;
  const national = p.level === 'nation';
  const year = state.career.mayorYear;
  const office = p.title.toLowerCase();
  if (up) {
    // You are known at home and almost nowhere else. A governor is better known than a mayor.
    for (const d of p.districts) state.opinion[d.id] = d.town === own.id ? { rec: own.level ? 0.75 : 0.3, fav: 0.1 } : { rec: 0.04, fav: 0 };
  }
  const candidates = [playerCandidate(state, false)];
  if (!(state.career.mayorRetires ?? true)) {
    candidates.push(opponent(p, 'mayor', p.mayor.name, p.mayor.party, 'The incumbent. Everyone knows them; not everyone likes them.', national ? 80000 : 24000, 0.85, -0.04, undefined, true));
  } else if (national) {
    const party: Party = state.player.party === 'R' ? 'D' : 'R';
    candidates.push(opponent(p, 'nominee', pick(rng, NOMINEES), party, `The ${party === 'D' ? 'Democratic' : 'Republican'} nominee.`, 60000, 0.45, 0.08));
  } else if (up) {
    const d = pick(rng, p.districts);
    candidates.push(opponent(p, `leg-${d.id}`, d.member.replace(/^Sen\. /, ''), p.lean > 0 ? 'R' : 'D', `A state senator from ${d.name}.`, 20000, 0.25, 0.1, d.id));
  } else {
    const m = pick(rng, state.members);
    candidates.push(opponent(p, m.id, m.name.replace(/^Sen\. /, ''), m.party, `Your colleague from ${districtName(state, m.districtId)}.`, 15000, 0.22, 0.1, m.districtId));
  }
  // A presidential election is a two-way race for electoral votes.
  if (!national) candidates.push(opponent(p, 'outsider', pick(rng, OUTSIDERS), 'I', 'A business owner spending their own money.', 25000, 0.15, 0.02));
  startRace(state, rng, { office: 'mayor', placeId: p.id, districts: p.districts.map((d) => d.id), electionDay: electionDay(year), debateDay: debateDayOf(year), candidates, ec: national },
    `You are running for ${office}${up ? ` of ${p.name}` : ''}`, `Election Day is ${formatDay(electionDay(year))}. ${candidates.length - 1} opponent${candidates.length > 2 ? 's' : ''}.`,
    national
      ? 'It takes 270 electoral votes. Campaign state by state: rallies and door-knocking where the race is close, TV everywhere. If you lose, you keep the job you have.'
      : `Campaign actions are in Actions: rallies and door-knocking in any ${up || p.level === 'state' ? 'region' : 'district'}, TV ads, attack ads. The Campaign tab has the polls. If you lose, you keep the job you have.`);
}

export function startCouncilRace(state: GameState, rng: Rng) {
  const p = placeOf(state);
  const party: Party = state.player.party === 'R' ? 'D' : 'R';
  const c = opponent(p, 'challenger', pick(rng, CHALLENGERS), party, `Challenging you in ${districtName(state, state.player.districtId)}.`, 6000, 0.35, 0.12);
  startRace(state, rng, { office: 'council', placeId: p.id, districts: [state.player.districtId], electionDay: state.term.electionDay, candidates: [playerCandidate(state, true), c] },
    `${c.name} is running against you`, `Your seat is up on ${formatDay(state.term.electionDay, false)}.`);
}

export function startMayorReelection(state: GameState, rng: Rng) {
  const p = placeOf(state);
  const year = ymd(state.term.electionDay).y;
  const rivals = state.members.filter((m) => m.rel < 10);
  const m = rivals.length ? pick(rng, rivals) : pick(rng, state.members);
  const c = p.level === 'nation'
    ? opponent(p, 'nominee', pick(rng, NOMINEES), state.player.party === 'R' ? 'D' : 'R', 'The other party’s nominee. Says the country is on the wrong track.', 60000, 0.5, 0.08)
    : opponent(p, m.id, m.name.replace(/^Sen\. /, ''), m.party, `From ${districtName(state, m.districtId)}. Says ${p.name} has lost its way.`, 18000, 0.35, 0.08, m.districtId);
  startRace(state, rng, { office: 'mayor', placeId: p.id, districts: p.districts.map((d) => d.id), electionDay: state.term.electionDay, debateDay: debateDayOf(year), candidates: [playerCandidate(state, true), c], ec: p.level === 'nation' },
    `${c.name} is running against you`, `Your record is on the ballot on ${formatDay(state.term.electionDay, false)}.`,
    'Voters judge an incumbent place by place on how things are going. Campaigning helps; neglecting the job while you campaign does not.');
}

// ---------- the weekly beat ----------

export function pollNow(state: GameState, rng: Rng) {
  const race = state.race;
  if (!race) return;
  race.polls.push({ day: state.day, shares: raceIntention(state, race).map((x) => clamp(x + (rng.next() - 0.5) * 0.03, 0, 1)) });
}

/** Opponents' weekly move: score each option 0..1, pick by softmax. */
export function opponentsAct(state: GameState, rng: Rng) {
  const race = state.race;
  if (!race) return;
  const fall = dayOf(ymd(race.electionDay).y, 8, 1);
  if (state.day < fall && Math.floor(state.day / 7) % 4 !== 0) return;
  const d = decided(raceIntention(state, race));
  const maxW = Math.max(...race.districts.map((x) => weightOf(state, x)));
  race.candidates.forEach((c, idx) => {
    if (c.player) return;
    c.funds += race.office === 'mayor' ? 800 : 200;
    for (const w of race.districts) c.fav[w] = (c.fav[w] ?? 0) * 0.99;
    const options: { score: number; run: () => string }[] = [];
    for (const w of race.districts) {
      options.push({
        score: Math.sqrt((1 - (c.rec[w] ?? 0)) * (weightOf(state, w) / maxW)) * 0.8,
        run: () => {
          c.rec[w] = clamp((c.rec[w] ?? 0) + 0.08 * (1 - (c.rec[w] ?? 0)), 0, 1);
          c.fav[w] = clamp((c.fav[w] ?? 0) + 0.02, -1, 1);
          return `${c.name} held a rally in ${districtName(state, w)}.`;
        },
      });
    }
    if (c.funds >= 5000 && race.office === 'mayor') {
      const need = race.districts.reduce((s, w) => s + 1 - (c.rec[w] ?? 0), 0) / race.districts.length;
      options.push({
        score: 0.4 + need * 0.5,
        run: () => {
          c.funds -= 5000;
          for (const w of race.districts) {
            c.rec[w] = clamp((c.rec[w] ?? 0) + 0.05 * (1 - (c.rec[w] ?? 0)), 0, 1);
            c.fav[w] = clamp((c.fav[w] ?? 0) + 0.01, -1, 1);
          }
          return `${c.name} is on TV all week.`;
        },
      });
    }
    const behind = clamp((d[0]! - d[idx]!) * 4, 0, 1);
    if (c.funds >= 3000 && behind > 0) {
      options.push({
        score: behind * 0.9,
        run: () => {
          c.funds -= 3000;
          for (const w of race.districts) {
            nudgeFav(state, w, -0.03);
            c.fav[w] = clamp((c.fav[w] ?? 0) - 0.01, -1, 1);
          }
          return `${c.name} ran an attack ad against you.`;
        },
      });
    }
    const max = Math.max(...options.map((o) => o.score));
    const ex = options.map((o) => Math.exp((o.score - max) / 0.2));
    let r = rng.next() * ex.reduce((a, b) => a + b, 0);
    const choice = options.find((_, k) => (r -= ex[k]!) <= 0) ?? options[0]!;
    race.log.unshift({ day: state.day, text: choice.run() });
  });
  race.log.length = Math.min(race.log.length, 30);
}

// ---------- campaign actions ----------

function strongest(state: GameState, race: Race): number {
  const d = decided(raceIntention(state, race));
  let t = 1;
  d.forEach((x, k) => k > 0 && x > d[t]! && (t = k));
  return t;
}

export function finishCampaignAction(state: GameState, defId: string, districtId?: string): string {
  const race = state.race;
  if (!race) return 'The campaign is over.';
  const w = districtId ?? race.districts[0]!;
  switch (defId) {
    case 'rally':
      nudgeRec(state, w, 0.12);
      nudgeFav(state, w, 0.05);
      syncRecognition(state);
      return `A good crowd in ${districtName(state, w)}.`;
    case 'doors':
      nudgeRec(state, w, 0.08);
      nudgeFav(state, w, 0.09);
      race.tokens = Math.min(6, race.tokens + 1);
      syncRecognition(state);
      return `Three days of doors in ${districtName(state, w)}. Volunteers signed up for Election Day.`;
    case 'tv-ad':
      for (const x of race.districts) {
        nudgeRec(state, x, 0.07);
        nudgeFav(state, x, 0.025);
      }
      syncRecognition(state);
      return 'Your ad ran on every local channel.';
    case 'attack-ad': {
      const c = race.candidates[strongest(state, race)]!;
      for (const x of race.districts) {
        c.fav[x] = clamp((c.fav[x] ?? 0) - 0.08, -1, 1);
        nudgeFav(state, x, -0.015);
      }
      gain(state, { integrity: -2 });
      return `Your ad hit ${c.name} hard. Some voters didn't like the tone.`;
    }
  }
  return 'Done.';
}

// ---------- the debate ----------

export const DEBATE_OPTIONS = [
  { label: 'Go on the attack', line: 'Pin the front-runner on their record. Risky.' },
  { label: 'Talk policy', line: 'Calm, prepared, specific. Safe.' },
  { label: 'Tell local stories', line: 'Warm and personal. Works if they already like you.' },
];

export function chooseDebate(prev: GameState, index: number): GameState {
  if (prev.pending?.kind !== 'debate' || !prev.race) return prev;
  const state = structuredClone(prev);
  const race = state.race!;
  const rng = makeRng(state.seed);
  let text: string;
  if (index === 0) {
    if (rng.next() < 0.55) {
      const c = race.candidates[strongest(state, race)]!;
      for (const w of race.districts) c.fav[w] = clamp((c.fav[w] ?? 0) - 0.1, -1, 1);
      text = `You landed the punch. ${c.name} stumbled.`;
    } else {
      for (const w of race.districts) nudgeFav(state, w, -0.05);
      text = 'It came across as mean. The papers called it a cheap shot.';
    }
  } else if (index === 1) {
    for (const w of race.districts) {
      nudgeFav(state, w, 0.035);
      nudgeRec(state, w, 0.05);
    }
    text = 'Solid and serious. Nobody will remember a line, but you looked ready.';
  } else {
    const liked = race.districts.reduce((s, w) => s + state.opinion[w]!.fav, 0) / race.districts.length;
    const good = rng.next() < 0.45 + liked;
    for (const w of race.districts) nudgeFav(state, w, good ? 0.06 : -0.02);
    text = good ? 'The room laughed with you. Clips are everywhere.' : 'The stories fell flat. People wanted answers.';
  }
  syncRecognition(state);
  state.seed = rng.seed();
  message(state, { title: 'Debate night', line: text, kind: 'result' });
  finish(state);
  return state;
}

// ---------- election night ----------

export function startNight(state: GameState, rng: Rng) {
  const race = state.race!;
  const common = race.candidates.map(() => (rng.next() - 0.5) * 0.03);
  const districts: NightDistrict[] = race.districts.map((id, k) => {
    const dec = decided(districtIntention(state, race, id).shares).map((x, c) => Math.max(0.01, x + common[c]! + (rng.next() - 0.5) * 0.05));
    return {
      id, shares: decided(dec),
      start: race.districts.length === 1 ? 1 : Math.floor(rng.next() * 4) + (k % 2),
      length: 3 + Math.floor(rng.next() * 4),
      skew: race.candidates.map(() => (rng.next() - 0.5) * 0.12),
      turnout: weightOf(state, id),
    };
  });
  state.night = { step: 0, districts, tokens: race.tokens, mobilized: [] };
  push(state, { kind: 'night' });
}

export const counted = (night: Night, w: NightDistrict) => clamp((night.step - w.start) / w.length, 0, 1);

export function shownShares(night: Night, w: NightDistrict) {
  const k = counted(night, w);
  return decided(w.shares.map((s, c) => Math.max(0.001, s + w.skew[c]! * (1 - k))));
}

export function nightTotals(state: GameState) {
  const night = state.night!;
  const race = state.race!;
  const est = decided(race.polls[race.polls.length - 1]?.shares ?? race.candidates.map(() => 1));
  const totalW = night.districts.reduce((s, w) => s + w.turnout, 0);
  const sums = race.candidates.map(() => 0);
  const expected = race.candidates.map(() => 0);
  let countedW = 0;
  for (const w of night.districts) {
    const k = counted(night, w);
    countedW += k * w.turnout;
    shownShares(night, w).forEach((x, c) => {
      sums[c]! += x * k * w.turnout;
      expected[c]! += (x * k + est[c]! * (1 - k)) * (w.turnout / totalW);
    });
  }
  const reported = countedW / totalW;
  const current = countedW > 0 ? sums.map((x) => x / countedW) : sums;
  const sd = 0.06 * (1 - reported) + 0.004;
  if (!race.ec) {
    const needle = reported >= 1 ? (current[0]! > Math.max(...current.slice(1)) ? 1 : 0) : normCdf((expected[0]! - Math.max(...expected.slice(1))) / sd);
    return { reported, current, needle, ev: undefined, need: 0 };
  }
  // Electoral College: votes from called states, and the odds on the rest.
  const ev = race.candidates.map(() => 0);
  let exp = 0;
  let variance = 0;
  let total = 0;
  for (const w of night.districts) {
    const votes = evOf(state, w.id);
    total += votes;
    const k = counted(night, w);
    const called = districtCalled(night, w);
    if (called !== undefined) ev[called]! += votes;
    const sh = k > 0 ? shownShares(night, w) : est;
    const p = called !== undefined ? (called === 0 ? 1 : 0) : normCdf((sh[0]! - Math.max(...sh.slice(1))) / (k > 0 ? 0.09 * (1 - k) + 0.01 : 0.12));
    exp += votes * p;
    variance += votes * votes * p * (1 - p);
  }
  const need = Math.floor(total / 2) + 1;
  const needle = ev[0]! >= need ? 1 : Math.max(...ev.slice(1)) >= need ? 0 : normCdf((exp - need + 0.5) / Math.sqrt(variance + 4));
  return { reported, current, needle, ev, need };
}

export function districtCalled(night: Night, w: NightDistrict): number | undefined {
  const k = counted(night, w);
  if (k <= 0) return undefined;
  const order = shownShares(night, w).map((x, i) => [x, i] as const).sort((a, b) => b[0] - a[0]);
  return k >= 1 || order[0]![0] - order[1]![0] > 0.09 * (1 - k) + 0.02 ? order[0]![1] : undefined;
}

export function nightAdvance(prev: GameState): GameState {
  if (prev.pending?.kind !== 'night' || !prev.night) return prev;
  const state = structuredClone(prev);
  state.night!.step++;
  if (state.night!.districts.every((w) => counted(state.night!, w) >= 1)) finishNight(state);
  return state;
}

export function nightMobilize(prev: GameState, districtId: string): GameState {
  const n = prev.night;
  const w0 = n?.districts.find((x) => x.id === districtId);
  if (prev.pending?.kind !== 'night' || !n || n.tokens <= 0 || !w0 || counted(n, w0) >= 1) return prev;
  const state = structuredClone(prev);
  const night = state.night!;
  const w = night.districts.find((x) => x.id === districtId)!;
  w.shares[0] = w.shares[0]! + 0.025 * (1 - counted(night, w));
  w.shares = decided(w.shares);
  night.tokens--;
  night.mobilized.push(districtId);
  return state;
}

function finishNight(state: GameState) {
  const race = state.race!;
  const night = state.night!;
  const p = placeOf(state);
  const totalW = night.districts.reduce((s, w) => s + w.turnout, 0);
  const totals = race.candidates.map((_, c) => night.districts.reduce((s, w) => s + w.shares[c]! * w.turnout, 0) / totalW);
  // The presidency is won state by state.
  const ev = race.candidates.map(() => 0);
  for (const w of night.districts) ev[w.shares.indexOf(Math.max(...w.shares))]! += evOf(state, w.id);
  const need = Math.floor(ev.reduce((a, b) => a + b, 0) / 2) + 1;
  const won = race.ec ? ev[0]! >= need : totals[0]! > Math.max(...totals.slice(1));
  const year = ymd(state.day).y;
  const office: Seat = race.office;
  const rp = placeDef(race.placeId);
  state.career.history.push({ year, office, result: won ? 'won' : 'lost', share: totals[0]!, ev: race.ec ? ev[0] : undefined, title: office === 'mayor' ? `${rp.title}, ${rp.name}` : memberTitle(rp) });
  state.night = undefined;
  state.race = undefined;
  const pct = race.ec ? `${ev[0]} electoral votes (${(totals[0]! * 100).toFixed(1)}% of the vote)` : `${(totals[0]! * 100).toFixed(1)}%`;
  const where = placeDef(race.placeId);
  const up = race.placeId !== state.placeId || (office === 'mayor' && state.seat === 'council');
  if (up) {
    if (won) {
      state.career.elect = race.placeId;
      if (race.placeId === state.placeId) recognizeAll(state, 10);
      message(state, { title: `You won! ${where.title}-elect of ${where.name}`, line: `You won with ${pct}.`, kind: 'result' });
    } else {
      gain(state, { pc: -10 });
      message(state, { title: 'You lost the race', line: `${pct} wasn’t enough. You keep the job you have.`, kind: 'result' });
    }
  } else if (office === 'mayor') {
    if (won) {
      state.term = { start: state.day, electionDay: electionDay(year + 4), number: state.term.number + 1 };
      addRecord(state, { all: 2 });
      message(state, { title: 'Four more years!', line: `${cap(p.name)} re-elects you with ${pct}.`, kind: 'result' });
    } else {
      state.gameOver = `${cap(p.name)} voted you out with ${pct}.`;
      message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
    }
  } else if (won) {
    state.term = { start: state.day, electionDay: electionDay(year + 4), number: state.term.number + 1 };
    addRecord(state, { all: 2 });
    message(state, { title: 'Re-elected!', line: `${districtName(state, state.player.districtId)} sends you back with ${pct}.`, kind: 'result' });
  } else {
    state.gameOver = `You lost your seat in ${districtName(state, state.player.districtId)} with ${pct}.`;
    message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
  }
  finish(state);
}

// ---------- the opening ----------

export function answerOpening(prev: GameState, run: boolean): GameState {
  if (prev.pending?.kind !== 'opening') return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  finish(state);
  if (run) startMayorRace(state, rng);
  else message(state, { title: 'Not this time', line: `You can still file until ${formatDay(filingDeadline(state), false)} (Actions).`, kind: 'info' });
  state.seed = rng.seed();
  return state;
}

export function declareForMayor(state: GameState, rng: Rng): string {
  if (!canDeclare(state)) return 'Too late to file.';
  startMayorRace(state, rng);
  return 'You filed your petitions. You are running.';
}
