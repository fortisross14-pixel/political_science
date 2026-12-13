// War and peace: the one system only a president has. A crisis abroad puts a choice in front
// of you; if you commit forces, the war then runs month by month on the strength of the
// military, the size of the commitment and the patience of the public, until it is won,
// settled, abandoned or lost. Countries and factions are fictional.
import { clamp } from '../world/model';
import { formatDay } from './calendar';
import { addRecord, finish, gain, message, push, syncApproval } from './core';
import { makeRng, pick, type Rng } from './rng';
import { edge } from './skills';
import type { GameState } from './types';

/** 1 arms and advisers, 2 air and naval campaign, 3 ground troops. */
export type WarLevel = 1 | 2 | 3;
export type Outcome = 'won' | 'settled' | 'withdrew' | 'lost';

export interface War {
  id: number;
  crisis: string;
  name: string;
  foe: string;
  started: number;
  level: WarLevel;
  /** How it is going: 0 is defeat, 100 is victory. */
  progress: number;
  /** How strong the other side is. */
  enemy: number;
  casualties: number;
  /** Spent so far, $ thousands (the unit the budget uses). */
  cost: number;
  /** Public support, 0..100. */
  support: number;
  authorized: boolean;
  /** No new order before this day. */
  hold: number;
}

export interface PastWar {
  name: string;
  started: number;
  ended: number;
  outcome: Outcome;
  casualties: number;
  cost: number;
}

export interface World {
  wars: War[];
  past: PastWar[];
  nextCrisis: number;
  /** Crises you kept the country out of. */
  avoided: number;
}

interface Crisis {
  id: string;
  name: string;
  foe: string;
  headline: string;
  line: string;
  enemy: number;
  support: number;
  /** What staying out costs. */
  out: { standing: number; economy?: number; line: string };
}

const CRISES: Crisis[] = [
  { id: 'kaldova', name: 'the war in Kaldova', foe: 'the Voskan Federation', headline: 'Voskan tanks cross into Kaldova', enemy: 72, support: 58,
    line: 'A treaty ally has been invaded. Its president is on the phone asking what America will do, and every other ally is listening to the answer.',
    out: { standing: -8, line: 'Kaldova fights alone. Every ally draws its own conclusion.' } },
  { id: 'meridian', name: 'the Meridian Strait blockade', foe: 'the Tessaran navy', headline: 'Tessara closes the Meridian Strait', enemy: 62, support: 52,
    line: 'A fifth of the world’s shipping passes through it. Freight rates doubled overnight, and tankers are turning around.',
    out: { standing: -5, economy: -3, line: 'The strait stays shut. Prices at home start to climb.' } },
  { id: 'qasran', name: 'the campaign in Qasran', foe: 'the Black Banner', headline: 'An American embassy is bombed', enemy: 48, support: 74,
    line: 'Sixty-one dead, nineteen of them American. The group that did it runs camps in the mountains of Qasran, and says there will be more.',
    out: { standing: -4, line: 'There is no reply. The camps stay open.' } },
  { id: 'zambera', name: 'the intervention in Zambera', foe: 'the Zamberan junta', headline: 'Massacres in Zambera', enemy: 44, support: 46,
    line: 'The army has turned on a whole province. Satellite pictures show villages burning. Nobody else has the planes to stop it.',
    out: { standing: -3, line: 'The killing runs its course. Historians will ask where America was.' } },
  { id: 'pelagos', name: 'the Pelagos standoff', foe: 'the People’s Republic of Han Shu', headline: 'Han Shu surrounds the island of Pelagos', enemy: 84, support: 50,
    line: 'A democracy of twenty million, the source of most of the world’s best chips, is ringed by warships. Han Shu calls it an exercise.',
    out: { standing: -10, economy: -4, line: 'Pelagos accepts Han Shu’s terms. The chip supply is now theirs to ration.' } },
];
const crisisDef = (id: string) => CRISES.find((c) => c.id === id)!;

export const LEVEL_NAMES = ['', 'Arms and advisers', 'Air and naval campaign', 'Ground troops'];
/** What a year at each level costs, $ per resident; Americans killed a month; and how stretched it leaves the forces. */
const COST = [0, 35, 130, 430];
const DEAD = [0, 1, 18, 190];
const STRAIN = [0, 0.3, 1, 2.2];
const PUSH = [0, 0.2, 2.2, 5];
const WEIGHT = [0, 0.3, 0.7, 1];

export const newWorld = (day: number, rng: Rng): World => ({ wars: [], past: [], nextCrisis: day + 240 + Math.floor(rng.next() * 400), avoided: 0 });
export const isCommander = (state: GameState) => state.seat === 'mayor' && state.placeId === 'usa';
const military = (state: GameState) => state.city.macro?.military ?? 70;

/** How likely Congress is to vote for a war right now. */
export function authorizeChance(state: GameState, support: number): number {
  return clamp(0.4 + (support - 50) / 70 + (state.stats.approval - 50) / 120 - state.politics.anger / 140, 0.05, 0.95);
}

export interface CrisisOption { label: string; line: string }
export function crisisText(state: GameState, crisisId: string): { def: Crisis; options: CrisisOption[] } {
  const def = crisisDef(crisisId);
  const chance = Math.round(authorizeChance(state, def.support) * 100);
  return {
    def,
    options: [
      { label: 'Stay out of it', line: def.out.line },
      { label: 'Send arms and advisers', line: 'Weapons, money and trainers. Few Americans at risk; it will not win the war by itself.' },
      { label: 'Order air and naval strikes', line: 'Real force, from a distance. Costly, and pilots will be lost.' },
      { label: 'Ask Congress to authorize ground troops', line: `A vote in a few days: about ${chance}% likely to pass. With it, the war is the country’s, not just yours.` },
      { label: 'Send ground troops on your own authority', line: 'Fastest and strongest. Congress will be furious, and the war will be yours alone.' },
    ],
  };
}

function start(state: GameState, def: Crisis, level: WarLevel, authorized: boolean, rng: Rng) {
  const w: War = {
    id: state.nextUid++, crisis: def.id, name: def.name, foe: def.foe, started: state.day, level,
    progress: 34 + rng.next() * 12, enemy: def.enemy, casualties: 0, cost: 0, support: def.support + (authorized ? 6 : 0), authorized, hold: state.day + 30,
  };
  state.world!.wars.push(w);
  state.city.ind.standing = clamp(state.city.ind.standing + 2 + level, 0, 100);
  message(state, { title: `It begins: ${def.name}`, line: `${LEVEL_NAMES[level]} against ${def.foe}. ${Math.round(w.support)}% of the public is behind it today.`, kind: 'event' });
}

/** Answer a crisis: 0 stay out, 1 arms, 2 strikes, 3 ask Congress for troops, 4 send troops yourself. */
export function answerCrisis(prev: GameState, index: number): GameState {
  if (prev.pending?.kind !== 'crisis') return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const def = crisisDef((state.pending as { crisisId: string }).crisisId);
  const world = state.world!;
  if (index === 0) {
    world.avoided++;
    state.city.ind.standing = clamp(state.city.ind.standing + def.out.standing, 0, 100);
    if (def.out.economy) state.city.ind.economy = clamp(state.city.ind.economy + def.out.economy, 0, 100);
    addRecord(state, { workers: 0.6, young: 0.8, seniors: -0.8, business: def.out.economy ? -1.5 : -0.3 });
    message(state, { title: `You stayed out: ${def.name}`, line: def.out.line, kind: 'event' });
  } else if (index === 3) {
    if (rng.next() < authorizeChance(state, def.support)) {
      message(state, { title: 'Congress votes for war', line: `Both chambers authorize the use of force against ${def.foe}.`, kind: 'vote' });
      start(state, def, 3, true, rng);
    } else {
      gain(state, { pc: -10 });
      message(state, { title: 'Congress says no', line: 'The authorization fails. You send arms and advisers instead, and you look weaker for having asked.', kind: 'vote' });
      start(state, def, 1, false, rng);
    }
  } else {
    const level = (index === 4 ? 3 : index) as WarLevel;
    if (index === 4) {
      state.politics.anger = clamp(state.politics.anger + 18, 0, 100);
      for (const m of state.members) m.rel = clamp(m.rel - 8, -100, 100);
    }
    start(state, def, level, false, rng);
  }
  state.seed = rng.seed();
  syncApproval(state);
  finish(state);
  return state;
}

function end(state: GameState, w: War, outcome: Outcome) {
  const world = state.world!;
  world.wars = world.wars.filter((x) => x.id !== w.id);
  world.past.push({ name: w.name, started: w.started, ended: state.day, outcome, casualties: Math.round(w.casualties), cost: w.cost });
  const city = state.city;
  const dead = Math.round(w.casualties).toLocaleString();
  const weight = WEIGHT[w.level]! + 0.3;
  if (outcome === 'won') {
    city.ind.standing = clamp(city.ind.standing + 9, 0, 100);
    addRecord(state, { all: 4 * weight });
    message(state, { title: `Victory: ${w.name}`, line: `${w.foe} has given way. ${dead} Americans did not come home.`, kind: 'result' });
  } else if (outcome === 'settled') {
    city.ind.standing = clamp(city.ind.standing + 3, 0, 100);
    addRecord(state, { all: 2 * weight });
    message(state, { title: `A settlement: ${w.name}`, line: `Neither side got everything. The shooting has stopped. ${dead} Americans died.`, kind: 'result' });
  } else if (outcome === 'withdrew') {
    city.ind.standing = clamp(city.ind.standing - (w.progress < 60 ? 4 + 2 * w.level : 1), 0, 100);
    addRecord(state, { all: w.support < 40 ? 1.5 : -2.5 * weight });
    message(state, { title: `You pulled out: ${w.name}`, line: w.support < 40 ? `The country had had enough. ${dead} Americans died there.` : `Most people thought it was worth finishing. ${dead} Americans died there.`, kind: 'result' });
  } else {
    city.ind.standing = clamp(city.ind.standing - 11, 0, 100);
    addRecord(state, { all: -6 * weight });
    message(state, { title: `Defeat: ${w.name}`, line: `${w.foe} has won. ${dead} Americans died for nothing anyone can name.`, kind: 'result' });
  }
  syncApproval(state);
}

export type WarOrder = 'escalate' | 'drawdown' | 'withdraw' | 'negotiate' | 'authorize';
const ORDER_PC: Record<WarOrder, number> = { escalate: 5, drawdown: 3, withdraw: 5, negotiate: 8, authorize: 6 };
export const orderCost = (o: WarOrder) => ORDER_PC[o];

/** How likely talks are to end it now. */
export function settleChance(state: GameState, w: War): number {
  return clamp(0.12 + (w.progress - 40) / 90 + (state.city.ind.standing - 50) / 220 + 0.25 * edge(state, 'negotiation', 'intelligence'), 0.03, 0.9);
}

export function orderError(state: GameState, warId: number, order: WarOrder): string | undefined {
  const w = state.world?.wars.find((x) => x.id === warId);
  if (!w || !isCommander(state)) return 'Not yours to order';
  if (state.pending || state.gameOver) return 'Not now';
  if (state.stats.pc < ORDER_PC[order]) return 'Not enough political capital';
  if (state.day < w.hold) return `Your last order stands until ${formatDay(w.hold, false)}`;
  if (order === 'escalate' && w.level >= 3) return 'Everything is already committed';
  if (order === 'authorize' && w.authorized) return 'Congress has already voted for it';
  if (order === 'negotiate' && state.day - w.started < 150) return 'Too early: neither side has been hurt enough to talk';
  return undefined;
}

export function warOrder(prev: GameState, warId: number, order: WarOrder): GameState {
  if (orderError(prev, warId, order)) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const w = state.world!.wars.find((x) => x.id === warId)!;
  gain(state, { pc: -ORDER_PC[order] });
  w.hold = state.day + 45;
  if (order === 'escalate') {
    w.level = (w.level + 1) as WarLevel;
    if (w.level === 3 && !w.authorized) {
      state.politics.anger = clamp(state.politics.anger + 14, 0, 100);
      message(state, { title: `Ground troops: ${w.name}`, line: 'You sent them without a vote. Congress is furious.', kind: 'event' });
    } else message(state, { title: `Escalation: ${w.name}`, line: `Now: ${LEVEL_NAMES[w.level]!.toLowerCase()}.`, kind: 'event' });
  } else if (order === 'drawdown') {
    if (w.level === 1) end(state, w, 'withdrew');
    else {
      w.level = (w.level - 1) as WarLevel;
      w.support = clamp(w.support + 4, 0, 100);
      message(state, { title: `Drawing down: ${w.name}`, line: `Now: ${LEVEL_NAMES[w.level]!.toLowerCase()}.`, kind: 'event' });
    }
  } else if (order === 'withdraw') end(state, w, 'withdrew');
  else if (order === 'authorize') {
    if (rng.next() < authorizeChance(state, w.support)) {
      w.authorized = true;
      w.support = clamp(w.support + 6, 0, 100);
      state.politics.anger = clamp(state.politics.anger - 8, 0, 100);
      message(state, { title: 'Congress authorizes the war', line: `${w.name}: it is the country’s war now, not only yours.`, kind: 'vote' });
    } else {
      w.support = clamp(w.support - 5, 0, 100);
      message(state, { title: 'Congress refuses to authorize', line: `${w.name}: the vote fails, and the war looks more like yours alone.`, kind: 'vote' });
    }
  } else if (rng.next() < settleChance(state, w)) end(state, w, 'settled');
  else message(state, { title: `Talks fail: ${w.name}`, line: `${w.foe} thinks it can still get more by fighting.`, kind: 'event' });
  state.seed = rng.seed();
  return state;
}

/** One day abroad. Returns a reason to stop the clock, if any. */
export function tickWorld(state: GameState, rng: Rng): string | undefined {
  if (!isCommander(state)) return undefined;
  const world = (state.world ??= newWorld(state.day, rng));
  let stop: string | undefined;
  // A new crisis, sooner when the country looks weak or distracted.
  if (state.day >= world.nextCrisis && world.wars.length < 2) {
    const open = CRISES.filter((c) => !world.wars.some((w) => w.crisis === c.id) && !world.past.some((p) => p.name === c.name));
    const weak = clamp((60 - state.city.ind.standing) / 40 + (62 - military(state)) / 50, -0.4, 0.8);
    world.nextCrisis = state.day + Math.round((420 + rng.next() * 520) * (1 - 0.5 * weak));
    if (open.length) {
      push(state, { kind: 'crisis', crisisId: pick(rng, open).id });
      stop = 'A crisis abroad';
    }
  }
  let strain = 0;
  for (const w of [...world.wars]) {
    strain += STRAIN[w.level]!;
    // The bill comes every day; the news comes once a month.
    const daily = (COST[w.level]! * state.city.pop) / 1000 / 365;
    state.city.reserve -= daily;
    w.cost += daily;
    if ((state.day - w.started) % 30 !== 0 || state.day === w.started) continue;
    const before = w.progress;
    const offensive = rng.next() < 0.07;
    w.progress = clamp(w.progress + (military(state) - w.enemy) / 9 + PUSH[w.level]! - 1.2 + (rng.next() - 0.5) * 5 - (offensive ? 9 : 0), 0, 100);
    const dead = DEAD[w.level]! * (w.enemy / 60) * (0.5 + rng.next()) * (offensive ? 2.5 : 1);
    w.casualties += dead;
    w.support = clamp(w.support - 0.9 - dead / 55 + 0.35 * (w.progress - before) - (w.authorized ? 0 : 0.5), 3, 95);
    addRecord(state, { all: ((w.support - 50) / 50) * 0.5 * WEIGHT[w.level]! });
    if (offensive) {
      message(state, { title: `A bad month: ${w.name}`, line: `${w.foe} went on the offensive. ${Math.round(dead).toLocaleString()} Americans were killed.`, kind: 'event' });
      stop = 'Bad news from the front';
    }
    if (w.progress >= 100) {
      end(state, w, 'won');
      stop = 'A war is over';
    } else if (w.progress <= 0) {
      end(state, w, 'lost');
      stop = 'A war is lost';
    } else if (w.support < 28 && before >= 0 && (state.day - w.started) % 90 === 0) {
      message(state, { title: `Marches against ${w.name}`, line: `Only ${Math.round(w.support)}% still support it. Members of your own party are asking for a date to leave.`, kind: 'info' });
      state.politics.anger = clamp(state.politics.anger + 4, 0, 100);
    }
  }
  state.city.strain = strain;
  return stop;
}

/** How the wars of a presidency will be remembered, in points for the historians. */
export function warLegacy(world: World | undefined): number {
  if (!world) return 0;
  let x = 0;
  for (const p of world.past) x += { won: 5, settled: 2, withdrew: -2, lost: -7 }[p.outcome] - Math.min(4, p.casualties / 2500);
  for (const w of world.wars) x += (w.progress - 50) / 25 - Math.min(4, w.casualties / 2500);
  return clamp(x, -12, 10);
}
