// 1.10: your party. You start as a Democrat, a Republican or an independent; you can join a party,
// or leave one. Inside a party what counts is connections: the committee, the chair, the people who
// knock doors for each other. A party backs those it knows. With no connections it will not
// endorse you, and when you run for a bigger office its primary voters pick someone they know.
import { clamp } from '../world/model';
import { districtLean } from './campaign';
import { chronicle } from './chronicle';
import { gain, message, nudgeFav } from './core';
import { dayOf, formatDay, ymd } from './calendar';
import { edge } from './skills';
import type { Rng } from './rng';
import type { GameState, Party } from './types';

export type PartyAct = 'committee' | 'volunteer' | 'donate' | 'chair' | 'speech';

export const PARTY = {
  /** Connections you start with: a sitting official is known to the party; a first-time candidate a little. */
  start: { official: 45, candidate: 35 },
  /** Each kind of party work can be done again after this many days. */
  every: 14,
  /** With no party work for this long, connections fade a point a month. */
  idle: 60,
  join: { pc: 10, ties: 10 },
  acts: {
    committee: { name: 'County committee meeting', line: 'An evening of minutes and motions. The people who run the party see you show up.', energy: 4, pc: 0, funds: 0, ties: 5 },
    volunteer: { name: 'Knock doors for the party’s candidates', line: 'A Saturday working for someone else’s race. They remember.', energy: 10, pc: 0, funds: 0, ties: 9 },
    donate: { name: 'Give to the party', line: 'From your campaign account to the party’s, in the open and within the limits.', energy: 1, pc: 0, funds: 800, ties: 6 },
    chair: { name: 'Dinner with the party chair', line: 'Who is running for what, and what the party needs from you. You pay for the meal.', energy: 4, pc: 6, funds: 150, ties: 8 },
    speech: { name: 'Speak at the party dinner', line: 'Five minutes at the lectern: a good speech is worth a lot, a flat one little.', energy: 6, pc: 3, funds: 0, ties: 4 },
  } as Record<PartyAct, { name: string; line: string; energy: number; pc: number; funds: number; ties: number }>,
  /** Primary: odds from connections, how well you are liked and how you come across. */
  primary: { base: 0.04, ties: 1.0, approval: 0.3, charisma: 0.1, incumbent: 0.3 },
};

export const PARTY_NAME: Record<Exclude<Party, 'I'>, string> = { D: 'Democratic Party', R: 'Republican Party' };
export const partyName = (p: Party) => (p === 'I' ? 'no party' : `the ${PARTY_NAME[p]}`);
export const partyTies = (state: GameState) => (state.player.party === 'I' ? 0 : (state.partyTies ?? PARTY.start.official));
export const PARTY_ACTS = Object.keys(PARTY.acts) as PartyAct[];

export function tiesLabel(t: number): string {
  return t >= 75 ? 'An insider' : t >= 50 ? 'Well connected' : t >= 30 ? 'Known' : t >= 12 ? 'A face in the room' : 'A stranger to them';
}

const inRace = (state: GameState) => !!state.race && state.race.candidates.some((c) => c.player) && state.day < state.race.electionDay;

export function partyActError(state: GameState, act: PartyAct): string | undefined {
  if (state.player.party === 'I') return 'Join a party first';
  const a = PARTY.acts[act];
  const last = state.partyDone?.[act];
  if (last !== undefined && state.day - last < PARTY.every) return `Again on ${formatDay(last + PARTY.every, false)}`;
  if (state.stats.energy < a.energy) return 'Not enough energy';
  if (state.stats.pc < a.pc) return 'Not enough political capital';
  if (state.stats.funds < a.funds) return 'Not enough money';
  return undefined;
}

/** Work for the party: connections go up. */
export function doPartyAct(prev: GameState, act: PartyAct): GameState {
  if (partyActError(prev, act)) return prev;
  const state = structuredClone(prev);
  const a = PARTY.acts[act];
  gain(state, { energy: -a.energy, pc: -a.pc, funds: -a.funds });
  const k = act === 'speech' ? 1 + 1.5 * Math.max(0, edge(state, 'oratory', 'charisma')) : act === 'chair' ? 1 + 0.5 * Math.max(0, edge(state, 'negotiation')) : 1;
  const got = Math.round(a.ties * k);
  state.partyTies = clamp(partyTies(state) + got, 0, 100);
  state.partyDone = { ...(state.partyDone ?? {}), [act]: state.day };
  message(state, { title: `${a.name}: +${got} connections`, line: `You are now “${tiesLabel(state.partyTies)}” in ${partyName(state.player.party)} (${Math.round(state.partyTies)} of 100).`, kind: 'result' });
  return state;
}

export function joinError(state: GameState, p: Party): string | undefined {
  if (inRace(state)) return 'Not in the middle of a race';
  if (state.player.party === p) return 'Already your party';
  if (p !== 'I' && state.player.party !== 'I') return 'Leave your party first';
  if (p !== 'I' && state.stats.pc < PARTY.join.pc) return 'Not enough political capital';
  return undefined;
}

/** Join a party (from independent), or leave yours. Its voters notice either way. */
export function changeParty(prev: GameState, p: Party): GameState {
  if (joinError(prev, p)) return prev;
  const state = structuredClone(prev);
  const was = state.player.party;
  const sign = (x: Party) => (x === 'D' ? -1 : x === 'R' ? 1 : 0);
  for (const d of Object.keys(state.opinion)) {
    const lean = districtLean(state, d);
    // Where the party you leave is strong you lose a little; where the one you join is strong you gain a little.
    nudgeFav(state, d, 0.02 * (sign(p) - sign(was)) * lean);
  }
  state.player.party = p;
  if (p === 'I') {
    state.partyTies = 0;
    chronicle(state, 'office', `Left ${partyName(was)}`);
    message(state, { title: `You left ${partyName(was)}`, line: 'You are an independent now: no primary to win, but no party machine behind you either. Its loyal voters cool a little.', kind: 'result' });
  } else {
    gain(state, { pc: -PARTY.join.pc });
    state.partyTies = PARTY.join.ties;
    chronicle(state, 'office', `Joined ${partyName(p)}`);
    message(state, { title: `You joined ${partyName(p)}`, line: 'Nobody there knows you yet. Show up, work for its candidates, and it will back you when you run.', kind: 'result' });
  }
  return state;
}

/** Each month: connections fade if you have not done anything for the party in a while. */
export function partyMonth(state: GameState) {
  if (state.player.party === 'I' || state.partyTies === undefined) return;
  const last = Math.max(-Infinity, ...Object.values(state.partyDone ?? {}));
  if (state.day - (Number.isFinite(last) ? last : state.partyStart ?? 0) > PARTY.idle) state.partyTies = Math.max(0, state.partyTies - 1);
}

// ---------- primaries ----------

/** Odds of winning your party's nomination today. */
export function primaryChance(state: GameState, incumbent = false): number {
  const P = PARTY.primary;
  const app = state.stats.approval / 100;
  return clamp(P.base + (P.ties * partyTies(state)) / 100 + P.approval * (app - 0.5) + P.charisma * edge(state, 'charisma') + (incumbent ? P.incumbent : 0), 0.03, 0.97);
}

/** A race for a bigger office: a party member must first win the primary, a few weeks in. */
export function schedulePrimary(state: GameState, rng: Rng) {
  const race = state.race;
  if (!race || state.player.party === 'I') return;
  const y = ymd(race.electionDay).y;
  const day = Math.max(state.day + 21, Math.min(dayOf(y, 5, 1), race.electionDay - 45));
  if (day >= race.electionDay - 14) return;
  const names = ['Dana Whitfield', 'Marcus Oyelaran', 'Priya Chandran', 'Tom Kowalczyk', 'Elena Ruiz', 'Grant Hollis', 'Joy Abernathy'];
  race.primary = { day, rival: names[Math.floor(rng.next() * names.length)]!, party: state.player.party };
}

/** Primary day: win and the party is behind you; lose and you run on as an independent, without it. */
export function runPrimary(state: GameState, rng: Rng) {
  const race = state.race;
  const pr = race?.primary;
  if (!race || !pr || pr.result || state.day !== pr.day) return;
  const p = primaryChance(state);
  const won = rng.next() < p;
  pr.result = won ? 'won' : 'lost';
  const party = PARTY_NAME[pr.party];
  if (won) {
    state.partyTies = clamp(partyTies(state) + 5, 0, 100);
    chronicle(state, 'race', `Won the ${party.replace(' Party', '')} primary`, 'good');
    message(state, { title: `You won the primary`, line: `${party.replace(' Party', '')} voters chose you over ${pr.rival}. You are the nominee: the party's voters and its ballot line are yours.`, kind: 'result' });
    return;
  }
  race.backers = { ...(race.backers ?? {}), [`party-${pr.party}`]: 'against' };
  const me = race.candidates.find((c) => c.player);
  if (me) me.party = 'I';
  for (const d of race.districts) {
    if (!state.opinion[d]) continue;
    nudgeFav(state, d, -0.02 - 0.03 * Math.max(0, (pr.party === 'D' ? -1 : 1) * districtLean(state, d)));
  }
  chronicle(state, 'race', `Lost the primary to ${pr.rival}`, 'bad');
  message(state, {
    title: `You lost the primary to ${pr.rival}`,
    line: `The party went with someone it knows (your odds were ${Math.round(p * 100)}%). You stay on the ballot as an independent, without its voters, money or volunteers.`,
    body: 'Connections decide primaries: committee meetings, working for other candidates, the chair. Build them on My team → Party before the next run.',
    kind: 'result',
  });
}

export const primaryLine = (state: GameState) => {
  const pr = state.race?.primary;
  if (!pr) return undefined;
  return pr.result ? (pr.result === 'won' ? `Won the primary against ${pr.rival}` : `Lost the primary to ${pr.rival}; running as an independent`) : `Primary on ${formatDay(pr.day, false)} against ${pr.rival}: ${Math.round(primaryChance(state) * 100)}% today`;
};

