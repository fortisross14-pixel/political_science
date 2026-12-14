// Who lives in each district, four ways: what they believe, how far they went in school, their
// household, and their income. 3 × 4 × 4 × 3 = 144 kinds of resident, shown as four breakdowns
// of 14 segments. The breakdowns follow from the six groups the model runs on (workers, middle
// class, affluent, retirees, young adults, business owners), so moving one moves the other; each
// district also drifts a little each year in belief and schooling.
import { GROUP_IDS, GROUPS } from './groups';
import { districtShares } from './model';
import type { City, GroupId, PlaceDef } from './types';

export type DimId = 'belief' | 'edu' | 'family' | 'income';
export interface Segment {
  dim: DimId;
  id: string;
  name: string;
}

export const DIMS: { id: DimId; name: string; segs: { id: string; name: string }[] }[] = [
  { id: 'belief', name: 'Beliefs', segs: [{ id: 'cons', name: 'Conservative' }, { id: 'mid', name: 'In between' }, { id: 'lib', name: 'Liberal' }] },
  { id: 'edu', name: 'Schooling', segs: [{ id: 'basic', name: 'High school or less' }, { id: 'tech', name: 'Trade or technical' }, { id: 'hum', name: 'University: arts, law, social' }, { id: 'sci', name: 'University: science, engineering' }] },
  { id: 'family', name: 'Household', segs: [{ id: 'kids', name: 'Families with children' }, { id: 'adults', name: 'Couples and singles, no children' }, { id: 'retired', name: 'Retired' }, { id: 'students', name: 'Students' }] },
  { id: 'income', name: 'Income', segs: [{ id: 'low', name: 'Low income' }, { id: 'midInc', name: 'Middle income' }, { id: 'high', name: 'High income' }] },
];
export const SEGMENTS: Segment[] = DIMS.flatMap((d) => d.segs.map((s) => ({ dim: d.id, ...s })));

/** How each of the six groups splits across the segments of each breakdown (rows sum to 1). */
const SPLIT: Record<GroupId, Record<Exclude<DimId, 'belief'>, number[]>> = {
  workers: { edu: [0.55, 0.35, 0.05, 0.05], family: [0.45, 0.4, 0.05, 0.1], income: [0.75, 0.25, 0] },
  middle: { edu: [0.2, 0.4, 0.2, 0.2], family: [0.55, 0.35, 0.05, 0.05], income: [0.15, 0.7, 0.15] },
  affluent: { edu: [0.05, 0.15, 0.4, 0.4], family: [0.45, 0.45, 0.1, 0], income: [0, 0.2, 0.8] },
  seniors: { edu: [0.4, 0.3, 0.15, 0.15], family: [0, 0.05, 0.95, 0], income: [0.35, 0.45, 0.2] },
  young: { edu: [0.2, 0.25, 0.3, 0.25], family: [0.1, 0.45, 0, 0.45], income: [0.5, 0.4, 0.1] },
  business: { edu: [0.1, 0.3, 0.25, 0.35], family: [0.4, 0.5, 0.1, 0], income: [0.05, 0.35, 0.6] },
};

/** Conservative, in between, liberal, for a group in a district that leans `tilt` (-1 left .. +1 right). */
function beliefOf(g: GroupId, tilt: number, drift: number): number[] {
  const G = GROUPS[g];
  const lean = Math.max(-1, Math.min(1, 0.5 * (G.econ + G.soc) + 0.6 * tilt + drift));
  const cons = Math.max(0.05, Math.min(0.85, 0.33 + 0.4 * lean));
  const lib = Math.max(0.05, Math.min(0.85, 0.33 - 0.4 * lean));
  return [cons, Math.max(0.05, 1 - cons - lib), lib];
}

export interface People {
  pop: number;
  /** Share of the district in each segment, by breakdown. */
  share: Record<DimId, number[]>;
  /** Share of each group within each segment: who a segment is made of. */
  mix: Record<string, Record<GroupId, number>>;
}

/** The people of one district as they are now. */
export function peopleOf(place: PlaceDef, city: City, districtId: string): People {
  const d = place.districts.find((x) => x.id === districtId)!;
  const sh = districtShares(place, city, districtId);
  const drift = city.drift?.[districtId] ?? { belief: 0, edu: 0 };
  const share = { belief: [0, 0, 0], edu: [0, 0, 0, 0], family: [0, 0, 0, 0], income: [0, 0, 0] } as Record<DimId, number[]>;
  const mixRaw: Record<string, Record<GroupId, number>> = {};
  for (const s of SEGMENTS) mixRaw[s.id] = Object.fromEntries(GROUP_IDS.map((g) => [g, 0])) as Record<GroupId, number>;
  for (const g of GROUP_IDS) {
    const rows: Record<DimId, number[]> = { belief: beliefOf(g, d.tilt ?? 0, drift.belief), ...SPLIT[g] };
    // More schooling as the district drifts that way: a share moves from the first column to the last two.
    if (drift.edu) {
      const e = [...rows.edu];
      const move = Math.min(e[0]!, Math.max(-0.5 * (e[2]! + e[3]!), drift.edu));
      e[0] = e[0]! - move;
      e[2] = e[2]! + move / 2;
      e[3] = e[3]! + move / 2;
      rows.edu = e;
    }
    for (const dim of DIMS) {
      dim.segs.forEach((s, k) => {
        const v = sh[g] * rows[dim.id][k]!;
        share[dim.id][k]! += v;
        mixRaw[s.id]![g] += v;
      });
    }
  }
  const mix: Record<string, Record<GroupId, number>> = {};
  for (const s of SEGMENTS) {
    const tot = GROUP_IDS.reduce((a, g) => a + mixRaw[s.id]![g], 0) || 1;
    mix[s.id] = Object.fromEntries(GROUP_IDS.map((g) => [g, mixRaw[s.id]![g] / tot])) as Record<GroupId, number>;
  }
  const W = place.districts.reduce((a, x) => a + x.weight, 0);
  return { pop: Math.round((city.pop * d.weight) / W), share, mix };
}

/** Where each belief stands, for reading a change's lean. */
export const BELIEF_IDEAL: Record<string, { econ: number; soc: number }> = { cons: { econ: 0.6, soc: 0.6 }, mid: { econ: 0, soc: 0 }, lib: { econ: -0.6, soc: -0.6 } };

/**
 * How each segment takes something, from how each group takes it, in approval points. `lean` is
 * how far the thing itself sits to the right (+) or left (-), which beliefs feel on top.
 */
export function segmentViews(p: People, groups: Partial<Record<GroupId, number>>, lean = 0): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of SEGMENTS) {
    let v = 0;
    for (const g of GROUP_IDS) v += p.mix[s.id]![g] * (groups[g] ?? 0);
    if (s.dim === 'belief') v += (s.id === 'cons' ? 1 : s.id === 'lib' ? -1 : 0) * lean;
    out[s.id] = v;
  }
  return out;
}

/** A year passes: belief and schooling drift a little, more where the place's record pushes them. */
export function driftPeople(place: PlaceDef, city: City, noise: () => number, push: { belief?: number; edu?: number } = {}) {
  city.drift ??= {};
  for (const d of place.districts) {
    const cur = (city.drift[d.id] ??= { belief: 0, edu: 0 });
    cur.belief = Math.max(-0.3, Math.min(0.3, cur.belief * 0.9 + 0.03 * noise() + 0.04 * (push.belief ?? 0)));
    cur.edu = Math.max(-0.08, Math.min(0.12, cur.edu + 0.004 * noise() + 0.01 * (push.edu ?? 0)));
  }
}
