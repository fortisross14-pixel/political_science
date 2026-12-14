// Who approves of you, sliced any way: by belief, schooling, household or income, one or two at a
// time, in one district or across the place. Each slice's approval comes from the groups it is made
// of (what the model runs on), plus how its beliefs sit with yours: conservatives warm to a
// conservative record, liberals to a liberal one. Within a district the slices average back to the
// district's own number, so nothing here moves the vote: it only shows where it sits.
import { districtBonus } from '../world/model';
import { cellsOf, DIMS, type Cell, type DimId } from '../world/people';
import { approvalOf, placeOf } from './core';
import type { GameState } from './types';

/** Where you stand, -1 progressive .. +1 conservative: your party at first, your record as it builds. */
export function yourLean(state: GameState): number {
  const party = state.player.party === 'D' ? -0.25 : state.player.party === 'R' ? 0.25 : 0;
  const cards = Object.values(state.card ?? {}).filter((c) => c && c.n > 0);
  const n = cards.reduce((a, c) => a + c!.n, 0);
  if (!n) return party;
  const rec = cards.reduce((a, c) => a + c!.n * c!.lean, 0) / n;
  const w = Math.min(1, n / 6);
  return Math.max(-1, Math.min(1, (1 - w) * party + w * rec));
}

/** Approval points a belief mix adds or takes for where you stand. */
const beliefPull = (belief: number[], lean: number) => 7 * lean * ((belief[0] ?? 0) - (belief[2] ?? 0));

export interface Slice {
  /** Segment index in each breakdown asked for. */
  at: number[];
  /** Label of each, in order. */
  names: string[];
  pop: number;
  /** Share of everyone in the district (or place) looked at. */
  share: number;
  approval: number;
}

function sliceOf(state: GameState, districtId: string, dims: DimId[]): Slice[] {
  const place = placeOf(state);
  const lean = yourLean(state);
  const all = cellsOf(place, state.city, districtId, [])[0]!;
  const bonus = districtBonus(place, state.city, districtId);
  return cellsOf(place, state.city, districtId, dims).map((c: Cell) => ({
    at: c.at,
    names: c.at.map((k, i) => DIMS.find((d) => d.id === dims[i])!.segs[k]!.name),
    pop: c.pop,
    share: c.share,
    approval: clamp(approvalOf(state, c.mix) + bonus + beliefPull(c.belief, lean) - beliefPull(all.belief, lean)),
  }));
}

const clamp = (x: number) => Math.max(0, Math.min(100, x));

/**
 * Your place (or one district of it) split by one or two breakdowns. Across the place, each slice
 * is the sum of the districts' own, and its approval is weighted by how many live where.
 */
export function slices(state: GameState, dims: DimId[], districtId?: string): Slice[] {
  const place = placeOf(state);
  if (districtId) return sliceOf(state, districtId, dims);
  const per = place.districts.map((d) => sliceOf(state, d.id, dims));
  const total = per.reduce((a, rows) => a + rows.reduce((b, r) => b + r.pop, 0), 0) || 1;
  return per[0]!.map((r, i) => {
    const pop = per.reduce((a, rows) => a + rows[i]!.pop, 0);
    const approval = pop ? per.reduce((a, rows) => a + rows[i]!.pop * rows[i]!.approval, 0) / pop : 0;
    return { ...r, pop, share: pop / total, approval };
  });
}
