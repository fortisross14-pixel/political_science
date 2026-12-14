// The platform you run on. While campaigning you pick a few areas as the core of your
// program and a few more as secondary. In office, what you get done there counts for more;
// at the end of the term each item is judged on two things: did you act, and did it get
// better? Core items are judged hard, even when the cause was out of your hands.
import { areaScore } from '../world/areas';
import { areasOf } from '../world/levers';
import { driversOf, viewOf } from '../world/model';
import { placeDef } from '../world/places';
import type { AreaId } from '../world/types';
import { chronicle } from './chronicle';
import { addRecord, message, placeOf } from './core';
import type { GameState } from './types';

export type Weight = 'core' | 'second';

/** What you are campaigning on, for the place the race is for. */
export interface Platform {
  placeId: string;
  core: AreaId[];
  second: AreaId[];
  set: number;
}

/** The platform you won on, being carried out this term. */
export interface Program extends Platform {
  start: number;
  /** Each area's score the day the term began. */
  base: Partial<Record<AreaId, number>>;
  /** Measures of yours put in force in each area this term. */
  acted: Partial<Record<AreaId, number>>;
  judged?: boolean;
}

export const PROGRAM = {
  core: 2,
  second: 3,
  /** How much more what you do in a program area is worth to voters. */
  boost: { core: 2, second: 1.5 },
  /** How far an area's score has to move to count as better or worse. */
  band: 2,
  /** Approval with everyone at the end of the term: [acted, did not act] x [better, no change, worse]. */
  verdict: {
    core: { acted: { up: 3, flat: 0.5, down: -2 }, idle: { up: 0.8, flat: -1.5, down: -3.5 } },
    second: { acted: { up: 1.5, flat: 0.25, down: -1 }, idle: { up: 0.4, flat: -0.75, down: -1.75 } },
  },
  /** A program can still be set this many days into a term begun without one. */
  late: 90,
};

const areaNow = (state: GameState, area: AreaId) => areaScore(area, viewOf(state.city, driversOf(state.city)));

/** How much a promise rides on an area, this term. */
export function weightOf(state: GameState, area: AreaId): Weight | undefined {
  const p = state.program;
  if (!p || p.judged || p.placeId !== state.placeId) return undefined;
  return p.core.includes(area) ? 'core' : p.second.includes(area) ? 'second' : undefined;
}
export const boostOf = (state: GameState, area: AreaId) => {
  const w = weightOf(state, area);
  return w ? PROGRAM.boost[w] : 1;
};

/** Where a platform can be chosen now, and for which place: a race you are in, or the first months of a term begun without one. */
export function platformPlace(state: GameState): string | undefined {
  if (state.race && state.race.candidates.some((c) => c.player) && state.day < state.race.electionDay) return state.race.placeId;
  if (!state.candidate && (!state.program || state.program.start < state.term.start) && state.day - state.term.start <= PROGRAM.late) return state.placeId;
  return undefined;
}

export function programAreas(placeId: string) {
  return areasOf(placeDef(placeId));
}

export function platformError(state: GameState, core: AreaId[], second: AreaId[]): string | undefined {
  const placeId = platformPlace(state);
  if (!placeId) return 'Only while you campaign, or early in a term';
  if (!core.length) return 'Pick at least one core item';
  if (core.length > PROGRAM.core) return `At most ${PROGRAM.core} core items`;
  if (second.length > PROGRAM.second) return `At most ${PROGRAM.second} secondary items`;
  const ok = new Set(programAreas(placeId).map((a) => a.id));
  if ([...core, ...second].some((a) => !ok.has(a))) return 'Not an area of this office';
  if (core.some((a) => second.includes(a))) return 'An item is either core or secondary';
  return undefined;
}

/** Choose (or change) your platform. During a race it is what you will be judged on if you win; early in a term it starts now. */
export function setPlatform(prev: GameState, core: AreaId[], second: AreaId[]): GameState {
  if (platformError(prev, core, second)) return prev;
  const state = structuredClone(prev);
  const placeId = platformPlace(state)!;
  const pf: Platform = { placeId, core: [...core], second: [...second], set: state.day };
  if (state.race && state.race.placeId === placeId && state.day < state.race.electionDay) {
    state.platform = pf;
    message(state, { title: 'Your platform is set', line: platformLine(state, pf), kind: 'info' });
  } else {
    state.platform = undefined;
    beginProgram(state, pf);
  }
  return state;
}

export function platformLine(_state: GameState, pf: Platform): string {
  const names = Object.fromEntries(programAreas(pf.placeId).map((a) => [a.id, a.name]));
  const core = pf.core.map((a) => names[a]).join(' and ');
  const second = pf.second.map((a) => names[a]).join(', ');
  return `Core: ${core}.${second ? ` Also: ${second}.` : ''} What you get done there counts double (one and a half times for the rest); if they get worse, it is on you.`;
}

/** The term begins: the platform you won on becomes the program you are judged on. */
export function beginProgram(state: GameState, pf: Platform | undefined = state.platform) {
  state.platform = undefined;
  if (!pf || pf.placeId !== state.placeId) return;
  const base: Program['base'] = {};
  for (const a of [...pf.core, ...pf.second]) base[a] = areaNow(state, a);
  state.program = { ...pf, start: state.day, base, acted: {} };
  message(state, { title: 'Your program for this term', line: platformLine(state, pf), kind: 'info' });
}

/** A measure of yours went into force: if it is in your program, it counts as acting on it. */
export function noteActed(state: GameState, area: AreaId) {
  const p = state.program;
  if (!p || p.judged || !weightOf(state, area)) return;
  p.acted[area] = (p.acted[area] ?? 0) + 1;
}

export type Outcome = 'up' | 'flat' | 'down';
export function itemStatus(state: GameState, area: AreaId): { change: number; outcome: Outcome; acted: number } {
  const p = state.program!;
  const change = areaNow(state, area) - (p.base[area] ?? areaNow(state, area));
  return { change, outcome: change >= PROGRAM.band ? 'up' : change <= -PROGRAM.band ? 'down' : 'flat', acted: p.acted[area] ?? 0 };
}
export function itemVerdict(w: Weight, acted: boolean, o: Outcome): number {
  return PROGRAM.verdict[w][acted ? 'acted' : 'idle'][o];
}

const VERDICT_LINE: Record<'acted' | 'idle', Record<Outcome, string>> = {
  acted: { up: 'You acted and it got better. Promise kept.', flat: 'You acted; nothing much moved yet.', down: 'You acted and it got worse anyway. That is on you.' },
  idle: { up: 'You did little, but it got better anyway. A small lift.', flat: 'You did nothing and nothing moved. People noticed.', down: 'You did nothing and it got worse. Your opponent will say so.' },
};

/** The term is up (a campaign begins, or you leave the office): every item is judged. */
export function judgeProgram(state: GameState) {
  const p = state.program;
  if (!p || p.judged || p.placeId !== placeOf(state).id) return;
  p.judged = true;
  const names = Object.fromEntries(programAreas(p.placeId).map((a) => [a.id, a.name]));
  const lines: string[] = [];
  let total = 0;
  for (const w of ['core', 'second'] as Weight[]) {
    for (const a of p[w]) {
      const s = itemStatus(state, a);
      const v = itemVerdict(w, s.acted > 0, s.outcome);
      total += v;
      lines.push(`${names[a]} (${w === 'core' ? 'core' : 'secondary'}): ${s.change >= 0 ? '+' : ''}${s.change.toFixed(1)} points, ${s.acted} measure${s.acted === 1 ? '' : 's'} of yours. ${VERDICT_LINE[s.acted > 0 ? 'acted' : 'idle'][s.outcome]} (${v >= 0 ? '+' : ''}${v.toFixed(1)})`);
    }
  }
  addRecord(state, { all: total });
  chronicle(state, 'promise', `Judged on your program: ${total >= 0 ? '+' : ''}${total.toFixed(1)}`, total >= 0 ? 'good' : 'bad');
  message(state, {
    title: total >= 1 ? 'Your program: delivered' : total >= -1 ? 'Your program: a mixed record' : 'Your program: not delivered',
    line: `Voters weigh what you ran on against what happened. Net ${total >= 0 ? '+' : ''}${total.toFixed(1)} approval.`,
    body: lines.join('\n'),
    kind: 'result',
  });
}
