// Works under way: the plans you got approved, being built month by month. Now and then
// something goes wrong and you choose between money, time and quality. How it ends goes on
// your record for that area.
import { leverDef, parsePlan, stepKey } from '../world/levers';
import { reach } from '../world/model';
import type { City, Lever } from '../world/types';
import { formatDay } from './calendar';
import { noteDelivered, noteFlop } from './card';
import { addRecord, dollars, finish, message, placeOf, push } from './core';
import { makeRng, type Rng } from './rng';
import type { GameState } from './types';

export { noteEnacted } from './card';

type Work = City['works'][number];
type Problem = 'cost' | 'delay' | 'neighbors';

const PROBLEMS: Record<Problem, { headline: string; line: string; pay: string; wait: string; cut: string }> = {
  cost: {
    headline: 'The bids came in high', line: 'Steel, labor and insurance all cost more than the estimate. The contractor wants the difference or a smaller job.',
    pay: 'Pay the difference', wait: 'Rebid the rest and wait', cut: 'Build a cheaper version',
  },
  delay: {
    headline: 'The work is behind schedule', line: 'A subcontractor walked off and the inspections are backed up. Without more crews it will open late.',
    pay: 'Pay for extra crews', wait: 'Accept the delay', cut: 'Skip the finishing touches',
  },
  neighbors: {
    headline: 'The neighbors are up in arms', line: 'Parking, noise, a tree that has to go. The meeting ran three hours and a lawyer has been hired.',
    pay: 'Buy them off with extras', wait: 'Redesign it with them', cut: 'Scale it back where they object',
  },
};

const left = (state: GameState, w: Work) => Math.max(0, w.done - state.day);
const remaining = (state: GameState, w: Work) => ((w.rate ?? 0) * left(state, w)) / 365;

/** What the three ways out would mean, for the dialog. */
export function worksText(state: GameState, workId: number, problem: Problem) {
  const w = state.city.works.find((x) => x.id === workId);
  const p = PROBLEMS[problem];
  if (!w) return { name: 'A project', ...p, options: [{ label: 'Carry on', line: 'It was settled without you.' }] };
  const l = leverDef(w.leverId);
  const extra = 0.22 * remaining(state, w) * 1000;
  const wait = Math.max(30, Math.round((0.35 * left(state, w)) / 30) * 30);
  return {
    name: l.name, ...p,
    options: [
      { label: p.pay, line: `About ${dollars(extra)} more from the reserve, today. It opens on time and as designed.` },
      { label: p.wait, line: `It opens about ${Math.round(wait / 30)} month${wait > 30 ? 's' : ''} late, around ${formatDay(w.done + wait, false)}. People notice a broken promise.` },
      { label: p.cut, line: 'On time and on budget, and about a tenth less good than what you promised.' },
    ],
  };
}

/** 0 pay, 1 wait, 2 cut. */
export function answerWorks(prev: GameState, index: number): GameState {
  if (prev.pending?.kind !== 'works') return prev;
  const state = structuredClone(prev);
  const { workId } = state.pending as { workId: number };
  const w = state.city.works.find((x) => x.id === workId);
  if (w) {
    const l = leverDef(w.leverId);
    if (index === 0) {
      state.city.reserve -= 0.22 * remaining(state, w);
      message(state, { title: `You paid to keep it on track: ${l.name}`, line: 'It will open on time and as designed.', kind: 'event' });
    } else if (index === 1) {
      const wait = Math.max(30, Math.round((0.35 * left(state, w)) / 30) * 30);
      // The same money, over a longer time.
      w.rate = ((w.rate ?? 0) * left(state, w)) / (left(state, w) + wait);
      w.done += wait;
      (w as Work & { late?: boolean }).late = true;
      message(state, { title: `Delayed: ${l.name}`, line: `Now due around ${formatDay(w.done, false)}.`, kind: 'event' });
    } else {
      w.e = (w.e ?? 1) * 0.89;
      message(state, { title: `Scaled back: ${l.name}`, line: 'It will open on time, a little less than was promised.', kind: 'event' });
    }
  }
  finish(state);
  return state;
}

/** Once a month, something may go wrong on a plan being built. Returns a reason to stop the clock. */
export function tickWorks(state: GameState, rng: Rng): string | undefined {
  if (state.seat !== 'mayor') return undefined;
  for (const w of state.city.works) {
    if (!w.rate || w.id === undefined || w.start === undefined) continue;
    const age = state.day - w.start;
    if (age <= 0 || age % 30 !== 15 || left(state, w) < 25) continue;
    if (rng.next() < 0.11) {
      const problem = (['cost', 'delay', 'neighbors'] as Problem[])[Math.floor(rng.next() * 3)]!;
      push(state, { kind: 'works', workId: w.id, problem });
      return `Trouble on a project: ${leverDef(w.leverId).name}`;
    }
  }
  return undefined;
}

/** A plan has been built: tell the player, mark the record, and warn if it has nothing to stand on. */
export function finishPlan(state: GameState, l: Lever, w: Work) {
  const place = placeOf(state);
  const spec = l.plan!;
  const late = !!(w as Work & { late?: boolean }).late;
  const quality = w.e ?? 1;
  const base = leverDef(spec.base);
  // Did it open where what it needs is missing?
  let weak = 1;
  if (base.needs) {
    const ups = spec.steps.filter((s) => s.to > s.from && s.d !== '*');
    const got = ups.map((s) => reach(state.city.settings[stepKey({ ...spec, base: base.needs!.base }, place, s.d)] ?? 0, base.needs!.level));
    weak = got.length ? got.reduce((a, b) => a + b, 0) / got.length : 1;
  }
  const mine = state.seat === 'mayor';
  if (weak < 0.6) {
    if (mine) {
      noteFlop(state, l.area);
      addRecord(state, { all: -1.2 });
    }
    message(state, {
      title: `A flop: ${base.name}`, kind: 'result',
      line: `${base.needs!.why}. It is working at about ${Math.round(weak * 100)}% of what it could. Build up ${leverDef(base.needs!.base).name.toLowerCase()} there and it recovers.`,
    });
    return;
  }
  if (mine) {
    noteDelivered(state, l.area, late, quality);
    addRecord(state, { all: late ? 0.3 : 1 });
  }
  message(state, {
    title: `Finished: ${l.name}`, kind: 'result',
    line: late ? 'It opened late. People use it anyway, and remember the wait.' : quality < 0.95 ? 'It opened on time, a cheaper version than was promised.' : 'On time and as designed. That is how a record is built.',
  });
}

/** Whether a plan could even be answered right now (for tests and bots). */
export const worksRng = (state: GameState) => makeRng(state.seed);
export { parsePlan };
