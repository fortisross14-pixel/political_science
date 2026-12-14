import { describe, expect, it } from 'vitest';
import { nationPlace, PLACES, statePlace } from '../world/places';
import { earnUnlocks, startLock, stateOpen, STARTER_STATES, STARTER_TOWNS } from './unlocks';
import { newGame } from './sim';

const town = (id: string) => PLACES.find((p) => p.id === id)!;

describe('which careers may start', () => {
  it('a new player: the council of a few small towns in three states, nothing else', () => {
    expect(STARTER_STATES.length).toBe(3);
    for (const p of PLACES) {
      expect(!startLock([], p, 'council')).toBe(STARTER_TOWNS.includes(p.id));
      expect(startLock([], p, 'mayor')).toBeDefined();
    }
    expect(startLock([], statePlace('NY'), 'council')).toBeDefined();
    expect(startLock([], nationPlace(), 'mayor')).toBeDefined();
    expect(stateOpen([], 'NY')).toBe(true);
    expect(stateOpen([], 'WA')).toBe(false);
    expect(stateOpen([], 'US')).toBe(false);
  });

  it('winning a mayor’s race opens that town’s top job and every council, in every state', () => {
    const s = newGame({ name: 'T', party: 'D', placeId: 'maple-hollow', districtId: town('maple-hollow').districts[0]!.id, seat: 'council', seed: 1 });
    const got = earnUnlocks(s, 'maple-hollow')!;
    expect(got.keys).toEqual(['exec:maple-hollow', 'leg:local']);
    const u = s.unlocked!;
    expect(startLock(u, town('maple-hollow'), 'mayor')).toBeUndefined();
    expect(startLock(u, town('pine-notch'), 'mayor')).toBeDefined();
    expect(startLock(u, town('port-sterling'), 'council')).toBeUndefined();
    expect(stateOpen(u, 'WA')).toBe(true);
    expect(startLock(u, statePlace('NY'), 'council')).toBeDefined();
    // Nothing new the second time.
    expect(earnUnlocks(s, 'maple-hollow')).toBeUndefined();
    // A governor's race opens the governorship and every legislature.
    earnUnlocks(s, statePlace('GA').id);
    expect(startLock(s.unlocked!, statePlace('GA'), 'mayor')).toBeUndefined();
    expect(startLock(s.unlocked!, statePlace('WA'), 'council')).toBeUndefined();
    expect(startLock(s.unlocked!, statePlace('WA'), 'mayor')).toBeDefined();
  });

  it('the sandbox opens everything', () => {
    for (const p of [...PLACES, statePlace('OH'), nationPlace()]) for (const seat of ['council', 'mayor'] as const) expect(startLock(['*'], p, seat)).toBeUndefined();
  });
});
