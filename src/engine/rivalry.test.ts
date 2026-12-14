// D03: rivals play in character, hit whoever threatens them, and remember you.
import { describe, expect, it } from 'vitest';
import { PLACES, placeDef } from '../world/places';
import { opponentsAct, startMayorRace, startMayorReelection } from './campaign';
import { makeRng } from './rng';
import { castRivals, rememberRivals, STYLES } from './rivalry';
import { newGame } from './sim';
import type { GameState } from './types';
import { dayOf } from './calendar';

const mayor = (seed = 3, place = PLACES[3]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'mayor', seed });
};
/** Twelve autumn Mondays of a race, with every rival in the given style. */
function season(s0: GameState, style?: keyof typeof STYLES, seed = 5): string[] {
  const s = structuredClone(s0);
  if (style) for (const c of s.race!.candidates) if (!c.player) c.style = style;
  const rng = makeRng(seed);
  s.day = dayOf(2028, 8, 4);
  for (let w = 0; w < 12; w++) {
    s.day += 7;
    opponentsAct(s, rng);
  }
  return s.race!.log.map((l) => l.text);
}

describe('rivals (D03)', () => {
  it('every rival gets a style and says so', () => {
    const s = mayor();
    startMayorReelection(s, makeRng(1));
    const c = s.race!.candidates[1]!;
    expect(c.style).toBeDefined();
    expect(c.blurb).toContain(STYLES[c.style!].name);
  });

  it('the same race, the same budget, the same dice: a technocrat and a machine politician campaign differently', () => {
    const s = mayor(4, PLACES[3]!.id);
    s.city.reserve = -1e7;
    startMayorReelection(s, makeRng(2));
    const tech = season(s, 'technocrat');
    const mach = season(s, 'machine');
    expect(tech).not.toEqual(mach);
    expect(tech.some((t) => /debt|plan/.test(t))).toBe(true);
    expect(mach.some((t) => /precinct/.test(t))).toBe(true);
  });

  it('in a three-way race rivals go after each other, not only after you', () => {
    const s = mayor(6, PLACES[1]!.id);
    s.seat = 'council';
    s.career.mayorRetires = true;
    startMayorRace(s, makeRng(3));
    expect(s.race!.candidates.length).toBe(3);
    // Put the player far ahead of nobody: the two rivals are each other's nearest threat.
    for (const c of s.race!.candidates) if (!c.player) for (const d of s.race!.districts) c.fav[d] = 0.4;
    let seen = false;
    for (let seed = 1; seed < 30 && !seen; seed++) seen = season(s, 'outsider', seed).some((t) => / against (?!you)/.test(t));
    expect(seen).toBe(true);
  });

  it('a rival you attacked remembers it at the next election', () => {
    const s = mayor(7);
    startMayorReelection(s, makeRng(4));
    const name = s.race!.candidates[1]!.name;
    s.race!.candidates[1]!.grudge = { you: 3 };
    // The race ends: they go into the book.
    rememberRivals(s, s.race!, true);
    expect(s.foes![0]).toMatchObject({ name, beat: 0 });
    expect(s.foes![0]!.grudge).toBeGreaterThanOrEqual(3);
    const again = structuredClone(s.race!);
    castRivals(s, again);
    expect(again.candidates[1]!.grudge!.you).toBeGreaterThanOrEqual(3);
    expect(again.candidates[1]!.blurb).toMatch(/Ran against you in 2028/);
  });
});
