// F02: a planned week books what you could have booked by hand, at the same cost, and comes off just as cleanly.
import { describe, expect, it } from 'vitest';
import { PLACES, placeDef } from '../world/places';
import { clearWeek, planWeek } from './delegate';
import { newGame, scheduleAction } from './sim';
import type { Seat } from './types';

const mk = (seat: Seat = 'mayor', seed = 3, place = PLACES[1]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat, seed });
};

describe('plan my week', () => {
  it('a week with the voters books inside the next seven days', () => {
    const s = mk();
    const r = planWeek(s, 'district');
    expect(r.booked.length).toBeGreaterThan(1);
    for (const a of r.state.schedule) expect(Math.floor(a.slot / 3)).toBeLessThanOrEqual(s.day + 8);
  });

  it('booking the same things by hand gives exactly the same career', () => {
    const s = mk('council', 5, PLACES[0]!.id);
    const r = planWeek(s, 'relations');
    let byHand = s;
    for (const a of r.state.schedule) byHand = scheduleAction(byHand, a.defId, { memberId: a.memberId, districtId: a.districtId, targetId: a.targetId }, a.slot);
    expect(JSON.stringify(byHand)).toBe(JSON.stringify(r.state));
  });

  it('it never spends what you do not have', () => {
    const s = mk();
    s.stats.energy = 12;
    const r = planWeek(s, 'district');
    expect(r.skipped.some((x) => /energy/.test(x))).toBe(true);
    expect(r.state.stats.pc).toBeGreaterThanOrEqual(0);
    expect(r.state.stats.funds).toBeGreaterThanOrEqual(0);
  });

  it('a campaign week is only offered in a race, and clearing the week refunds everything', () => {
    const s = mk();
    expect(planWeek(s, 'campaign').booked).toEqual([]);
    const r = planWeek(s, 'district');
    const c = clearWeek(r.state);
    expect(c.state.schedule).toEqual([]);
    expect(c.state.stats.pc).toBe(s.stats.pc);
    expect(c.state.stats.funds).toBe(s.stats.funds);
  });
});
