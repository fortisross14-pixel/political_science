// F02: a planned week books what you could have booked by hand, at the same cost, and comes off just as cleanly.
import { describe, expect, it } from 'vitest';
import { PLACES, placeDef } from '../world/places';
import { actOnMandate, clearWeek, planWeek, recommendPlan } from './delegate';
import { weekday } from './calendar';
import { startMayorReelection } from './campaign';
import { makeRng } from './rng';
import { newGame, scheduleAction, stepDay } from './sim';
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

describe('standing mandates (F02)', () => {
  const chief = (s: ReturnType<typeof mk>) => {
    s.staff = { hired: [{ id: 'x1', role: 'chief', name: 'Pat Doe', quality: 3, band: 1, salary: 10, since: s.day }], openings: [] };
    return s;
  };
  /** Days until the first Monday's booking. */
  const toMonday = (s: ReturnType<typeof mk>) => {
    let t = s;
    for (let i = 0; i < 8 && weekday(t.day) !== 1; i++) t = stepDay({ ...t, pending: undefined, waiting: [] });
    if (weekday(t.day) !== 1) t = stepDay({ ...t, pending: undefined, waiting: [] });
    return t;
  };

  it('with a chief of staff and a mandate to act, an empty week gets booked on Monday, with a note', () => {
    const s = chief(mk());
    s.mandate = { level: 'act', cap: 1000 };
    const t = toMonday(s);
    expect(t.schedule.filter((a) => !a.background).length).toBeGreaterThan(0);
    expect(t.inbox.some((m) => m.title === 'Your week, booked')).toBe(true);
  });

  it('without a chief, or only recommending, nothing is booked', () => {
    for (const s of [Object.assign(mk(), { mandate: { level: 'act' as const, cap: 1000 } }), Object.assign(chief(mk()), { mandate: { level: 'recommend' as const, cap: 1000 } })]) {
      const t = toMonday(s);
      expect(t.schedule.filter((a) => !a.background).length).toBe(0);
    }
  });

  it('never spends past the limit: a week that costs money is not booked with a limit of nothing', () => {
    const s = chief(mk());
    s.stats.energy = 90;
    s.stats.funds = 50_000;
    startMayorReelection(s, makeRng(1));
    const plan = recommendPlan(s).plan;
    expect(plan).toBe('campaign');
    expect(s.stats.funds - planWeek(s, plan).state.stats.funds).toBeGreaterThan(0);
    s.mandate = { level: 'act', cap: 0 };
    const r = actOnMandate(s);
    expect(r.state).toBe(s);
    expect(r.note).toMatch(/more than you allowed/);
    s.mandate = { level: 'act', cap: 3000 };
    expect(s.stats.funds - actOnMandate(s).state.stats.funds).toBeLessThanOrEqual(3000);
  });
});
