// What something you do is likely to do to your standing, district by district, before you do
// it: arrows, not numbers. Afterwards, a message with what actually happened, in points, including
// the small effects nobody predicted. Nothing lands exactly as forecast: each district takes it a
// little differently.
import { leverDef } from '../world/levers';
import { peopleOf, segmentViews, type People } from '../world/people';
import { support } from '../world/politics';
import type { GroupId } from '../world/types';
import { GROUP_IDS } from '../world/groups';
import { clamp, districtShares } from '../world/model';
import { districtApproval, message, placeOf } from './core';
import type { Rng } from './rng';
import type { GameState, Impact } from './types';

/** Approval points for one arrow, and for two. Below the first, no arrow. */
export const ARROWS = { one: 0.05, two: 0.4 };
/** How strongly a measure moves the people it touches, against the 1.7 baseline. */
export const IMPACT = 2;
/** Below this, an effect nobody forecast is "unexpected"; above it, it would have been seen coming. */
export const UNEXPECTED = 0.5;

export const arrowsOf = (x: number): number => (Math.abs(x) < ARROWS.one ? 0 : Math.sign(x) * (Math.abs(x) < ARROWS.two ? 1 : 2));
export const arrowText = (x: number) => {
  const a = arrowsOf(x);
  return a === 0 ? '–' : a > 0 ? '▲'.repeat(a) : '▼'.repeat(-a);
};

export interface Forecast {
  /** Expected change in approval, by district id. */
  byDistrict: Record<string, number>;
  /** How each group takes it, in record points. */
  groups: Partial<Record<GroupId, number>>;
  /** How far the thing leans right (+) or left (−), which beliefs feel on top. */
  lean: number;
}

/** What a set of group reactions does to each district, in approval points. */
export function forecastGroups(state: GameState, groups: Partial<Record<GroupId, number>>, local: Record<string, number> = {}, lean = 0): Forecast {
  const place = placeOf(state);
  const byDistrict: Record<string, number> = {};
  if (place.level === 'nation') return { byDistrict, groups, lean };
  for (const d of place.districts) {
    const sh = districtShares(place, state.city, d.id);
    // Half of a record change lands at once (the rest follows); the district's own feeling on top.
    let x = 0;
    for (const g of GROUP_IDS) x += sh[g] * 0.5 * (groups[g] ?? 0);
    byDistrict[d.id] = x + (local[d.id] ?? 0);
  }
  return { byDistrict, groups, lean };
}

/** A change of policy, as it would land if it passed with `credit` of it on your record. */
export function forecastChange(state: GameState, leverId: string, to: number, credit: number): Forecast {
  const place = placeOf(state);
  const sup = support(place, state.city, leverId, to);
  const groups = Object.fromEntries(GROUP_IDS.map((g) => [g, clamp(sup.views[g], -8, 8) * credit * IMPACT])) as Record<GroupId, number>;
  const l = leverDef(leverId);
  const from = state.city.settings[leverId] ?? l.def;
  const a = l.options[from]!;
  const b = l.options[to]!;
  const lean = 0.5 * ((b.econ ?? 0) - (a.econ ?? 0) + (b.soc ?? 0) - (a.soc ?? 0));
  return forecastGroups(state, groups, l.localBy ? Object.fromEntries(Object.entries(l.localBy).map(([k, v]) => [k, 0.5 * v * credit])) : {}, lean);
}

/** How each of the 18 segments of a district takes it, in points. */
export function segmentForecast(state: GameState, f: Forecast, districtId: string): { people: People; views: Record<string, number> } {
  const people = peopleOf(placeOf(state), state.city, districtId);
  return { people, views: segmentViews(people, Object.fromEntries(Object.entries(f.groups).map(([g, v]) => [g, 0.5 * (v ?? 0)])), f.lean) };
}

/** Approval in every district of your place, now. */
export function snapshot(state: GameState): Record<string, number> {
  const place = placeOf(state);
  if (place.level === 'nation') return {};
  return Object.fromEntries(place.districts.map((d) => [d.id, districtApproval(state, d.id)]));
}

/**
 * After the fact: each district takes it a little differently from the forecast, and a message
 * says by how much, in points. `forecast` is what the arrows showed, if any.
 */
export function settleImpact(state: GameState, rng: Rng, before: Record<string, number>, title: string, forecast?: Record<string, number>) {
  const place = placeOf(state);
  if (place.level === 'nation' || !Object.keys(before).length) return;
  // The surprise: a share of the expected effect either way, and a little where none was expected.
  for (const d of place.districts) {
    const exp = Math.abs(forecast?.[d.id] ?? (districtApproval(state, d.id) - (before[d.id] ?? 0)));
    // 0.1: where the forecast was too small to matter, a little noise is allowed (set when one arrow began at 0.1).
    const wobble = (rng.next() - 0.5) * (0.5 * exp + (exp < 0.1 ? 0.5 : 0.2));
    state.city.locMood[d.id] = (state.city.locMood[d.id] ?? 0) + wobble;
  }
  const after = snapshot(state);
  const rows: Impact[] = [];
  const name = (id: string) => place.districts.find((d) => d.id === id)?.name ?? id;
  const moved = place.districts.map((d) => ({ id: d.id, x: (after[d.id] ?? 0) - (before[d.id] ?? 0), seen: arrowsOf(forecast?.[d.id] ?? 0) !== 0 }))
    .filter((r) => Math.abs(r.x) >= 0.05)
    .sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
  for (const r of moved) {
    const surprise = !r.seen && Math.abs(r.x) < UNEXPECTED;
    rows.push({ label: `${name(r.id)}${surprise ? ' (unexpected)' : ''}`, before: (before[r.id] ?? 0).toFixed(1), after: `${(after[r.id] ?? 0).toFixed(1)} (${r.x > 0 ? '+' : '−'}${Math.abs(r.x).toFixed(1)})`, tone: r.x > 0 ? 'up' : 'down' });
  }
  if (!rows.length) return;
  const up = moved.filter((r) => r.x > 0).length;
  const down = moved.length - up;
  message(state, {
    title: `How it landed: ${title}`,
    line: `${up ? `Up in ${up} ${up === 1 ? 'district' : 'districts'}` : ''}${up && down ? ', ' : ''}${down ? `${up ? 'down' : 'Down'} in ${down} ${down === 1 ? 'district' : 'districts'}` : ''}. Approval points, district by district.`,
    kind: 'result',
    impact: rows,
  });
}

/** Several changes landing together: their forecasts added up. */
export function sumForecasts(fs: Forecast[]): Forecast {
  const byDistrict: Record<string, number> = {};
  const groups: Partial<Record<GroupId, number>> = {};
  let lean = 0;
  for (const f of fs) {
    for (const [k, v] of Object.entries(f.byDistrict)) byDistrict[k] = (byDistrict[k] ?? 0) + v;
    for (const [g, v] of Object.entries(f.groups)) groups[g as GroupId] = (groups[g as GroupId] ?? 0) + (v ?? 0);
    lean += f.lean;
  }
  return { byDistrict, groups, lean };
}
