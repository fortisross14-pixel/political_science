// Works under way: the plans you got approved, being built month by month. Now and then
// something goes wrong and you choose between money, time and quality. How it ends goes on
// your record for that area.
import { leverDef, parsePlan, stepKey } from '../world/levers';
import { reach } from '../world/model';
import type { AreaId, City, Lever } from '../world/types';
import { formatDay } from './calendar';
import { noteDelivered, noteFlop } from './card';
import { addRecord, dollars, finish, message, placeOf, push } from './core';
import { boostOf, weightOf } from './program';
import { makeRng, type Rng } from './rng';
import type { GameState } from './types';

export { noteEnacted } from './card';

type Work = City['works'][number];
type Problem = 'cost' | 'delay' | 'neighbors';
type Text = { headline: string; line: string };

const PROBLEMS: Record<Problem, Text & { pay: string; wait: string; cut: string }> = {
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

/** The same trouble, told the way it happens in each kind of work. */
const FLAVOR: Partial<Record<AreaId, Partial<Record<Problem, Text>>>> = {
  transit: {
    cost: { headline: 'Drivers cost more than planned', line: 'There are not enough bus drivers and controllers to go round; the only way to staff the new service is to pay above the going rate.' },
    delay: { headline: 'The new fleet is late', line: 'The manufacturer has pushed back delivery of the vehicles. Without them the new routes cannot start on the planned date.' },
  },
  streets: {
    cost: { headline: 'Asphalt and concrete went up', line: 'Material prices jumped since the estimate. The paving contractor wants the difference.' },
    delay: { headline: 'The utilities got in the way', line: 'A water main and a gas line are not where the maps said. Every block takes longer.' },
  },
  housing: {
    cost: { headline: 'Construction costs climbed', line: 'Lumber, labor and the interest on the construction loan are all above the estimate.' },
    delay: { headline: 'Permits and inspections backed up', line: 'The site sat for weeks waiting on inspections. Move-in day slips unless you pay for overtime.' },
  },
  education: {
    cost: { headline: 'Teachers are hard to hire', line: 'The new program needs staff the district cannot find at the planned salary.' },
    delay: { headline: 'The classrooms are not ready', line: 'Fit-out is behind and the furniture order is stuck. Classes cannot start in the new space on time.' },
  },
  health: {
    cost: { headline: 'Clinical staff cost more', line: 'Nurses and counselors are in short supply; agencies want a premium to fill the posts.' },
    delay: { headline: 'The licensing is slow', line: 'The state has not signed off on the new service yet. It cannot open until it does.' },
  },
  safety: {
    cost: { headline: 'Equipment came in over budget', line: 'Vehicles, radios and software all cost more than the quote.' },
    delay: { headline: 'Training takes longer', line: 'The academy class is full; the new staff cannot start until the next one.' },
  },
  parks: {
    cost: { headline: 'The site needs more work', line: 'Drainage and soil cleanup turned out bigger than the survey said.' },
    delay: { headline: 'A wet season stopped the work', line: 'Weeks of rain left the site under water. Planting and paving wait.' },
  },
  environment: {
    cost: { headline: 'The equipment costs more', line: 'Pumps, panels and pipes are all above the estimate; suppliers have long order books.' },
    delay: { headline: 'The equipment is back-ordered', line: 'The supplier cannot deliver until next season.' },
  },
};

/** Good news happens too. */
const SURPRISES: { kind: 'early' | 'cheap'; headline: string; line: string }[] = [
  { kind: 'early', headline: 'What a nice surprise: ahead of schedule', line: 'A dry season and a crew that knows its job. It will open early.' },
  { kind: 'early', headline: 'What a nice surprise: delivered early', line: 'The supplier had stock on hand and delivered months before the date in the contract.' },
  { kind: 'cheap', headline: 'What a nice surprise: under budget', line: 'The last bids came in low, and the contingency was not needed. The savings go back to the reserve.' },
  { kind: 'cheap', headline: 'What a nice surprise: a grant came through', line: 'The state chipped in for part of the remaining work. The reserve gets the difference.' },
];

export const WORKS = {
  /** Each month, the chance that something goes wrong, and that something goes better than planned. */
  trouble: 0.11,
  surprise: 0.05,
  /** How much the credit for a finished work shrinks: per share late, per share over budget, per share of scope cut. Never below the floor. */
  late: 0.5, over: 0.6, scope: 2.5,
  caps: { late: 0.35, over: 0.3, scope: 0.4 },
  floor: 0.25,
  /** Early and under budget add a little, up to this much. */
  bonus: 0.15,
};

const left = (state: GameState, w: Work) => Math.max(0, w.done - state.day);
const remaining = (state: GameState, w: Work) => ((w.rate ?? 0) * left(state, w)) / 365;

/** What the three ways out would mean, for the dialog. */
export function worksText(state: GameState, workId: number, problem: Problem) {
  const w = state.city.works.find((x) => x.id === workId);
  const p = { ...PROBLEMS[problem] };
  if (!w) return { name: 'A project', ...p, options: [{ label: 'Carry on', line: 'It was settled without you.' }] };
  const l = leverDef(w.leverId);
  const told = FLAVOR[l.area]?.[problem];
  if (told) Object.assign(p, told);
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
      const extra = 0.22 * remaining(state, w);
      state.city.reserve -= extra;
      w.extra = (w.extra ?? 0) + extra;
      message(state, { title: `You paid to keep it on track: ${l.name}`, line: 'It will open on time and as designed.', kind: 'event' });
    } else if (index === 1) {
      const wait = Math.max(30, Math.round((0.35 * left(state, w)) / 30) * 30);
      // The same money, over a longer time.
      w.rate = ((w.rate ?? 0) * left(state, w)) / (left(state, w) + wait);
      w.done += wait;
      w.late = true;
      message(state, { title: `Delayed: ${l.name}`, line: `Now due around ${formatDay(w.done, false)}.`, kind: 'event' });
    } else {
      w.e = (w.e ?? 1) * 0.89;
      message(state, { title: `Scaled back: ${l.name}`, line: 'It will open on time, a little less than was promised.', kind: 'event' });
    }
  }
  finish(state);
  return state;
}

/** Once a month, something may go wrong on a plan being built, or go better than planned. Returns a reason to stop the clock. */
export function tickWorks(state: GameState, rng: Rng): string | undefined {
  if (state.seat !== 'mayor' || state.candidate) return undefined;
  for (const w of state.city.works) {
    if (!w.rate || w.id === undefined || w.start === undefined) continue;
    const age = state.day - w.start;
    if (age <= 0 || age % 30 !== 15 || left(state, w) < 25) continue;
    w.due0 ??= w.done;
    w.cost0 ??= (w.rate * (w.done - w.start)) / 365;
    const roll = rng.next();
    if (roll < WORKS.trouble) {
      const problem = (['cost', 'delay', 'neighbors'] as Problem[])[Math.floor(rng.next() * 3)]!;
      push(state, { kind: 'works', workId: w.id, problem });
      return `Trouble on a project: ${leverDef(w.leverId).name}`;
    }
    if (roll < WORKS.trouble + WORKS.surprise) {
      const good = SURPRISES[Math.floor(rng.next() * SURPRISES.length)]!;
      const l = leverDef(w.leverId);
      if (good.kind === 'early') {
        const early = Math.min(Math.round(0.25 * left(state, w)), 60);
        if (early < 10) continue;
        // The same money, sooner.
        w.rate = (w.rate * left(state, w)) / (left(state, w) - early);
        w.done -= early;
        message(state, { title: `${good.headline}: ${l.name}`, line: `${good.line} Now due around ${formatDay(w.done, false)}.`, kind: 'event' });
      } else {
        const saved = 0.15 * remaining(state, w);
        state.city.reserve += saved;
        w.extra = (w.extra ?? 0) - saved;
        message(state, { title: `${good.headline}: ${l.name}`, line: `${good.line} About ${dollars(saved * 1000)} saved.`, kind: 'event' });
      }
    }
  }
  return undefined;
}

/** How the build went, as shares: how late, how far over budget, how much of the promised scope was cut. */
export function workRecord(w: Work) {
  const span = Math.max(30, (w.due0 ?? w.done) - (w.start ?? w.done));
  const late = Math.max(0, w.done - (w.due0 ?? w.done)) / span;
  const early = Math.max(0, (w.due0 ?? w.done) - w.done) / span;
  const over = (w.cost0 ? (w.extra ?? 0) / w.cost0 : 0) + (w.over ?? 0);
  const scope = 1 - (w.e ?? 1);
  return { late, early, over, scope };
}

/** What finishing it is worth, as a share of full credit: never below the floor, a little above 1 for early and cheap. */
export function deliveryFactor(w: Work): { k: number; why: string[] } {
  const r = workRecord(w);
  const lateCut = Math.min(WORKS.caps.late, WORKS.late * r.late);
  const overCut = Math.min(WORKS.caps.over, WORKS.over * Math.max(0, r.over));
  const scopeCut = Math.min(WORKS.caps.scope, WORKS.scope * r.scope);
  const bonus = Math.min(WORKS.bonus, 0.5 * r.early + 0.5 * Math.max(0, -r.over));
  const k = Math.max(WORKS.floor, (1 - lateCut) * (1 - overCut) * (1 - scopeCut)) * (1 + bonus);
  const why: string[] = [];
  if (lateCut >= 0.01) why.push(`late, −${Math.round(lateCut * 100)}%`);
  if (overCut >= 0.01) why.push(`over budget, −${Math.round(overCut * 100)}%`);
  if (scopeCut >= 0.01) why.push(`smaller than promised, −${Math.round(scopeCut * 100)}%`);
  if (bonus >= 0.01) why.push(`${r.early > 0 ? 'early' : 'under budget'}, +${Math.round(bonus * 100)}%`);
  return { k, why };
}

/** Credit for a finished work: what it was worth, cut for delays, overruns and a smaller scope, raised if it was a promise. Never negative. */
function deliveryCredit(state: GameState, area: AreaId, w: Work, full: number) {
  const { k, why } = deliveryFactor(w);
  const boost = boostOf(state, area, w.leverId);
  const most = full * boost;
  const got = most * k;
  addRecord(state, { all: got });
  const promise = weightOf(state, area);
  const said = promise ? ` It was ${promise === 'core' ? 'a core promise of your campaign: it counts double' : 'in your program: it counts half again'}.` : '';
  return `Credit with voters: +${got.toFixed(1)} of a possible +${most.toFixed(1)}${why.length ? ` (${why.join('; ')})` : ''}.${said}`;
}

/** Something that was being set up is running: say how the build went. */
export function finishSetup(state: GameState, l: Lever, w: Work) {
  const mine = state.seat === 'mayor' && !state.candidate;
  const credit = mine ? deliveryCredit(state, l.area, w, weightOf(state, l.area) ? 0.5 : 0.2) : '';
  return credit;
}

/** A plan has been built: tell the player, mark the record, and warn if it has nothing to stand on. */
export function finishPlan(state: GameState, l: Lever, w: Work) {
  const place = placeOf(state);
  const spec = l.plan!;
  const late = !!w.late || w.done > (w.due0 ?? w.done);
  const quality = w.e ?? 1;
  const base = leverDef(spec.base);
  // Did it open where what it needs is missing?
  let weak = 1;
  if (base.needs) {
    const ups = spec.steps.filter((s) => s.to > s.from && s.d !== '*');
    const got = ups.map((s) => reach(state.city.settings[stepKey({ ...spec, base: base.needs!.base }, place, s.d)] ?? 0, base.needs!.level));
    weak = got.length ? got.reduce((a, b) => a + b, 0) / got.length : 1;
  }
  const mine = state.seat === 'mayor' && !state.candidate;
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
  let credit = '';
  if (mine) {
    noteDelivered(state, l.area, late, quality);
    credit = deliveryCredit(state, l.area, w, 1);
  }
  message(state, {
    title: `Finished: ${l.name}`, kind: 'result',
    line: late ? 'It opened late. People use it anyway, and remember the wait.' : quality < 0.95 ? 'It opened on time, a cheaper version than was promised.' : 'On time and as designed. That is how a record is built.',
    body: credit || undefined,
  });
}

/** Whether a plan could even be answered right now (for tests and bots). */
export const worksRng = (state: GameState) => makeRng(state.seed);
export { parsePlan };

/** Where a work under way stands against its plan, for the screens. */
export function workStatus(state: GameState, w: Work) {
  const l = leverDef(w.leverId);
  const start = w.start ?? w.done;
  const due0 = w.due0 ?? w.done;
  const span = Math.max(1, w.done - start);
  const cost0 = w.cost0 ?? (w.rate ? (w.rate * span) / 365 : 0);
  const r = workRecord(w);
  return {
    name: (l.change ? leverDef(l.change.base) : l).name,
    area: l.area,
    progress: Math.max(0, Math.min(1, (state.day - start) / span)),
    done: w.done,
    due0,
    /** Days behind (positive) or ahead (negative) of the plan. */
    slip: w.done - due0,
    cost0,
    over: r.over,
    scope: r.scope,
    factor: deliveryFactor(w).k,
    promise: weightOf(state, l.area),
  };
}
