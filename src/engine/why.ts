// D04: why approval stands where it does. Where it is heading is split into what the place is
// doing (each indicator since you took office, housing, the economy), what you did (your record,
// integrity, change fatigue, your staff and your record by area) and what is left over, so the
// parts always add up. Estimates of a model, not a forecast.
import { GROUP_IDS, GROUPS, INDICATORS } from '../world/groups';
import { macroMood } from '../world/macro';
import { clamp, driversOf, rentIndex } from '../world/model';
import type { GroupId, IndicatorId } from '../world/types';
import { electorate, placeOf } from './core';
import { staffTies } from './staff';
import type { GameState } from './types';

export interface Driver {
  label: string;
  /** Approval points, with the electorate's mix applied. */
  pts: number;
  /** What it is about, in a line. */
  line?: string;
  /** Things you did, as opposed to the world around you. */
  yours?: boolean;
}

export interface Why {
  now: number;
  /** Where approval is heading if nothing changes. */
  heading: number;
  /** The level it all starts from: how this place feels about any office-holder. */
  base: number;
  drivers: Driver[];
}

export function whyApproval(state: GameState): Why {
  const place = placeOf(state);
  const city = state.city;
  const drv = driversOf(city);
  const sh = electorate(state);
  const exec = state.seat === 'mayor';
  // A legislator's approval follows the place's mood only a quarter as much.
  const k = exec ? 1 : 0.25;
  const pol = state.politics;
  const sum = (f: (g: GroupId) => number) => GROUP_IDS.reduce((a, g) => a + sh[g] * f(g), 0);
  const out: Driver[] = [];
  const add = (d: Driver) => Math.abs(d.pts) >= 0.05 && out.push(d);

  const base = sum((g) => (exec ? (place.moods?.[g] ?? place.mood) : 50 + 0.25 * ((place.moods?.[g] ?? place.mood) - 50)));
  // The place: each indicator against where it stood when the term began.
  const start = state.career.base?.ind ?? city.s0.ind;
  for (const i of Object.keys(INDICATORS) as IndicatorId[]) {
    const pts = k * sum((g) => 1.5 * (GROUPS[g].care[i] ?? 0) * (city.ind[i] - start[i]));
    add({ label: INDICATORS[i].name, pts, line: `${city.ind[i] >= start[i] ? 'Up' : 'Down'} ${Math.abs(city.ind[i] - start[i]).toFixed(1)} since you took office` });
  }
  const price0 = state.career.base?.price ?? city.s0.price;
  add({ label: 'Home prices', pts: k * sum((g) => 0.1 * GROUPS[g].owner * (city.price - price0)), line: 'Owners like rising prices' });
  add({ label: 'Rents', pts: k * sum((g) => -0.3 * (1 - GROUPS[g].owner) * (rentIndex(city, drv) - city.s0.rent)), line: 'Renters feel every increase' });
  add({ label: 'Taxes', pts: k * sum((g) => -GROUPS[g].owner * ((drv.taxProperty - city.s0.taxProperty) / 0.2) * 2.5 * (g === 'seniors' ? 1.5 : 1) - GROUPS[g].income * (drv.taxIncome - city.s0.taxIncome) * 1.6), line: 'Property and income taxes since the start', yours: true });
  if (city.macro) add({ label: 'The economy', pts: k * sum((g) => macroMood(place, city, g)), line: 'Jobs, prices and growth since the start' });
  add({ label: 'Change fatigue', pts: -k * sum((g) => city.churn * GROUPS[g].fatigue), line: 'Every change costs a little goodwill; it wears off', yours: true });
  add({ label: 'Your decisions', pts: sum((g) => pol.record[g]), line: 'How each group judged what you did; fades over a year', yours: true });
  add({ label: 'Integrity', pts: sum(() => (state.stats.integrity - 60) * 0.08), line: `Integrity ${state.stats.integrity.toFixed(0)}`, yours: true });
  const ties = state.staff?.hired.length ? staffTies(state) : {};
  add({ label: 'Your staff', pts: sum((g) => ties[g] ?? 0), line: 'People on your staff who are trusted by a group', yours: true });
  add({ label: 'Your record by area', pts: sum((g) => state.cardMood?.[g] ?? 0), line: 'Grades in the areas each group cares about', yours: true });

  // Where it is heading, exactly as the clock computes it; what the parts above do not cover is shown as the rest.
  const heading = sum((g) => clamp((exec ? city.mood[g] : 50 + 0.25 * (city.mood[g] - 50)) + pol.record[g] + (state.stats.integrity - 60) * 0.08, 0, 100) + (ties[g] ?? 0) + (state.cardMood?.[g] ?? 0));
  const known = base + out.reduce((a, d) => a + d.pts, 0);
  add({ label: 'Everything else', pts: heading - known, line: 'How well policies fit what people believe, homelessness, local services, interactions between all of it' });
  out.sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts));
  return { now: state.stats.approval, heading, base, drivers: out };
}
