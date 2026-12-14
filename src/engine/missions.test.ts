// D06: the first 30 days of each office bring three decisions only that office faces.
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../data/missions';
import { newCity } from '../world/model';
import { PLACES, placeDef, statePlace, nationPlace } from '../world/places';
import { chooseEventOption, newGame, stepDay } from './sim';
import type { GameState, Seat } from './types';

const start = (placeId: string, seat: Seat) => {
  const p = placeDef(placeId);
  return newGame({ name: 'Test', party: 'D', placeId, districtId: p.districts[0]!.id, seat, seed: 4 });
};

/** The first 30 days, answering every event with its first option; returns the events seen. */
function month(s: GameState): string[] {
  const seen: string[] = [];
  const end = s.day + 30;
  while (s.day < end) {
    if (s.pending?.kind === 'event') {
      seen.push(s.pending.eventId);
      s = chooseEventOption(s, 0);
    } else s = stepDay({ ...s, pending: undefined, waiting: [] });
  }
  return seen;
}

describe('first-month missions (D06)', () => {
  const cases: [string, string, Seat, keyof typeof MISSIONS][] = [
    ['council member', PLACES[1]!.id, 'council', 'council'],
    ['mayor', PLACES[1]!.id, 'mayor', 'local'],
    ['governor', statePlace('OH').id, 'mayor', 'state'],
    ['president', nationPlace().id, 'mayor', 'nation'],
  ];
  for (const [name, place, seat, key] of cases) {
    it(`a ${name} gets their three`, () => {
      const seen = month(start(place, seat));
      for (const e of MISSIONS[key]) expect(seen, e.id).toContain(e.id);
    });
  }

  it('no office shares a mission with another, and every number they move exists at that level', () => {
    const ids = Object.values(MISSIONS).flat().map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const macroOf = { state: newCity(statePlace('OH')).macro!, nation: newCity(nationPlace()).macro! };
    for (const key of ['state', 'nation'] as const)
      for (const e of MISSIONS[key]) for (const o of e.options) for (const k of Object.keys(o.fx.macro ?? {})) expect(macroOf[key][k], `${e.id} ${k}`).toBeDefined();
  });
});
