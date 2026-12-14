// What a measure will cost, as a range rather than a number: a first estimate is never exact.
// While a bill is studied, estimates get revised (a new quote, a union's demand, a cheaper bid);
// once it is law, the bill can still come in over (or now and then under) what was planned.
import { leverDef } from '../world/levers';
import { outlook, touch } from '../world/model';
import type { Lever } from '../world/types';
import { message, placeOf } from './core';
import type { Rng } from './rng';
import type { GameState, Proposal } from './types';

/** How unsure a first estimate is, either side: more for anything built, more for complicated designs. */
export function costSpread(l: Lever): number {
  const base = l.change ? leverDef(l.change.base) : l.plan ? leverDef(l.plan.base) : l;
  let s = 0.12;
  if (base.capital || base.months || base.kind === 'project' || base.kind === 'facility') s += 0.12;
  if (base.design) s += 0.03 * Math.max(0, base.design.dims.length - 1);
  if (base.kind === 'initiative') s += 0.05;
  return Math.min(0.45, s);
}

export interface CostRange {
  /** A year, in the budget's units (thousands of dollars). Negative is a cost, positive raises money. */
  year: number;
  yearLow: number;
  yearHigh: number;
  /** One time, to build or set up (thousands, positive is money spent). */
  setup: number;
  setupLow: number;
  setupHigh: number;
  /** How unsure, either side (0.2 = about 20%). */
  spread: number;
}

/**
 * The cost of one change as a range. Overruns are likelier than savings, so the range leans
 * toward costing more: down by two thirds of the spread, up by all of it.
 */
export function costRange(state: GameState, leverId: string, to: number, x = 1): CostRange {
  const place = placeOf(state);
  const l = leverDef(leverId);
  const o = outlook(place, state.city, leverId, to);
  const spread = costSpread(l);
  const year = o.dBalance < 0 ? o.dBalance * x : o.dBalance;
  // Money it raises is less uncertain than money it spends.
  const ys = year < 0 ? spread : spread / 2;
  const setup = o.capital * x;
  return {
    year, spread,
    yearLow: year < 0 ? year * (1 - (2 / 3) * ys) : year * (1 - ys),
    yearHigh: year < 0 ? year * (1 + ys) : year * (1 + (2 / 3) * ys),
    setup, setupLow: setup * (1 - (2 / 3) * spread), setupHigh: setup * (1 + spread),
  };
}

/** Several changes at once: the ranges added up. */
export function sumRanges(rs: CostRange[]): CostRange {
  const z: CostRange = { year: 0, yearLow: 0, yearHigh: 0, setup: 0, setupLow: 0, setupHigh: 0, spread: 0 };
  for (const r of rs) {
    z.year += r.year; z.yearLow += r.yearLow; z.yearHigh += r.yearHigh;
    z.setup += r.setup; z.setupLow += r.setupLow; z.setupHigh += r.setupHigh;
    z.spread = Math.max(z.spread, r.spread);
  }
  return z;
}

/** What a bill before the council is now expected to cost, with its revisions so far. */
export function proposalRange(state: GameState, p: Proposal): CostRange {
  const pieces = p.clauses ?? [{ leverId: p.leverId, from: p.from, to: p.to }];
  return sumRanges(pieces.map((k) => costRange(state, k.leverId, k.to, p.costX ?? 1)));
}

const spends = (state: GameState, p: Proposal) => {
  const r = proposalRange(state, p);
  return r.year < -0.5 || r.setup > 0.5;
};

const REVISIONS: { up: boolean; title: string; line: (n: string) => string }[] = [
  { up: true, title: 'The budget office revises the estimate', line: (n) => `The analysts have gone through ${n} again and found costs nobody counted.` },
  { up: true, title: 'The first quotes are in, and they are high', line: (n) => `Contractors bidding on ${n} want more than the estimate allowed for.` },
  { up: true, title: 'The union wants more staff', line: (n) => `The workers who would run ${n} say it cannot be done safely with the staff planned.` },
  { up: false, title: 'A cheaper bid', line: (n) => `A firm has offered to deliver part of ${n} for less than the estimate.` },
  { up: false, title: 'A grant to help pay for it', line: (n) => `A foundation has offered to cover part of the cost of ${n}.` },
];

/**
 * Each day: a bill being studied may have its estimate revised (at most twice), and overruns
 * on measures already in force come to light.
 */
export function budgetTick(state: GameState, rng: Rng) {
  for (const p of state.proposals) {
    if (p.status !== 'pending' || !p.clauses || (p.revisions ?? 0) >= 2 || state.day >= p.voteDay - 6) continue;
    if (rng.next() > 0.06 || !spends(state, p)) continue;
    const ev = REVISIONS[Math.floor(rng.next() * REVISIONS.length)]!;
    const size = 0.05 + rng.next() * 0.15;
    const was = p.costX ?? 1;
    p.costX = Math.max(0.6, Math.min(1.8, was * (ev.up ? 1 + size : 1 - size * 0.7)));
    p.revisions = (p.revisions ?? 0) + 1;
    const name = p.title ?? leverDef(p.leverId).name;
    message(state, {
      title: `${ev.title}: ${name}`,
      line: `${ev.line(name)} The estimate is now ${Math.round(Math.abs(p.costX - 1) * 100)}% ${p.costX >= 1 ? 'above' : 'below'} the first one. Members will weigh that.`,
      kind: 'info',
    });
  }
  const due = (state.overruns ?? []).filter((o) => o.day <= state.day);
  if (!due.length) return;
  state.overruns = state.overruns!.filter((o) => o.day > state.day);
  for (const o of due) {
    const t = ((state.city.terms ??= {})[o.key] ??= { e: 1, c: 1 });
    t.c = Math.max(0.5, Math.min(2.5, t.c * (1 + o.x)));
    // Running costs are read from the settings' drivers; a new terms value needs them worked out again.
    touch(state.city);
    // Found while it is still being built: it counts against how the build went.
    for (const w of state.city.works) if (w.leverId === o.key || leverDef(w.leverId).change?.base === o.key) w.over = (w.over ?? 0) + o.x;
    message(state, {
      title: o.x > 0 ? `Over budget: ${o.name}` : `Under budget: ${o.name}`,
      line: o.x > 0
        ? `A year's accounts are in: ${o.name} costs about ${Math.round(o.x * 100)}% more to run than planned. It stays, and so does the bill.`
        : `A pleasant surprise: ${o.name} costs about ${Math.round(-o.x * 100)}% less to run than planned.`,
      kind: 'result',
    });
  }
}

/** The pieces of a bill that cost money to run or set up, read before it is put in force. */
export function costlyPieces(state: GameState, p: Proposal): string[] {
  return (p.clauses ?? []).filter((k) => {
    const r = costRange(state, k.leverId, k.to);
    return r.year < -0.5 || r.setup > 0.5;
  }).map((k) => k.leverId);
}

/**
 * A bill has just become law: its last estimate is what it costs to run, and some pieces will
 * turn out to cost more (sometimes less) once they have run for a while. `costly` is what
 * `costlyPieces` said before the bill was put in force.
 */
export function settleCosts(state: GameState, p: Proposal, rng: Rng, costly: string[]) {
  const x = p.costX ?? 1;
  for (const k of p.clauses ?? []) {
    if (!costly.includes(k.leverId)) continue;
    const l = leverDef(k.leverId);
    const keys = l.plan ? [] : l.change ? [l.change.base] : [k.leverId];
    for (const key of keys) {
      if (x !== 1) {
        const t = ((state.city.terms ??= {})[key] ??= { e: 1, c: 1 });
        t.c *= x;
      }
      // Two chances in five that the first year's accounts show a surprise: mostly over.
      if (rng.next() < 0.4) {
        const over = rng.next() < 0.8;
        const size = (0.4 + rng.next()) * costSpread(l) * (over ? 1 : -0.5);
        (state.overruns ??= []).push({ key, name: (l.change ? leverDef(l.change.base) : l).name, day: state.day + 90 + Math.floor(rng.next() * 180), x: size });
      }
    }
    // Anything still being set up costs what the latest estimate says.
    if (x !== 1) for (const w of state.city.works) if (w.leverId === k.leverId && w.start === state.day && w.rate) w.rate *= x;
  }
  touch(state.city);
}
