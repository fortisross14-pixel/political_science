// Your record, area by area: a grade from A+ to F for what you have got done there, and where
// you stand between progressive and conservative. Both start blank. Proposing something moves
// them a little; getting it passed and delivered on time moves them a lot. Voters who care
// about an area, and lean the way you do in it, like you more for it. It follows you from
// office to office.
import { areaScore } from '../world/areas';
import { GROUPS, GROUP_IDS } from '../world/groups';
import { leverDef } from '../world/levers';
import { clamp, driversOf, viewOf } from '../world/model';
import { placeDef } from '../world/places';
import type { AreaId, GroupId, Lever } from '../world/types';
import { areaCare } from './insight';
import type { GameState } from './types';

export interface AreaCard {
  /** What you have got done, in points; they count for less as they pile up. */
  pts: number;
  /** -1 progressive .. +1 conservative. */
  lean: number;
  /** Things you put your name to here. */
  n: number;
  passed: number;
  failed: number;
  delivered: number;
  late: number;
}
export type Card = Partial<Record<AreaId, AreaCard>>;

const blank = (): AreaCard => ({ pts: 0, lean: 0, n: 0, passed: 0, failed: 0, delivered: 0, late: 0 });
const cardOf = (state: GameState, area: AreaId) => ((state.card ??= {})[area] ??= blank());

/** Which way a change leans, -1 progressive .. +1 conservative; 0 when it is not that kind of question. */
export function leanOf(l: Lever, from: number, to: number): number {
  // A district's version of a measure has no politics of its own: it takes its base's, by direction.
  if (l.base && !l.plan) {
    const on = leverDef(l.base).options.at(-1)!;
    const side = [on.econ, on.soc].filter((x): x is number => x !== undefined);
    return side.length ? (Math.sign(to - from) * side.reduce((a, b) => a + b, 0)) / side.length : 0;
  }
  const a = l.options[from];
  const b = l.options[to];
  if (!a || !b) return 0;
  const parts: number[] = [];
  if (a.econ !== undefined && b.econ !== undefined) parts.push(b.econ - a.econ);
  else if (b.econ !== undefined) parts.push(b.econ);
  if (a.soc !== undefined && b.soc !== undefined) parts.push(b.soc - a.soc);
  else if (b.soc !== undefined) parts.push(b.soc);
  return parts.length ? clamp(parts.reduce((x, y) => x + y, 0) / parts.length, -1, 1) : 0;
}

function move(state: GameState, area: AreaId, pts: number, lean = 0, weight = 0) {
  const c = cardOf(state, area);
  c.pts = clamp(c.pts + pts, -60, 160);
  if (weight) c.lean = clamp(c.lean + 0.16 * weight * lean, -1, 1);
  refreshCard(state);
  return c;
}

/** You put something forward. */
export function noteProposed(state: GameState, leverId: string, from: number, to: number) {
  const l = leverDef(leverId);
  move(state, l.area, 1.5, leanOf(l, from, to), 0.35).n++;
}
/** Something came into force: yours (a lot), or one you signed or let through (a little). */
export function noteEnacted(state: GameState, leverId: string, from: number, to: number, mine: boolean) {
  const l = leverDef(leverId);
  if (mine) {
    const c = move(state, l.area, 5, leanOf(l, from, to), 1);
    c.passed++;
    c.n++;
  }
}
/** Your own proposal was voted down. */
export function noteFailed(state: GameState, leverId: string) {
  move(state, leverDef(leverId).area, -1.5).failed++;
}
/** A legislator's vote: standing up for something that passes counts; so does the side you took. */
export function noteVote(state: GameState, leverId: string, from: number, to: number, vote: 'yes' | 'no' | 'abstain', passed: boolean) {
  if (vote === 'abstain') return;
  const l = leverDef(leverId);
  const lean = leanOf(l, from, to);
  if (vote === 'yes') move(state, l.area, passed ? 1 : 0.3, lean, 0.3).n++;
  else move(state, l.area, 0, -lean, 0.25).n++;
}
/** An executive signs or vetoes what the legislature sent. */
export function noteSigned(state: GameState, leverId: string, from: number, to: number, signed: boolean) {
  const l = leverDef(leverId);
  move(state, l.area, signed ? 0.5 : 0, (signed ? 1 : -1) * leanOf(l, from, to), 0.25).n++;
}
/** Something you built opened: on time and as designed is what earns the grade. */
export function noteDelivered(state: GameState, area: AreaId, late: boolean, quality: number) {
  const c = move(state, area, (late ? 1 : 3.5) - (quality < 0.95 ? 1.5 : 0));
  c.delivered++;
  if (late) c.late++;
}
/** Something you launched fell flat. */
export function noteFlop(state: GameState, area: AreaId) {
  move(state, area, -5).failed++;
}

const LETTERS: [number, string][] = [[90, 'A+'], [84, 'A'], [78, 'A−'], [72, 'B+'], [66, 'B'], [60, 'B−'], [54, 'C+'], [48, 'C'], [42, 'C−'], [34, 'D'], [-999, 'F']];
export const stanceWord = (lean: number) => (lean < -0.6 ? 'Very progressive' : lean < -0.2 ? 'Progressive' : lean <= 0.2 ? 'In the middle' : lean <= 0.6 ? 'Conservative' : 'Very conservative');

export interface Grade {
  /** Left out until you have done something in the area. */
  score?: number;
  letter: string;
  lean: number;
  stance: string;
  /** How the area itself has moved since you took office, in points of its score. */
  results: number;
  card?: AreaCard;
}

/** How the area's own score has moved since you took this office. */
function resultsOf(state: GameState, area: AreaId): number {
  const since = state.career.base?.day ?? 0;
  const first = (state.trail ?? []).find((t) => t.day >= since && t.area[area] !== undefined);
  if (!first) return 0;
  return areaScore(area, viewOf(state.city, driversOf(state.city))) - first.area[area]!;
}

export function gradeOf(state: GameState, area: AreaId): Grade {
  const card = state.card?.[area];
  const results = resultsOf(state, area);
  if (!card || card.n === 0) return { letter: 'N/A', lean: 0, stance: 'No record yet', results };
  // What you got done counts for less as it piles up; what actually changed counts on top.
  // What changed in the area is yours in proportion to how much of it was your doing.
  const share = clamp(0.2 + card.pts / 16, 0.2, 1);
  const score = clamp(50 + 34 * Math.tanh(card.pts / 40) + share * clamp(2.2 * results, -16, 16), 0, 100);
  return { score, letter: LETTERS.find(([min]) => score >= min)![1], lean: card.lean, stance: stanceWord(card.lean), results, card };
}

/** Where a group sits between progressive (-1) and conservative (+1). */
const groupLean = (g: GroupId) => (GROUPS[g].econ + GROUPS[g].soc) / 2;
const AREAS: AreaId[] = ['taxes', 'safety', 'health', 'social', 'housing', 'education', 'parks', 'streets', 'transit', 'economy', 'environment', 'civic'];

/** What your record is worth with each group, in approval points. Kept on the state so approval can read it cheaply. */
export function refreshCard(state: GameState) {
  const mood = {} as Record<GroupId, number>;
  // A governor is expected to govern: after the first year, having nothing of your own to show in
  // what a group cares about counts against you. A town that works can be left alone, and a
  // president is already judged hard on the nation's numbers.
  const tier = placeDef(state.placeId).level;
  const years = state.career.base ? (state.day - state.career.base.day) / 365 : 0;
  const expected = state.seat === 'mayor' && tier === 'state' ? 2.5 * clamp((years - 1) / 2, 0, 1) : 0;
  for (const g of GROUP_IDS) {
    const cares = AREAS.map((a) => areaCare(a, g));
    const total = cares.reduce((x, y) => x + y, 0) || 1;
    let x = 0;
    AREAS.forEach((a, i) => {
      const gr = gradeOf(state, a);
      const own = (gr.card?.passed ?? 0) + (gr.card?.delivered ?? 0);
      if (expected && !own) x -= (cares[i]! / total) * expected;
      if (gr.score === undefined) return;
      // A good grade in something they care about, and standing where they stand on it.
      x += (cares[i]! / total) * (0.12 * (gr.score - 50) + 9 * gr.lean * groupLean(g));
    });
    mood[g] = clamp(x, -6, 6);
  }
  state.cardMood = mood;
}

/** Every area's grade, for the record sheet. */
export const allGrades = (state: GameState, areas: AreaId[]) => areas.map((area) => ({ area, grade: gradeOf(state, area) }));
