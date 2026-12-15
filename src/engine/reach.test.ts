import { describe, expect, it } from 'vitest';
import { placeDef } from '../world/places';
import { BACKING, pledgeOffers, reachError, reachOut } from './backing';
import { newGame } from './sim';

const cand = (seed: number) => {
  const p = placeDef('maple-hollow');
  return newGame({ name: 'C', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'council', seed, candidate: true });
};

describe('reaching out to a lobby', () => {
  it('costs capital and energy; better terms grow the offer, a walk-out removes it; only once', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 16; seed++) {
      const s = cand(seed);
      const o = pledgeOffers(s)[0]!;
      expect(reachError(s, o.lobbyId)).toBeUndefined();
      const t = reachOut(s, o.lobbyId);
      expect(t.stats.pc).toBeCloseTo(s.stats.pc - BACKING.reach.pc);
      const res = t.race!.talks![o.lobbyId]!;
      seen.add(res);
      const after = pledgeOffers(t).find((x) => x.lobbyId === o.lobbyId);
      if (res === 'better') expect(after!.core.funds).toBeGreaterThan(o.core.funds * 1.2);
      else expect(after).toBeUndefined();
      expect(reachError(t, o.lobbyId)).toBeTruthy();
      expect(reachOut(t, o.lobbyId)).toBe(t);
    }
    expect(seen).toEqual(new Set(['better', 'walked']));
  });
});
