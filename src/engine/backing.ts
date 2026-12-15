// 1.7: what a campaign runs on besides money. Backers you court with political capital (interest
// groups, your party, the local paper), the volunteers they bring, and pledges to lobbies: money
// and capital now for a bill in your platform, to be passed if you win. Lobbies share one memory
// of whether you keep your word.
import { GROUP_IDS, GROUPS } from '../world/groups';
import { leverDef, leversOf } from '../world/levers';
import { clamp } from '../world/model';
import { placeDef } from '../world/places';
import type { AreaId, GroupId } from '../world/types';
import { districtLean } from './campaign';
import { chronicle } from './chronicle';
import { fundsLabel, gain, message, nudgeFav, nudgeRec, placeOf, sharesIn } from './core';
import { lobbiesOf, lobbyDef, lobbyName, lobbyState, type LobbyDef } from './lobby';
import { PROGRAM } from './program';
import { partyTies } from './party';
import { dealMult, edge } from './skills';
import { staffCampaign, staffer } from './staff';
import { makeRng, type Rng } from './rng';
import type { GameState, Race } from './types';
import { changeLabel } from '../world/politics';

export type Focus = 'field' | 'money' | 'press' | 'digital';
export const FOCUS: Record<Focus, { name: string; line: string }> = {
  field: { name: 'Field organizer', line: 'Volunteers and doors: more people sign up, and they work harder.' },
  money: { name: 'Finance director', line: 'Donors and lobbies: fundraisers and pledges bring in more.' },
  press: { name: 'Press strategist', line: 'Endorsements and the papers: backers say yes more often.' },
  digital: { name: 'Digital director', line: 'Ads and online: every ad dollar goes further.' },
};

export const BACKING = {
  /** Reaching out to a lobby: a meeting to get better terms. They may improve the offer, or walk away. */
  reach: { pc: 5, energy: 5, better: 1.35, base: 0.5 },
  /** Political capital to ask for an endorsement: an interest group, your party, the paper. */
  cost: { lobby: 12, party: 20, paper: 8 },
  energy: 6,
  /** Volunteers each kind of backer brings. */
  volunteers: { union: 70, civic: 45, business: 8, donor: 0, party: 90, paper: 0 },
  /** Each this many volunteers is one more team on election night. */
  perTeam: 80,
  /** What a hundred volunteers do in a week, spread over the race. */
  weekRec: 0.006,
  weekFav: 0.0025,
  /** Lobby pledges: what they pay, as a share of a full core pledge, and the trust they hinge on. */
  second: 0.55,
  trust0: 50,
  kept: 10,
  broken: -18,
  /** Below this lobby trust, no lobby offers a pledge. */
  minTrust: 22,
};

/** Who dislikes seeing you with each kind of backer. */
const FOES: Record<LobbyDef['kind'], Partial<Record<GroupId, number>>> = {
  union: { business: 0.6, affluent: 0.3 },
  business: { workers: 0.5, young: 0.3 },
  civic: { business: 0.3 },
  donor: { workers: 0.5, young: 0.4 },
};

export const focusOf = (state: GameState): Focus | undefined => staffer(state, 'campaign')?.focus as Focus | undefined;
export const lobbyTrust = (state: GameState) => state.lobbyTrust ?? BACKING.trust0;

// ---------- volunteers ----------

export function addVolunteers(state: GameState, n: number) {
  const race = state.race;
  if (!race || n <= 0) return 0;
  const got = Math.round(n * (focusOf(state) === 'field' ? 1.4 : 1));
  race.volunteers = (race.volunteers ?? 0) + got;
  return got;
}

/** Each Monday of a race: volunteers knock on doors for you, spread over the race. */
export function volunteerWeek(state: GameState) {
  const race = state.race;
  if (!race || !race.volunteers) return;
  const k = (race.volunteers / 100) * (focusOf(state) === 'field' ? 1.3 : 1);
  const per = k / Math.max(1, Math.sqrt(race.districts.length));
  for (const d of race.districts) {
    if (!state.opinion[d]) continue;
    nudgeRec(state, d, BACKING.weekRec * per);
    nudgeFav(state, d, BACKING.weekFav * per);
  }
}

/** Election-night teams: the volunteers you have, on top of the ones you started with. */
export const nightTeams = (state: GameState) => Math.floor((state.race?.volunteers ?? 0) / BACKING.perTeam);

// ---------- endorsements ----------

export type BackerKind = 'lobby' | 'party' | 'paper';
export interface Prospect {
  id: string;
  kind: BackerKind;
  name: string;
  line: string;
  status: 'backing' | 'against' | 'declined' | 'open';
  chance: number;
  cost: number;
  /** What they bring if they say yes. */
  funds: number;
  volunteers: number;
  /** Groups who like and dislike seeing them with you. */
  pleases: GroupId[];
  angers: GroupId[];
}

const raceLobbies = (state: GameState) => (state.race ? lobbiesOf(placeDef(state.race.placeId)) : []);

/** How well your platform speaks to what a lobby's people care about, 0..1. */
function platformFit(state: GameState, L: LobbyDef): number {
  const pf = state.platform ?? state.program;
  if (!pf) return 0;
  let fit = 0;
  for (const [w, list] of [[1, pf.core], [0.5, pf.second]] as const) {
    for (const a of list) fit += w * areaPull(L, a);
  }
  return clamp(fit / 1.5, 0, 1);
}

/** Which areas each kind of lobby cares about. */
const LOBBY_AREAS: Record<string, AreaId[]> = {
  police: ['safety'], fire: ['safety'], teachers: ['education'], transitWorkers: ['transit'], cityWorkers: ['civic', 'taxes'],
  chamber: ['economy', 'taxes'], builders: ['housing', 'economy'], landlords: ['housing', 'taxes'], tenants: ['housing', 'social'],
  hospital: ['health'], greens: ['environment', 'transit', 'parks'], neighbors: ['housing', 'safety', 'parks'], parents: ['education', 'parks'],
  riders: ['transit'], arts: ['parks'], charities: ['social', 'health'], seniorsCouncil: ['health', 'social'], hospitality: ['economy', 'parks'],
  labor: ['economy', 'social'], farm: ['economy', 'environment'], defense: ['safety', 'economy'], patron: ['taxes', 'economy'],
};
const areaPull = (L: LobbyDef, a: AreaId) => ((LOBBY_AREAS[L.id] ?? []).includes(a) ? 1 : 0);

const mgr = (state: GameState) => staffCampaign(state);

function lobbyChance(state: GameState, L: LobbyDef): number {
  const rel = lobbyState(state, L.id).rel;
  const pledged = (state.lobbyPledges ?? []).some((p) => p.lobbyId === L.id && p.status === 'open') ? 0.3 : 0;
  return clamp(0.22 + rel / 160 + 0.3 * platformFit(state, L) + pledged + 0.15 * edge(state, 'negotiation', 'charisma') + 0.4 * mgr(state) + (focusOf(state) === 'press' ? 0.1 : 0), 0.04, 0.92);
}

/** Your party: it backs its own, and those who keep close to its line. */
function partyChance(state: GameState, partyId: 'D' | 'R'): number {
  const own = state.player.party === partyId;
  const lean = state.race ? state.race.districts.reduce((a, d) => a + districtLean(state, d), 0) / state.race.districts.length : 0;
  // A party bets on candidates who can win where they run.
  const ground = partyId === 'D' ? -lean : lean;
  // 1.10: a party backs those it knows: no connections, no endorsement. Winning its primary seals it.
  const pr = state.race?.primary;
  if (own && pr?.result === 'lost') return 0;
  const known = own ? (pr?.result === 'won' ? 0.3 : 0) + 0.12 + (0.7 * partyTies(state)) / 100 : state.player.party === 'I' ? 0.3 : 0;
  if (own && partyTies(state) < 5) return 0;
  return clamp(known + 0.2 * ground + 0.1 * edge(state, 'negotiation') + 0.3 * mgr(state) + (state.stats.integrity - 60) / 200, 0, 0.92);
}

function paperChance(state: GameState): number {
  return clamp(0.15 + (state.stats.integrity - 55) / 80 + 0.2 * edge(state, 'intelligence', 'oratory') + (focusOf(state) === 'press' ? 0.15 : 0) + 0.3 * mgr(state), 0.03, 0.9);
}

export function prospects(state: GameState): Prospect[] {
  const race = state.race;
  if (!race || !race.candidates.some((c) => c.player)) return [];
  const place = placeDef(race.placeId);
  const st = (id: string) => race.backers?.[id] ?? 'open';
  const out: Prospect[] = [];
  const parties = state.player.party === 'I' ? (['D', 'R'] as const) : ([state.player.party] as const);
  for (const p of parties) {
    out.push({
      id: `party-${p}`, kind: 'party', name: p === 'D' ? 'The Democratic Party' : 'The Republican Party',
      line: state.player.party === p ? 'Your own party: money, volunteers and its base, if it thinks you can win.' : 'You are independent; a party can still back you.',
      status: st(`party-${p}`), chance: partyChance(state, p), cost: BACKING.cost.party,
      funds: Math.round(1200 / 50) * 50, volunteers: BACKING.volunteers.party, pleases: [], angers: [],
    });
  }
  out.push({
    id: 'paper', kind: 'paper', name: place.level === 'nation' ? 'The national papers' : place.level === 'state' ? 'The state’s big papers' : 'The local paper',
    line: 'An editorial endorsement: people learn your name, and some trust it more.', status: st('paper'), chance: paperChance(state),
    cost: BACKING.cost.paper, funds: 0, volunteers: 0, pleases: [], angers: [],
  });
  for (const L of raceLobbies(state)) {
    out.push({
      id: L.id, kind: 'lobby', name: lobbyName(place, L.id), line: L.line, status: st(L.id), chance: lobbyChance(state, L), cost: BACKING.cost.lobby,
      funds: Math.round((900 * L.purse * (focusOf(state) === 'money' ? 1.2 : 1)) / 50) * 50, volunteers: BACKING.volunteers[L.kind],
      pleases: Object.keys(L.voice) as GroupId[], angers: Object.keys(FOES[L.kind]) as GroupId[],
    });
  }
  // 1.10: meetings warm them up.
  const warm = race.warm ?? {};
  for (const p of out) if (warm[p.id] && p.chance > 0) p.chance = clamp(p.chance + warm[p.id]!, 0, 0.95);
  return out;
}

/** A lobby's people see you with their leaders: those groups warm a little, their foes cool a little. */
export function liftWithBacker(state: GameState, lobbyId: string, k: number) {
  const L = lobbyDef(lobbyId);
  groupLift(state, L.voice, FOES[L.kind], k);
}

export function seekError(state: GameState, id: string): string | undefined {
  const p = prospects(state).find((x) => x.id === id);
  if (!p) return 'Not in this race';
  if (p.status !== 'open') return p.status === 'backing' ? 'Already backing you' : p.status === 'against' ? 'Already backing someone else' : 'They said no this time';
  if (state.stats.pc < p.cost) return 'Not enough political capital';
  if (state.stats.energy < BACKING.energy) return 'Not enough energy';
  if (state.race && state.day >= state.race.electionDay) return 'Too late';
  return undefined;
}

/** Lift (or cool) the groups who trust a backer, district by district. */
function groupLift(state: GameState, pleases: Partial<Record<GroupId, number>>, angers: Partial<Record<GroupId, number>>, k: number) {
  const race = state.race!;
  for (const d of race.districts) {
    if (!state.opinion[d]) continue;
    const sh = sharesIn(state, d);
    let lift = 0;
    for (const g of GROUP_IDS) lift += sh[g] * ((pleases[g] ?? 0) - 0.5 * (angers[g] ?? 0));
    if (lift) nudgeFav(state, d, k * lift);
  }
}

/** Ask for an endorsement, spending political capital. They say yes or no now. */
export function seekEndorsement(prev: GameState, id: string, roll: number): GameState {
  if (seekError(prev, id)) return prev;
  const state = structuredClone(prev);
  const race = state.race!;
  const p = prospects(state).find((x) => x.id === id)!;
  gain(state, { pc: -p.cost, energy: -BACKING.energy });
  race.backers ??= {};
  if (roll >= p.chance) {
    race.backers[id] = 'declined';
    message(state, { title: `${p.name} passed`, line: `They will not endorse anyone yet, or not you. Your record, your platform and who runs your campaign change the odds.`, kind: 'info' });
    return state;
  }
  race.backers[id] = 'backing';
  backerJoins(state, p);
  return state;
}

function backerJoins(state: GameState, p: Prospect) {
  const race = state.race!;
  gain(state, { funds: p.funds });
  const vol = addVolunteers(state, p.volunteers);
  if (p.kind === 'party') {
    // The party's own voters come home.
    const partyId = p.id.endsWith('D') ? 'D' : 'R';
    for (const d of race.districts) {
      if (!state.opinion[d]) continue;
      const fit = (partyId === 'D' ? -1 : 1) * districtLean(state, d);
      nudgeFav(state, d, 0.03 + 0.04 * fit);
    }
  } else if (p.kind === 'paper') {
    for (const d of race.districts) {
      if (!state.opinion[d]) continue;
      nudgeRec(state, d, 0.05);
      nudgeFav(state, d, 0.025);
    }
  } else {
    const L = lobbyDef(p.id);
    groupLift(state, L.voice, FOES[L.kind], 0.06);
    lobbyState(state, L.id).rel = clamp(lobbyState(state, L.id).rel + 10, -100, 100);
  }
  chronicle(state, 'race', `Endorsed by ${p.name}`, 'good');
  message(state, {
    title: `${p.name} endorses you`,
    line: [p.funds ? `${fundsLabel(state, p.funds)} for the war chest` : '', vol ? `${vol} volunteers` : '', p.kind === 'lobby' ? 'the people who trust them warm to you, and some who don’t cool' : p.kind === 'paper' ? 'more people know your name' : 'its voters come home'].filter(Boolean).join(' · ') + '.',
    kind: 'result',
  });
}

/** As a race opens: the groups that already love or loathe you say so. */
export function openingBackers(state: GameState, ends: { id: string; rel: number }[]) {
  const race = state.race!;
  race.backers ??= {};
  for (const e of ends) race.backers[e.id] = e.rel > 0 ? 'backing' : 'against';
  for (const e of ends) if (e.rel > 0) addVolunteers(state, BACKING.volunteers[lobbyDef(e.id).kind]);
}

// ---------- lobby pledges ----------

export interface LobbyPledge {
  id: number;
  lobbyId: string;
  placeId: string;
  leverId: string;
  from: number;
  to: number;
  weight: 'core' | 'second';
  funds: number;
  pc: number;
  made: number;
  status: 'open' | 'kept' | 'broken' | 'void';
}

/** What a lobby would want written into your platform, for the place you are running in: one step on the law it has most at stake in. */
export function pledgeAsk(state: GameState, lobbyId: string): { leverId: string; from: number; to: number } | undefined {
  const race = state.race;
  if (!race) return undefined;
  const L = lobbyDef(lobbyId);
  const here = race.placeId === state.placeId;
  let best: { leverId: string; from: number; to: number; gain: number } | undefined;
  for (const l of leversOf(placeDef(race.placeId))) {
    if (l.plan || l.change || l.months || l.design || l.options.length < 2) continue;
    const cur = here ? (state.city.settings[l.id] ?? l.def) : l.def;
    const a = l.options[cur]!;
    for (const to of [cur - 1, cur + 1]) {
      const b = l.options[to];
      if (!b) continue;
      let g = 1.6 * ((b.stake?.[lobbyId] ?? 0) - (a.stake?.[lobbyId] ?? 0));
      if (l.fund && L.funds?.[l.fund] && a.fund !== undefined && b.fund !== undefined) g += 14 * L.funds[l.fund]! * (b.fund - a.fund);
      if (g > 0.5 && (!best || g > best.gain)) best = { leverId: l.id, from: cur, to, gain: g };
    }
  }
  return best && { leverId: best.leverId, from: best.from, to: best.to };
}

export interface PledgeOffer {
  lobbyId: string;
  name: string;
  leverId: string;
  from: number;
  to: number;
  label: string;
  area: AreaId;
  core: { funds: number; pc: number };
  second: { funds: number; pc: number };
}

/** The lobbies that would pay for a place in your platform, and what they ask. */
export function pledgeOffers(state: GameState): PledgeOffer[] {
  const race = state.race;
  if (!race || state.day >= race.electionDay || lobbyTrust(state) < BACKING.minTrust) return [];
  const place = placeDef(race.placeId);
  const taken = new Set((state.lobbyPledges ?? []).filter((p) => p.status === 'open').flatMap((p) => [p.lobbyId, p.leverId]));
  const trust = 0.5 + lobbyTrust(state) / 100;
  const out: PledgeOffer[] = [];
  for (const L of raceLobbies(state)) {
    if (taken.has(L.id) || race.backers?.[L.id] === 'against' || race.talks?.[L.id] === 'walked' || lobbyState(state, L.id).rel <= -30) continue;
    const ask = pledgeAsk(state, L.id);
    if (!ask || taken.has(ask.leverId)) continue;
    const size = trust * dealMult(state) * (focusOf(state) === 'money' ? 1.2 : 1) * (race.talks?.[L.id] === 'better' ? BACKING.reach.better : 1);
    const funds = Math.round(((500 + 1000 * L.purse) * size) / 50) * 50;
    const pc = Math.round(clamp((L.kind === 'union' || L.kind === 'civic' ? 14 : 8) * size, 3, 24));
    out.push({
      lobbyId: L.id, name: lobbyName(place, L.id), ...ask, label: changeLabel(ask.leverId, ask.from, ask.to), area: leverDef(ask.leverId).area,
      core: { funds, pc }, second: { funds: Math.round((funds * BACKING.second) / 50) * 50, pc: Math.round(pc * BACKING.second) },
    });
  }
  return out.sort((a, b) => b.core.funds - a.core.funds);
}

export function pledgeError(state: GameState, lobbyId: string, weight: 'core' | 'second'): string | undefined {
  const o = pledgeOffers(state).find((x) => x.lobbyId === lobbyId);
  if (!o) return 'No offer from them now';
  const pf = state.platform;
  if (pf?.core.includes(o.area) || (weight === 'second' && pf?.second.includes(o.area))) return undefined;
  const room = weight === 'core' ? PROGRAM.core - (pf?.core.length ?? 0) : PROGRAM.second - (pf?.second.length ?? 0);
  if (room <= 0) return `No room left among your ${weight === 'core' ? 'core' : 'secondary'} items`;
  return undefined;
}

/** Take a lobby's money and capital; their bill goes into your platform, and if you win you owe them it. */
export function takePledge(prev: GameState, lobbyId: string, weight: 'core' | 'second'): GameState {
  if (pledgeError(prev, lobbyId, weight)) return prev;
  const state = structuredClone(prev);
  const race = state.race!;
  const o = pledgeOffers(state).find((x) => x.lobbyId === lobbyId)!;
  const pay = o[weight];
  const pf = (state.platform ??= { placeId: race.placeId, core: [], second: [], set: state.day });
  if (!pf.core.includes(o.area) && !pf.second.includes(o.area)) (weight === 'core' ? pf.core : pf.second).push(o.area);
  else if (weight === 'core' && pf.second.includes(o.area)) {
    pf.second = pf.second.filter((a) => a !== o.area);
    pf.core.push(o.area);
  }
  (state.lobbyPledges ??= []).push({ id: state.nextUid++, lobbyId, placeId: race.placeId, leverId: o.leverId, from: o.from, to: o.to, weight, funds: pay.funds, pc: pay.pc, made: state.day, status: 'open' });
  gain(state, { funds: pay.funds, pc: pay.pc });
  const L = lobbyDef(lobbyId);
  lobbyState(state, lobbyId).rel = clamp(lobbyState(state, lobbyId).rel + 12, -100, 100);
  // It is public: the people who trust them warm to you, and the people who don't notice too.
  groupLift(state, L.voice, FOES[L.kind], 0.025 * (weight === 'core' ? 1 : 0.6));
  if (L.kind === 'business' || L.kind === 'donor') gain(state, { integrity: -1 });
  message(state, {
    title: `A pledge to ${o.name}`,
    line: `${o.label}, as a ${weight === 'core' ? 'core' : 'secondary'} item of your platform. They paid ${fundsLabel(state, pay.funds)} and ${pay.pc} political capital. Win, and they expect it passed this term.`,
    kind: 'info',
  });
  return state;
}

const keptNow = (state: GameState, p: LobbyPledge) => {
  const l = leverDef(p.leverId);
  const now = state.city.settings[p.leverId] ?? l.def;
  return Math.sign(now - p.from) === Math.sign(p.to - p.from) && Math.abs(now - p.from) >= Math.abs(p.to - p.from);
};

/** The race is lost: the pledges it made are off, without blame. */
export function voidPledges(state: GameState, placeId: string) {
  for (const p of state.lobbyPledges ?? []) if (p.status === 'open' && p.placeId === placeId) p.status = 'void';
}

/** During the term: a pledged bill that is now law is a kept pledge. */
export function checkPledges(state: GameState) {
  for (const p of state.lobbyPledges ?? []) if (p.status === 'open' && p.placeId === state.placeId && !state.candidate && keptNow(state, p)) settlePledge(state, p, true);
}

/** The term is up: whatever is still owed is broken. */
export function judgeLobbyPledges(state: GameState) {
  for (const p of state.lobbyPledges ?? []) {
    if (p.status !== 'open' || p.placeId !== state.placeId || p.made >= state.term.start) continue;
    settlePledge(state, p, keptNow(state, p));
  }
}

function settlePledge(state: GameState, p: LobbyPledge, kept: boolean) {
  p.status = kept ? 'kept' : 'broken';
  const name = lobbyName(placeOf(state), p.lobbyId);
  const before = lobbyTrust(state);
  state.lobbyTrust = clamp(before + (kept ? BACKING.kept : BACKING.broken) * (p.weight === 'core' ? 1 : 0.6), 0, 100);
  lobbyState(state, p.lobbyId).rel = clamp(lobbyState(state, p.lobbyId).rel + (kept ? 15 : -35), -100, 100);
  if (!kept) gain(state, { integrity: -5 });
  chronicle(state, 'promise', `${kept ? 'Kept' : 'Broke'} a pledge to ${name}`, kept ? 'good' : 'bad');
  message(state, {
    title: kept ? `Pledge kept: ${name}` : `Pledge broken: ${name}`,
    line: kept
      ? `${changeLabel(p.leverId, p.from, p.to)} is law. Every lobby hears that your word is good.`
      : `You took their money for ${changeLabel(p.leverId, p.from, p.to).toLowerCase()} and did not deliver. Every lobby hears about it: their offers will be smaller, or stop.`,
    kind: 'result',
    impact: [{ label: 'Lobby trust', before: `${Math.round(before)}`, after: `${Math.round(state.lobbyTrust)}`, tone: kept ? 'up' : 'down' }],
  });
}

/** Ask for an endorsement, with the game's own dice. */
export function askEndorsement(prev: GameState, id: string): GameState {
  if (seekError(prev, id)) return prev;
  const rng = makeRng(prev.seed);
  const roll = rng.next();
  const state = seekEndorsement(prev, id, roll);
  state.seed = rng.seed();
  return state;
}

// ---------- your opponents' backers ----------

/** A lobby's people lean this way, -1 (left) to +1 (right). */
const lobbyLean = (L: LobbyDef) => {
  const ids = Object.keys(L.voice) as GroupId[];
  return ids.length ? ids.reduce((a, g) => a + GROUPS[g].lean, 0) / ids.length : 0;
};

/** At the start of a race each opponent has their party, maybe a lobby that fits them, and volunteers to match. */
export function rivalBackers(state: GameState, rng: Rng, race: Race) {
  const lobbies = lobbiesOf(placeDef(race.placeId));
  for (const c of race.candidates) {
    if (c.player) continue;
    const names: string[] = [];
    let vol = 15 + Math.round(rng.next() * 30);
    if (c.party !== 'I' && c.party !== state.player.party) {
      names.push(c.party === 'D' ? 'The Democratic Party' : 'The Republican Party');
      vol += BACKING.volunteers.party * 0.6;
    }
    const fits = lobbies.filter((L) => !race.backers?.[L.id] && Math.sign(lobbyLean(L)) === Math.sign(c.lean || 0.01));
    if (fits.length && rng.next() < 0.7) {
      const L = fits[Math.floor(rng.next() * fits.length)]!;
      names.push(lobbyName(placeDef(race.placeId), L.id));
      race.backers = { ...(race.backers ?? {}), [L.id]: 'against' };
      vol += BACKING.volunteers[L.kind] * 0.6;
    }
    c.backers = names;
    c.volunteers = Math.round(vol);
  }
}

/** Each Monday: an opponent's volunteers knock on doors for them, as yours do for you. */
export function rivalVolunteerWeek(race: Race) {
  for (const c of race.candidates) {
    if (c.player || !c.volunteers) continue;
    const per = c.volunteers / 100 / Math.max(1, Math.sqrt(race.districts.length));
    for (const w of race.districts) {
      c.rec[w] = clamp((c.rec[w] ?? 0) + BACKING.weekRec * per * (1 - (c.rec[w] ?? 0)), 0, 1);
      c.fav[w] = clamp((c.fav[w] ?? 0) + BACKING.weekFav * per, -1, 1);
    }
  }
}

// ---------- reaching out to a lobby ----------

export function reachError(state: GameState, lobbyId: string): string | undefined {
  const race = state.race;
  if (!race) return 'Only during a campaign';
  if (race.talks?.[lobbyId]) return race.talks[lobbyId] === 'better' ? 'Terms already improved' : 'They walked away';
  if (!pledgeOffers(state).some((o) => o.lobbyId === lobbyId)) return 'Not offering';
  if (state.stats.pc < BACKING.reach.pc) return 'Not enough political capital';
  if (state.stats.energy < BACKING.reach.energy) return 'Not enough energy';
  return undefined;
}

/** Chance a lobby improves its terms when you meet them: your negotiating, their trust in your word. */
export const reachChance = (state: GameState) => clamp(BACKING.reach.base + 0.3 * edge(state, 'negotiation') + (lobbyTrust(state) - BACKING.trust0) / 200, 0.15, 0.85);

/** Meet a lobby to negotiate: better terms (×1.35), or they walk away for this race. */
export function reachOut(prev: GameState, lobbyId: string): GameState {
  if (reachError(prev, lobbyId)) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const won = rng.next() < reachChance(state);
  state.seed = rng.seed();
  gain(state, { pc: -BACKING.reach.pc, energy: -BACKING.reach.energy });
  state.race!.talks = { ...(state.race!.talks ?? {}), [lobbyId]: won ? 'better' : 'walked' };
  const name = lobbyName(placeDef(state.race!.placeId), lobbyId);
  message(state, { title: won ? `${name}: better terms` : `${name} walked away`, line: won ? 'You talked them up: their offer is about a third bigger.' : 'You pushed too hard. They will not deal with you this race.', kind: 'result' });
  return state;
}
