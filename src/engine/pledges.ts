// D04: promises for the term. Up to three, each with the number it starts from, the number it
// has to reach by Election Day, and a public that remembers. Kept promises are worth more than
// the same results unpromised; broken ones cost more than saying nothing.
import { areaScore } from '../world/areas';
import { areasOf, leverDef } from '../world/levers';
import { macroDef } from '../world/macro';
import { driversOf, finances, viewOf } from '../world/model';
import { tierOf } from '../world/places';
import type { AreaId } from '../world/types';
import { formatDay } from './calendar';
import { chronicle } from './chronicle';
import { addRecord, message, placeOf, recognizeAll } from './core';
import { prioritiesOf } from './insight';
import type { GameState } from './types';

export type PledgeKind = 'area' | 'budget' | 'notax' | 'macro';

export interface Pledge {
  id: string;
  kind: PledgeKind;
  /** The area or headline number it is about. */
  key?: string;
  title: string;
  base: number;
  target: number;
  /** Up is better (or down, for unemployment and the like). */
  up: boolean;
  made: number;
  due: number;
  status?: 'kept' | 'broken';
}

export const PLEDGE = {
  max: 3,
  /** Promises can be made in the first part of a term only. */
  window: 365,
  /** Approval with everyone: on making one, on keeping one, on breaking one. */
  make: 0.6,
  kept: 2,
  broken: -3,
  /** How far an area's score has to rise to count as kept. */
  areaGain: 4,
};

const areaNow = (state: GameState, area: AreaId) => areaScore(area, viewOf(state.city, driversOf(state.city)));
const balanceNow = (state: GameState) => finances(placeOf(state), state.city, driversOf(state.city)).balance;

/** Where a promise stands now, as a number on its own scale. */
export function pledgeNow(state: GameState, p: Pledge): number {
  if (p.kind === 'area') return areaNow(state, p.key as AreaId);
  if (p.kind === 'budget') return balanceNow(state);
  if (p.kind === 'macro') return state.city.macro?.[p.key!] ?? p.base;
  return p.status === 'broken' ? 1 : 0;
}

/** Kept, on present numbers? */
export function pledgeOnTrack(state: GameState, p: Pledge): boolean {
  if (p.status) return p.status === 'kept';
  if (p.kind === 'notax') return true;
  const now = pledgeNow(state, p);
  return p.up ? now >= p.target : now <= p.target;
}

/** How far along a promise is, 0..1, for a bar. */
export function pledgeProgress(state: GameState, p: Pledge): number {
  if (p.kind === 'notax') return p.status === 'broken' ? 0 : Math.min(1, (state.day - p.made) / Math.max(1, p.due - p.made));
  const now = pledgeNow(state, p);
  const span = p.target - p.base;
  if (!span) return pledgeOnTrack(state, p) ? 1 : 0;
  return Math.max(0, Math.min(1, (now - p.base) / span));
}

/** The promises on offer: the areas people care about most, the budget, taxes, and a state's or the nation's headline numbers. */
export function pledgeOptions(state: GameState): Pledge[] {
  const place = placeOf(state);
  if (state.seat !== 'mayor' || state.candidate) return [];
  const due = state.term.electionDay;
  const mk = (p: Omit<Pledge, 'made' | 'due'>): Pledge => ({ ...p, made: state.day, due });
  const out: Pledge[] = [];
  const names = Object.fromEntries(areasOf(place).map((a) => [a.id, a.name]));
  for (const pr of prioritiesOf(state).slice(0, 4)) {
    const base = areaNow(state, pr.area);
    out.push(mk({ id: `area:${pr.area}`, kind: 'area', key: pr.area, title: `Better ${String(names[pr.area] ?? pr.area).toLowerCase()}`, base, target: base + PLEDGE.areaGain, up: true }));
  }
  const bal = balanceNow(state);
  if (tierOf(place) !== 'nation') out.push(mk({ id: 'budget', kind: 'budget', title: bal < 0 ? 'Balance the budget' : 'Keep the budget balanced', base: bal, target: 0, up: true }));
  out.push(mk({ id: 'notax', kind: 'notax', title: 'No new taxes', base: 0, target: 0, up: true }));
  const macro = state.city.macro;
  if (macro) {
    const id = 'jobless';
    const d = macroDef(tierOf(place) === 'nation' ? 'nation' : 'state', id);
    if (d && macro[id] !== undefined) out.push(mk({ id: `macro:${id}`, kind: 'macro', key: id, title: `Bring ${d.name.toLowerCase()} down`, base: macro[id]!, target: macro[id]! - 0.5, up: false }));
  }
  const taken = new Set((state.pledges ?? []).map((p) => p.id));
  return out.filter((p) => !taken.has(p.id));
}

/** Why you cannot make this promise now, if you cannot. */
export function pledgeError(state: GameState, id: string): string | undefined {
  if (state.seat !== 'mayor' || state.candidate) return 'Only the person in charge makes promises for the term';
  if ((state.pledges ?? []).filter((p) => !p.status).length >= PLEDGE.max) return `${PLEDGE.max} promises is the most anyone believes`;
  if (state.day - state.term.start > PLEDGE.window) return 'Too late in the term: promises are made early';
  if (state.term.electionDay - state.day < 120) return 'Too close to the election to be believed';
  if (!pledgeOptions(state).some((p) => p.id === id)) return 'Not on offer';
  return undefined;
}

export function makePledge(prev: GameState, id: string): GameState {
  if (pledgeError(prev, id)) return prev;
  const state = structuredClone(prev);
  const p = pledgeOptions(state).find((x) => x.id === id)!;
  (state.pledges ??= []).push(p);
  addRecord(state, { all: PLEDGE.make });
  recognizeAll(state, 1);
  message(state, { title: `You promised: ${p.title.toLowerCase()}`, line: `By ${formatDay(p.due, false)}. The papers wrote it down.`, kind: 'action', go: { tab: 'briefing' } });
  return state;
}

/** A tax goes up while you have promised none: the promise is broken on the spot. */
export function noteTaxChange(state: GameState, leverId: string, from: number, to: number) {
  const p = state.pledges?.find((x) => x.kind === 'notax' && !x.status);
  if (!p || to <= from) return;
  const l = leverDef(leverId);
  const isTax = Object.keys(l.options[to]?.set ?? {}).some((k) => k.startsWith('tax'));
  if (!isTax) return;
  p.status = 'broken';
  addRecord(state, { all: PLEDGE.broken });
  chronicle(state, 'promise', 'Broke a promise: no new taxes', 'bad');
  message(state, { title: 'A broken promise: no new taxes', line: `${l.name} went up. Read my lips, they are saying.`, kind: 'result' });
}

/** The campaign begins: every promise is judged as it stands. */
export function judgePledges(state: GameState) {
  for (const p of state.pledges ?? []) {
    if (p.status) continue;
    p.status = pledgeOnTrack(state, p) ? 'kept' : 'broken';
    addRecord(state, { all: p.status === 'kept' ? PLEDGE.kept : PLEDGE.broken });
    chronicle(state, 'promise', `${p.status === 'kept' ? 'Kept' : 'Broke'} a promise: ${p.title.toLowerCase()}`, p.status === 'kept' ? 'good' : 'bad');
    message(state, {
      title: p.status === 'kept' ? `Promise kept: ${p.title.toLowerCase()}` : `Promise broken: ${p.title.toLowerCase()}`,
      line: p.status === 'kept' ? 'Your campaign can say it did what it said it would.' : 'Your opponent will say it for you.',
      kind: 'result',
    });
  }
}

/** A new term or a new office: old promises go into the record and the slate is clean. */
export function closePledges(state: GameState) {
  // Leaving office before a campaign judged them: they are judged as they stand, and go on the record.
  judgePledges(state);
  state.pledges = [];
}


