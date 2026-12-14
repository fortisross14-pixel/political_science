// Who approves of you, sliced any way: by belief, schooling, household or income, one or two at a
// time, in one district or across the place. Each slice's approval comes from the groups it is made
// of (what the model runs on), plus how its beliefs sit with yours: conservatives warm to a
// conservative record, liberals to a liberal one. Within a district the slices average back to the
// district's own number, so nothing here moves the vote: it only shows where it sits.
import { districtBonus } from '../world/model';
import { cellsOf, DIMS, type Cell, type DimId } from '../world/people';
import { approvalOf, placeOf } from './core';
import { GROUP_IDS } from '../world/groups';
import type { GroupId } from '../world/types';
import type { Forecast } from './impact';
import type { GameState, Target } from './types';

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

// ---------- target groups: whom a bill is for ----------

/** The breakdowns a target narrows on: only those need splitting. */
const dimsOf = (t: Target): DimId[] => DIMS.map((d) => d.id).filter((id) => t[id]?.length);

/** Does a resident (segment index in each breakdown the target narrows on) fall in the target? */
function inTarget(t: Target, dims: DimId[], at: number[]): boolean {
  return dims.every((dim, i) => {
    const want = t[dim];
    return !want?.length || want.includes(DIMS.find((d) => d.id === dim)!.segs[at[i]!]!.id);
  });
}

/** A target in words: "Liberal · Families with children · Riverside, Oak Hill". */
export function targetLabel(state: GameState, t: Target): string {
  const parts: string[] = [];
  for (const dim of DIMS) {
    const want = t[dim.id];
    if (want?.length) parts.push(want.map((id) => dim.segs.find((s) => s.id === id)!.name).join(' or '));
  }
  const place = placeOf(state);
  if (t.districts?.length) parts.push(t.districts.map((id) => place.districts.find((d) => d.id === id)?.name ?? id).join(', '));
  return parts.join(' · ') || 'Everyone';
}

export interface TargetView {
  pop: number;
  /** Share of everyone in the place. */
  share: number;
  /** Their approval of you now. */
  approval: number;
  /** What the pieces would do to their approval, in points (before the dice). */
  effect: number;
}

/**
 * A target group now, and what a set of changes would do to them. Built from the kinds of
 * resident in each district, so any mix of breakdowns and districts adds up honestly.
 */
export function targetView(state: GameState, t: Target, forecasts: Forecast[]): TargetView {
  const place = placeOf(state);
  const lean = yourLean(state);
  const groups: Partial<Record<GroupId, number>> = {};
  let fLean = 0;
  for (const f of forecasts) {
    for (const [g, v] of Object.entries(f.groups)) groups[g as GroupId] = (groups[g as GroupId] ?? 0) + (v ?? 0);
    fLean += f.lean;
  }
  let pop = 0;
  let total = 0;
  let appr = 0;
  let eff = 0;
  const dims = dimsOf(t);
  for (const d of place.districts) {
    const all = cellsOf(place, state.city, d.id, [])[0]!;
    total += all.pop;
    if (t.districts?.length && !t.districts.includes(d.id)) continue;
    const cells = cellsOf(place, state.city, d.id, dims);
    const bonus = districtBonus(place, state.city, d.id);
    // What lands on the district as a whole (a design aimed at it), shared by everyone in it.
    const local = forecasts.reduce((a, f) => a + (f.byDistrict[d.id] ?? 0), 0) - GROUP_IDS.reduce((a, g) => a + all.mix[g] * 0.5 * (groups[g] ?? 0), 0);
    for (const c of cells) {
      if (!c.pop || !inTarget(t, dims, c.at)) continue;
      pop += c.pop;
      appr += c.pop * clamp(approvalOf(state, c.mix) + bonus + beliefPull(c.belief, lean) - beliefPull(all.belief, lean));
      let e = 0;
      for (const g of GROUP_IDS) e += c.mix[g] * 0.5 * (groups[g] ?? 0);
      e += fLean * ((c.belief[0] ?? 0) - (c.belief[2] ?? 0));
      eff += c.pop * (e + local);
    }
  }
  return { pop, share: total ? pop / total : 0, approval: pop ? appr / pop : 0, effect: pop ? eff / pop : 0 };
}
