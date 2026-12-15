// Campaigns: races, polls, opponents, the debate and election night, district by district.
// Vote model after Political Chronicle; opponents pick moves by utility scoring.
import { earnUnlocks } from './unlocks';
import { modeOf } from './modes';
import { chronicle } from './chronicle';
import { GROUP_IDS, GROUPS } from '../world/groups';
import { clamp } from '../world/model';
import { cap, memberTitle, placeDef, tierOf } from '../world/places';
import type { PlaceDef } from '../world/types';
import { dayOf, electionDay, formatDay, weekday, ymd } from './calendar';
import { addRecord, districtApproval, dollars, finish, gain, message, moneyScale, nudgeFav, nudgeRec, ownerOf, placeOf, push, recognizeAll, sharesIn, syncRecognition } from './core';
import { endorsements } from './lobby';
import { ageOn, minAgeFor } from './skills';
import { schedulePrimary } from './party';
import { makeRng, pick, type Rng } from './rng';
import type { Candidate, GameState, Night, NightDistrict, Party, Race, Seat } from './types';
import { closePledges } from './pledges';
import { beginProgram } from './program';
import { addVolunteers, focusOf, nightTeams, openingBackers, rivalBackers, rivalVolunteerWeek, voidPledges } from './backing';
import { MISSION_DAYS, MISSIONS } from '../data/missions';
import { inviteDebates } from './plays';
import { attackTarget, castRivals, noteAttack, rememberRivals, STYLES, styleMoves } from './rivalry';

export const CAMPAIGN = {
  /** A war chest carried into a race for a bigger office is capped at this multiple of the richest rival's. */
  carryUp: 2,
  undecided: 0.45, ecPersonal: 0.24, ecParty: 0.35,
  /** How sharply votes follow what people think of the candidates: lower is sharper. A whole state, or a Senate seat, is harder to move than a town. */
  temperature: { local: 0.5, state: 0.8, nation: 0.8, ec: 0.5 },
  /** A sitting president starts each state this far behind where approval alone would put them: the country wants a reason to say yes again. */
  ecFatigue: 0.1,
  /** Running for president from outside the White House, the other side starts with this much of a head start. */
  ecOpen: 0.12,
  /** The bar an incumbent has to clear: a serious opponent starts this far ahead of where your approval alone would put you. By the size of the place, for a seat in the chamber and for the top job. */
  bar: { seat: { local: 0.06, state: 0.13, nation: 0.26 }, top: { local: 0.12, state: 0.19, nation: 0 } },
  /** How much a challenger for a seat varies from one election to the next: in a bigger arena, a star now and then makes a real race of it. */
  seatSwing: { local: 0.12, state: 0.25, nation: 0.25 },
  /** How far the whole country can swing on election night, beyond what any poll showed (the full width; about a third of it is one standard deviation). */
  swing: 0.1,
  /** Below the presidency: what an incumbent's approval adds on top of what voters already think of them. With it, ten points of approval are worth about twelve points of the vote. */
  incumbent: 0.6,
  /** How much party fit counts in local and state races. */
  localFit: 0.3,
  /** Strength of rallies, doors and ads. */
  actions: 0.8,
  /** Anyone on the ballot gets this much name recognition from the race itself; a presidential nominee gets more. */
  ballot: 0.5,
  /** Every ad buy after the first in a race is worth less: 1 / (1 + adFatigue x buys so far). */
  adFatigue: 0.25,
  nominee: 0.75,
  /** In a one-district race every action lands on the same voters, so each counts for less. */
  single: 0.25,
  /** A rally in one region is news in the others: the share of its effect felt everywhere else. */
  spill: { local: 0, state: 0.1, nation: 0.06 },
  /** How far the quality of the field swings from race to race (0 = always the same opponents). */
  field: 1,
  /** Campaigning full time, with no office to run: every campaign action and fundraiser goes further. */
  fullTime: 1.6,
  fullTimeFunds: 2,
  /** And you rest better: energy comes back this much faster. */
  fullTimeEnergy: 1.4,
};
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
export const weightOf = (state: GameState, id: string) => districtOf(state, id).weight;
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
  const known = !home ? o.rec : state.seat === 'mayor' ? Math.max(o.rec, 0.8) : id === state.player.districtId ? Math.max(o.rec, 0.6) : o.rec;
  const rec = Math.max(known, state.race?.ec ? CAMPAIGN.nominee : CAMPAIGN.ballot);
  return [rec, clamp(fav, -1, 1)];
}

function utility(state: GameState, c: Candidate, id: string, race: Pick<Race, 'ec' | 'office' | 'placeId'>): number {
  const ec = race.ec;
  const [rec, fav] = recFav(state, c, id);
  const fit = 1 - Math.abs(c.lean - districtLean(state, id)) / 1.2;
  let u = 1.6 * fav * rec + 0.6 * rec + (ec ? 0.4 : CAMPAIGN.localFit) * fit;
  if (c.incumbent) u += c.player ? (ec ? 3 : CAMPAIGN.incumbent) * (districtApproval(state, id) / 100 - 0.5) : 0.3;
  if (c.incumbent && c.player && !ec) u -= CAMPAIGN.bar[race.office === 'council' ? 'seat' : 'top'][tierOf(placeDef(race.placeId))];
  return u;
}

/** Where a campaign stop lands: the place you went, and an echo elsewhere that grows with the size of the map. */
export function reach(race: Race, target: string, fn: (id: string, k: number) => void) {
  const spill = CAMPAIGN.spill[tierOf(placeDef(race.placeId))];
  const one = race.districts.length === 1 ? CAMPAIGN.single : 1;
  for (const id of race.districts) {
    const k = id === target ? one : spill;
    if (k > 0) fn(id, k);
  }
}

/** How good this year's field is, -1 (nobodies) to +1 (a star). */
const fieldQuality = (rng: Rng) => (rng.next() * 2 - 1) * CAMPAIGN.field;
const fieldNote = (q: number) => (q > 0.45 ? ' A strong candidate this year.' : q < -0.45 ? ' Not well known.' : '');

export function districtIntention(state: GameState, race: Race, id: string) {
  let us = race.candidates.map((c) => utility(state, c, id, race));
  if (race.ec) {
    // A presidential race is half decided before it starts: the state's party first, the candidates second.
    const lean = districtLean(state, id);
    const fits = race.candidates.map((c) => 1 - Math.abs(c.lean - lean) / 1.2);
    const mu = us.reduce((a, b) => a + b, 0) / us.length;
    const mf = fits.reduce((a, b) => a + b, 0) / fits.length;
    const open = !race.candidates[0]!.incumbent;
    us = us.map((u, k) => mu + CAMPAIGN.ecPersonal * (u - mu) + CAMPAIGN.ecParty * (fits[k]! - mf) - (race.candidates[k]!.incumbent ? CAMPAIGN.ecFatigue : 0) + (open && !race.candidates[k]!.player ? CAMPAIGN.ecOpen : 0));
  }
  const all = [...us, CAMPAIGN.undecided];
  const max = Math.max(...all);
  const temp = CAMPAIGN.temperature[race.ec ? 'ec' : tierOf(placeDef(race.placeId))];
  const ex = all.map((u) => Math.exp((u - max) / temp));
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
  const rows: { votes: number; margin: number }[] = [];
  let total = 0;
  for (const id of race.districts) {
    const d = decided(districtIntention(state, race, id).shares);
    const votes = evOf(state, id);
    ev[d.indexOf(Math.max(...d))]! += votes;
    total += votes;
    rows.push({ votes, margin: d[0]! - Math.max(...d.slice(1)) });
  }
  const need = Math.floor(total / 2) + 1;
  // The states move together: weigh the count over how far the whole country might swing on the night.
  const SWINGS = [-0.4, -0.25, -0.1, 0, 0.1, 0.25, 0.4];
  const WEIGHTS = [0.06, 0.14, 0.2, 0.2, 0.2, 0.14, 0.06];
  let chance = 0;
  SWINGS.forEach((k, i) => {
    let exp = 0;
    let variance = 0;
    for (const r of rows) {
      const p = normCdf((r.margin + k * CAMPAIGN.swing) / sd);
      exp += r.votes * p;
      variance += r.votes * r.votes * p * (1 - p);
    }
    chance += WEIGHTS[i]! * normCdf((exp - need + 0.5) / Math.sqrt(variance + 25));
  });
  return { ev, need, total, chance: clamp(chance, 0.01, 0.99) };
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

/** Too young for the next office, if you are: the age the law asks for. */
export function tooYoung(state: GameState): number | undefined {
  if (!state.career.target) return undefined;
  const need = minAgeFor(placeDef(state.career.target).level, true);
  // You would be sworn in on 1 January after the election.
  return ageOn(state, dayOf(state.career.mayorYear + 1, 0, 1)) < need ? need : undefined;
}

export function canDeclare(state: GameState): boolean {
  return (
    !!state.career.target && !state.race && !state.career.elect && !tooYoung(state) &&
    ymd(state.day).y === state.career.mayorYear && state.day <= filingDeadline(state) &&
    !state.career.history.some((h) => h.office === 'mayor' && h.year === state.career.mayorYear)
  );
}

function startRace(state: GameState, rng: Rng, race: Omit<Race, 'polls' | 'tokens' | 'log'>, title: string, line: string, body?: string) {
  // A race for a bigger office is counted in bigger money; say so, so the war chest does not jump unexplained.
  const from = moneyScale(placeOf(state));
  const to = moneyScale(placeDef(race.placeId));
  state.race = { ...race, polls: [], tokens: 2, log: [] };
  inviteDebates(state, state.race);
  rivalBackers(state, rng, state.race);
  castRivals(state, state.race);
  // B02: money banked for a small office does not buy a big one. A war chest carried up is capped at a
  // multiple of the best-funded rival's, so hoarding before a promotion cannot decide the race.
  let capped = '';
  if (to > from) {
    const richest = Math.max(0, ...state.race.candidates.filter((c) => !c.player).map((c) => c.funds));
    const cap = Math.round(CAMPAIGN.carryUp * richest);
    if (state.stats.funds > cap) {
      state.stats.funds = cap;
      for (const c of state.race.candidates) if (c.player) c.funds = cap;
      capped = ` Only part of what you banked for the smaller office carries over: donors to a ${placeOf(state).name} campaign do not all give to this one.`;
    }
  }
  const note = to !== from ? `A race this size runs on bigger money. Donors across ${placeDef(race.placeId).name} now give to your committee: your war chest reads ${dollars(state.stats.funds * to)}, and everything on the trail is priced to match.${capped}` : '';
  // Interest groups you delivered for stand with you; the ones you crossed back someone else.
  const ends = endorsements(state);
  let backing = '';
  if (ends.length) {
    const sh = (d: string) => sharesIn(state, d);
    for (const e of ends) {
      gain(state, { funds: e.funds });
      for (const d of race.districts) {
        const s = sh(d);
        const lift = GROUP_IDS.reduce((a, g) => a + s[g] * (e.groups[g] ?? 0), 0);
        if (lift) nudgeFav(state, d, lift);
      }
    }
    const pro = ends.filter((e) => e.rel > 0).map((e) => e.name);
    const con = ends.filter((e) => e.rel < 0).map((e) => e.name);
    openingBackers(state, ends);
    backing = [pro.length ? `Endorsing you: ${pro.join(', ')}.` : '', con.length ? `Working against you: ${con.join(', ')}.` : ''].filter(Boolean).join(' ');
  }
  message(state, { title, line, body: [body, note, backing].filter(Boolean).join('\n\n') || undefined, kind: 'info' });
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
    for (const d of p.districts) state.opinion[d.id] = d.town === own.id ? { rec: own.level ? 0.75 : 0.3, fav: 0.1 } : { rec: own.level ? 0.25 : 0.1, fav: 0 };
  }
  const candidates = [playerCandidate(state, false)];
  const q = fieldQuality(rng);
  const q2 = fieldQuality(rng);
  if (!(state.career.mayorRetires ?? true)) {
    candidates.push(opponent(p, 'mayor', p.mayor.name, p.mayor.party, 'The incumbent. Everyone knows them; not everyone likes them.', national ? 80000 : 24000, 0.85, -0.04 + (national ? 0.06 : 0.12) * q, undefined, true));
  } else if (national) {
    const party: Party = state.player.party === 'R' ? 'D' : 'R';
    candidates.push(opponent(p, 'nominee', pick(rng, NOMINEES), party, `The ${party === 'D' ? 'Democratic' : 'Republican'} nominee.${fieldNote(q)}`, 60000, CAMPAIGN.nominee, 0.28 + 0.25 * q));
  } else if (up) {
    const d = pick(rng, p.districts);
    candidates.push(opponent(p, `leg-${d.id}`, d.member.replace(/^Sen\. /, ''), p.lean > 0 ? 'R' : 'D', `A state senator from ${d.name}.${fieldNote(q)}`, Math.round(20000 * (1 + 0.4 * q)), 0.65 + 0.3 * q, 0.3 + 0.3 * q, d.id));
  } else {
    const m = pick(rng, state.members);
    candidates.push(opponent(p, m.id, m.name.replace(/^Sen\. /, ''), m.party, `Your colleague from ${districtName(state, m.districtId)}.${fieldNote(q)}`, Math.round(15000 * (1 + 0.4 * q)), 0.28 + 0.25 * q, -0.14 + 0.25 * q, m.districtId));
  }
  // A presidential election is a two-way race for electoral votes.
  if (!national) candidates.push(opponent(p, 'outsider', pick(rng, OUTSIDERS), 'I', 'A business owner spending their own money.', 25000, 0.2 + 0.15 * q2, 0.15 * q2));
  startRace(state, rng, { office: 'mayor', placeId: p.id, districts: p.districts.map((d) => d.id), electionDay: electionDay(year), debateDay: debateDayOf(year), candidates, ec: national },
    `You are running for ${office}${up ? ` of ${p.name}` : ''}`, `Election Day is ${formatDay(electionDay(year))}. ${candidates.length - 1} opponent${candidates.length > 2 ? 's' : ''}.`,
    national
      ? 'It takes 270 electoral votes. Campaign state by state: rallies and door-knocking where the race is close, TV everywhere. If you lose, you keep the job you have.'
      : `Campaign actions are in Actions: rallies and door-knocking in any ${up || p.level === 'state' ? 'region' : 'district'}, TV ads, attack ads. The Campaign tab has the polls. If you lose, you keep the job you have.`);
  // An open race for a bigger office: a party member first has to win the primary.
  schedulePrimary(state, rng);
  if (state.race?.primary) message(state, { title: `A primary first, on ${formatDay(state.race.primary.day, false)}`, line: `${state.race.primary.rival} wants the nomination too. Your connections in the party decide most of it: build them on My team → Party.`, kind: 'info' });
}

export function startCouncilRace(state: GameState, rng: Rng) {
  const p = placeOf(state);
  const party: Party = state.player.party === 'R' ? 'D' : 'R';
  const q = fieldQuality(rng);
  const c = opponent(p, 'challenger', pick(rng, CHALLENGERS), party, `Challenging you in ${districtName(state, state.player.districtId)}.${fieldNote(q)}`, 6000, 0.62 + 0.12 * q, 0.12 + CAMPAIGN.seatSwing[tierOf(p)] * q);
  startRace(state, rng, { office: 'council', placeId: p.id, districts: [state.player.districtId], electionDay: state.term.electionDay, candidates: [playerCandidate(state, true), c] },
    `${c.name} is running against you`, `Your seat is up on ${formatDay(state.term.electionDay, false)}.`);
}

/** A career that starts on the trail: an open seat in your own district, and no record to run on. */
export function startFirstRace(state: GameState, rng: Rng) {
  const p = placeOf(state);
  const party: Party = state.player.party === 'R' ? 'D' : 'R';
  const q = fieldQuality(rng);
  const c = opponent(p, 'challenger', pick(rng, CHALLENGERS), party, `Running for the open seat in ${districtName(state, state.player.districtId)}.${fieldNote(q)}`, 6500, 0.52 + 0.12 * q, 0.24 + CAMPAIGN.seatSwing[tierOf(p)] * 0.6 * q);
  startRace(state, rng, { office: 'council', placeId: p.id, districts: [state.player.districtId], electionDay: state.term.electionDay, candidates: [playerCandidate(state, false), c] } as never,
    `You are running for ${memberTitle(p).toLowerCase()} in ${districtName(state, state.player.districtId)}`,
    `The seat is open. Election Day is ${formatDay(state.term.electionDay, false)}.`,
    'You hold no office yet: your days are yours to campaign. Rallies and doors in your district, ads, fundraisers, meetings with the groups who could back you. Set your platform on the Campaign tab: the areas you will be judged on if you win.');
}

export function startMayorReelection(state: GameState, rng: Rng) {
  const p = placeOf(state);
  const year = ymd(state.term.electionDay).y;
  const rivals = state.members.filter((m) => m.rel < 10);
  const m = rivals.length ? pick(rng, rivals) : pick(rng, state.members);
  const q = fieldQuality(rng);
  const c = p.level === 'nation'
    ? opponent(p, 'nominee', pick(rng, NOMINEES), state.player.party === 'R' ? 'D' : 'R', `The other party’s nominee. Says the country is on the wrong track.${fieldNote(q)}`, 60000, 0.5, 0.08 + 0.08 * q)
    : opponent(p, m.id, m.name.replace(/^Sen\. /, ''), m.party, `From ${districtName(state, m.districtId)}. Says ${p.name} has lost its way.${fieldNote(q)}`, 18000, 0.65 + 0.12 * q, 0.2 + 0.12 * q, m.districtId);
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
  rivalVolunteerWeek(race);
  const fall = dayOf(ymd(race.electionDay).y, 8, 1);
  if (state.day < fall && Math.floor(state.day / 7) % 4 !== 0) return;
  const d = decided(raceIntention(state, race));
  const maxW = Math.max(...race.districts.map((x) => weightOf(state, x)));
  race.candidates.forEach((c, idx) => {
    if (c.player) return;
    const style = c.style ? STYLES[c.style] : undefined;
    c.funds += Math.round((race.office === 'mayor' ? 800 : 200) * (style?.income ?? 1) * modeOf(state).rivals);
    for (const w of race.districts) c.fav[w] = (c.fav[w] ?? 0) * 0.99;
    const options: { score: number; run: () => string }[] = [];
    for (const w of race.districts) {
      options.push({
        score: Math.sqrt((1 - (c.rec[w] ?? 0)) * (weightOf(state, w) / maxW)) * 0.8 * (style?.rally ?? 1),
        run: () => {
          reach(race, w, (x, k) => {
            c.rec[x] = clamp((c.rec[x] ?? 0) + 0.08 * k * (1 - (c.rec[x] ?? 0)), 0, 1);
            c.fav[x] = clamp((c.fav[x] ?? 0) + 0.02 * k, -1, 1);
          });
          c.volunteers = (c.volunteers ?? 0) + 4;
          return `${c.name} held a rally in ${districtName(state, w)}.`;
        },
      });
    }
    // Their volunteers knock on doors where they are least known, as yours do.
    if ((c.volunteers ?? 0) >= 25) {
      const w = [...race.districts].sort((a, b) => (c.rec[a] ?? 0) - (c.rec[b] ?? 0))[0]!;
      options.push({
        score: 0.35 + Math.min(0.4, (c.volunteers ?? 0) / 400),
        run: () => {
          reach(race, w, (x, k) => {
            c.rec[x] = clamp((c.rec[x] ?? 0) + 0.04 * k * (1 - (c.rec[x] ?? 0)), 0, 1);
            c.fav[x] = clamp((c.fav[x] ?? 0) + 0.025 * k, -1, 1);
          });
          return `${c.name}’s volunteers knocked on doors in ${districtName(state, w)}.`;
        },
      });
    }
    if (c.funds >= 5000 && race.office === 'mayor') {
      const need = race.districts.reduce((s, w) => s + 1 - (c.rec[w] ?? 0), 0) / race.districts.length;
      options.push({
        score: (0.4 + need * 0.5) * (style?.tv ?? 1),
        run: () => {
          c.funds -= 5000;
          for (const w of race.districts) {
            c.rec[w] = clamp((c.rec[w] ?? 0) + 0.05 * (1 - (c.rec[w] ?? 0)), 0, 1);
            c.fav[w] = clamp((c.fav[w] ?? 0) + 0.01, -1, 1);
          }
          const mix = c.style === 'outsider' || c.style === 'activist' ? 'social media and online ads' : c.style === 'technocrat' ? 'newspapers and online ads' : 'TV and radio';
          return `${c.name} bought a week of ${mix}.`;
        },
      });
    }
    // An attack goes after whoever threatens them most (and whoever hit them), not only after you.
    const target = attackTarget(race, idx, d);
    const behind = target < 0 ? 0 : clamp((d[target]! - d[idx]!) * 4 + 0.2 * (c.grudge?.[race.candidates[target]!.player ? 'you' : race.candidates[target]!.id] ?? 0), 0, 1);
    if (c.funds >= 3000 && behind > 0) {
      const t = race.candidates[target]!;
      options.push({
        score: behind * 0.9 * (style?.attack ?? 1),
        run: () => {
          c.funds -= 3000;
          noteAttack(race, idx, target);
          if (t.player) {
            for (const w of race.districts) {
              nudgeFav(state, w, -0.03);
              c.fav[w] = clamp((c.fav[w] ?? 0) - 0.01, -1, 1);
            }
            return `${c.name} ran an attack ad against you.`;
          }
          for (const w of race.districts) {
            t.fav[w] = clamp((t.fav[w] ?? 0) - 0.03, -1, 1);
            c.fav[w] = clamp((c.fav[w] ?? 0) - 0.01, -1, 1);
          }
          return `${c.name} ran an attack ad against ${t.name}.`;
        },
      });
    }
    options.push(...styleMoves(state, race, idx));
    const max = Math.max(...options.map((o) => o.score));
    const ex = options.map((o) => Math.exp((o.score - max) / 0.2));
    let r = rng.next() * ex.reduce((a, b) => a + b, 0);
    const choice = options.find((_, k) => (r -= ex[k]!) <= 0) ?? options[0]!;
    race.log.unshift({ day: state.day, text: choice.run() });
  });
  race.log.length = Math.min(race.log.length, 30);
}

// ---------- campaign actions ----------

export function strongest(state: GameState, race: Race): number {
  const d = decided(raceIntention(state, race));
  let t = 1;
  d.forEach((x, k) => k > 0 && x > d[t]! && (t = k));
  return t;
}

export function finishCampaignAction(state: GameState, defId: string, districtId?: string): string {
  const race = state.race;
  if (!race) return 'The campaign is over.';
  const w = districtId ?? race.districts[0]!;
  const A = CAMPAIGN.actions * (state.candidate ? CAMPAIGN.fullTime : 1);
  const one = race.districts.length === 1 ? CAMPAIGN.single : 1;
  switch (defId) {
    case 'rally':
      reach(race, w, (x, k) => {
        nudgeRec(state, x, 0.12 * A * k);
        nudgeFav(state, x, 0.05 * A * k);
      });
      syncRecognition(state);
      {
        const v = addVolunteers(state, 6);
        return `A good crowd in ${districtName(state, w)}. ${v} signed up to volunteer.`;
      }
    case 'doors':
      reach(race, w, (x, k) => {
        nudgeRec(state, x, 0.08 * A * k);
        nudgeFav(state, x, 0.09 * A * k);
      });
      race.tokens = Math.min(6, race.tokens + 1);
      addVolunteers(state, 3);
      syncRecognition(state);
      return `Three days of doors in ${districtName(state, w)}. Volunteers signed up for Election Day.`;
    case 'tv-ad':
      {
        const worn = (focusOf(state) === 'digital' ? 1.15 : 1) / (1 + CAMPAIGN.adFatigue * (race.ads ?? 0));
        race.ads = (race.ads ?? 0) + 1;
        for (const x of race.districts) {
          nudgeRec(state, x, 0.07 * A * one * worn);
          nudgeFav(state, x, 0.025 * A * one * worn);
        }
      }
      syncRecognition(state);
      return 'Your ad ran on every local channel.';
    case 'attack-ad': {
      const k = strongest(state, race);
      const c = race.candidates[k]!;
      noteAttack(race, race.candidates.findIndex((x) => x.player), k);
      for (const x of race.districts) {
        c.fav[x] = clamp((c.fav[x] ?? 0) - 0.08 * A * one * (focusOf(state) === 'digital' ? 1.15 : 1), -1, 1);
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
  // How much this debate matters, and how many mock debates you did for it.
  const { weight: k, prep } = race.debateNow ?? { weight: 1, prep: 0 };
  race.debateNow = undefined;
  if (index === 0) {
    if (rng.next() < 0.55 + 0.08 * prep) {
      const c = race.candidates[strongest(state, race)]!;
      for (const w of race.districts) c.fav[w] = clamp((c.fav[w] ?? 0) - 0.1 * k, -1, 1);
      text = `You landed the punch. ${c.name} stumbled.`;
    } else {
      for (const w of race.districts) nudgeFav(state, w, -0.05 * k);
      text = 'It came across as mean. The papers called it a cheap shot.';
    }
  } else if (index === 1) {
    for (const w of race.districts) {
      nudgeFav(state, w, 0.035 * k * (1 + 0.25 * prep));
      nudgeRec(state, w, 0.05 * k);
    }
    text = prep ? 'Prepared, solid and specific. You had an answer for everything.' : 'Solid and serious. Nobody will remember a line, but you looked ready.';
  } else {
    const liked = race.districts.reduce((s, w) => s + state.opinion[w]!.fav, 0) / race.districts.length;
    const good = rng.next() < 0.45 + liked + 0.06 * prep;
    for (const w of race.districts) nudgeFav(state, w, (good ? 0.06 : -0.02) * k);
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
  // A national race can swing as a whole, past what any poll showed.
  const common = race.candidates.map((_, c) => (rng.next() - 0.5) * (race.ec ? (c === 0 ? CAMPAIGN.swing : 0) : 0.03));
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
  state.night = { step: 0, districts, tokens: race.tokens + nightTeams(state), mobilized: [] };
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
  rememberRivals(state, race, won);
  chronicle(state, 'race', `${won ? 'Won' : 'Lost'} the race for ${office === 'mayor' ? `${rp.title.toLowerCase()} of ${rp.name}` : memberTitle(rp).toLowerCase()}, ${(totals[0]! * 100).toFixed(1)}%`, won ? 'good' : 'bad');
  state.night = undefined;
  state.race = undefined;
  const pct = race.ec ? `${ev[0]} electoral votes (${(totals[0]! * 100).toFixed(1)}% of the vote)` : `${(totals[0]! * 100).toFixed(1)}%`;
  const where = placeDef(race.placeId);
  if (state.candidate && !state.candidate.resigned) {
    // Your first race: win and you are sworn in; lose and the career never started.
    if (won) takeFirstSeat(state, pct);
    else {
      state.platform = undefined;
      voidPledges(state, race.placeId);
      state.gameOver = `You lost the race for ${districtName(state, state.player.districtId)} with ${pct}.`;
      state.lostBy = 'election';
      message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
    }
    finish(state);
    return;
  }
  if (state.candidate?.resigned && !won) {
    state.platform = undefined;
    voidPledges(state, race.placeId);
    state.gameOver = `You gave up your office to run, and lost with ${pct}.`;
    state.lostBy = 'election';
    message(state, { title: 'You lost the race', line: state.gameOver, kind: 'result' });
    finish(state);
    return;
  }
  const up = race.placeId !== state.placeId || (office === 'mayor' && state.seat === 'council');
  if (up) {
    if (won) {
      state.career.elect = race.placeId;
      if (race.placeId === state.placeId) recognizeAll(state, 10);
      message(state, { title: `You won! ${where.title}-elect of ${where.name}`, line: `You won with ${pct}.`, kind: 'result' });
      if (office === 'mayor') {
        const opened = earnUnlocks(state, race.placeId);
        if (opened) message(state, { title: 'New starts unlocked', line: opened.line, kind: 'info' });
      }
    } else {
      state.platform = undefined;
      voidPledges(state, race.placeId);
      gain(state, { pc: -10 });
      const back = moneyScale(placeOf(state)) !== moneyScale(where) ? ` The campaign committee closes its books; your war chest is back to ${dollars(state.stats.funds * moneyScale(placeOf(state)))} for the job you hold.` : '';
      message(state, { title: 'You lost the race', line: `${pct} wasn’t enough. You keep the job you have.${back}`, kind: 'result' });
    }
  } else if (office === 'mayor') {
    if (won) {
      state.term = { start: state.day, electionDay: electionDay(year + 4), number: state.term.number + 1 };
      closePledges(state);
      beginProgram(state);
      addRecord(state, { all: 2 });
      message(state, { title: 'Four more years!', line: `${cap(p.name)} re-elects you with ${pct}.`, kind: 'result' });
    } else {
      state.gameOver = `${cap(p.name)} voted you out with ${pct}.`;
      state.lostBy = 'election';
      message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
    }
  } else if (won) {
    state.term = { start: state.day, electionDay: electionDay(year + 4), number: state.term.number + 1 };
    beginProgram(state);
    addRecord(state, { all: 2 });
    message(state, { title: 'Re-elected!', line: `${districtName(state, state.player.districtId)} sends you back with ${pct}.`, kind: 'result' });
  } else {
    state.gameOver = `You lost your seat in ${districtName(state, state.player.districtId)} with ${pct}.`;
    state.lostBy = 'election';
    message(state, { title: 'Defeated', line: state.gameOver, kind: 'result' });
  }
  finish(state);
}

/** Won your first race: you take the seat now, and the person who held it goes. */
function takeFirstSeat(state: GameState, pct: string) {
  const p = placeOf(state);
  const home = state.player.districtId;
  const d = p.districts.find((x) => x.id === home)!;
  const i = state.members.findIndex((m) => m.districtId === home);
  if (i >= 0) {
    if ((d.seats ?? 1) > 1) state.members[i]!.seats -= 1;
    else state.members.splice(i, 1);
  }
  state.candidate = undefined;
  const year = ymd(state.day).y;
  state.term = { start: state.day, electionDay: electionDay(year + 4), number: 1 };
  state.opinion[home] = { rec: Math.max(state.opinion[home]?.rec ?? 0, 0.6), fav: state.opinion[home]?.fav ?? 0 };
  recognizeAll(state, 3);
  state.politics.nextRequest = state.day + 10;
  beginProgram(state);
  MISSIONS.council.forEach((e, k) => state.chains.push({ day: state.day + MISSION_DAYS[k]!, eventId: e.id }));
  chronicle(state, 'office', `Elected to ${p.name}: ${districtName(state, home)}`, 'good');
  message(state, {
    title: `You won! ${memberTitle(p)} for ${districtName(state, home)}`,
    line: `You won with ${pct}. You take your seat now.`,
    body: `You vote on every change that comes before ${p.name}'s ${p.level ? 'legislature' : 'council'}, and you can sponsor your own. The people of ${districtName(state, home)} judge every vote.`,
    kind: 'result',
  });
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
