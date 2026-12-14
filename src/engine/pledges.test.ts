// D04: the approval breakdown adds up, and promises are judged, kept or broken.
import { describe, expect, it } from 'vitest';
import { leverDef } from '../world/levers';
import { PLACES, placeDef } from '../world/places';
import { makePledge, pledgeError, pledgeOptions, judgePledges, PLEDGE } from './pledges';
import { continueSim, decree, newGame } from './sim';
import type { GameState, Seat } from './types';
import { whyApproval } from './why';

const mk = (seat: Seat = 'mayor', seed = 3, place = PLACES[1]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat, seed });
};
const run = (s: GameState, days: number) => {
  const end = s.day + days;
  while (s.day < end && !s.gameOver) {
    s = continueSim({ ...s, pending: undefined, waiting: [] });
  }
  return s;
};

describe('why approval (D04)', () => {
  it('the parts add up to where approval is heading, for a mayor and a council member, after a year', () => {
    for (const seat of ['mayor', 'council'] as const) {
      const s = run(mk(seat, 4, PLACES[3]!.id), 360);
      const w = whyApproval(s);
      const total = w.base + w.drivers.reduce((a, d) => a + d.pts, 0);
      expect(Math.abs(total - w.heading), seat).toBeLessThan(0.11);
      expect(w.drivers.length).toBeGreaterThan(2);
      expect(Math.abs(w.heading - s.stats.approval), seat).toBeLessThan(25);
    }
  });
});

describe('promises (D04)', () => {
  it('a mayor can make up to three, early in the term; a council member none', () => {
    let s = mk();
    expect(pledgeOptions(mk('council'))).toEqual([]);
    const ids = pledgeOptions(s).map((p) => p.id);
    for (const id of ids.slice(0, 3)) s = makePledge(s, id);
    expect(s.pledges).toHaveLength(3);
    expect(pledgeError(s, ids[3]!)).toMatch(/most/);
    const late = { ...mk(), day: 400 };
    expect(pledgeError(late, 'notax')).toMatch(/late/);
  });

  it('raising a tax breaks "no new taxes" at once and costs approval', () => {
    let s = makePledge(mk('mayor', 5, PLACES[3]!.id), 'notax');
    const tax = Object.keys(s.city.settings).find((id) => {
      const l = leverDef(id);
      const v = s.city.settings[id]!;
      return v + 1 < l.options.length && Object.keys(l.options[v + 1]!.set ?? {}).some((k) => k.startsWith('tax'));
    })!;
    expect(tax).toBeDefined();
    const before = s.politics.record.workers;
    s = decree(s, tax, s.city.settings[tax]! + 1);
    expect(s.pledges![0]!.status).toBe('broken');
    expect(s.politics.record.workers).toBeLessThan(before + PLEDGE.broken / 2);
  });

  it('kept or broken, each promise is judged once, when the campaign begins', () => {
    let s = mk('mayor', 6, PLACES[2]!.id);
    s = makePledge(s, 'notax');
    s = makePledge(s, pledgeOptions(s).find((p) => p.kind === 'area')!.id);
    judgePledges(s);
    expect(s.pledges!.find((p) => p.id === 'notax')!.status).toBe('kept');
    expect(s.pledges!.every((p) => p.status)).toBe(true);
    const n = s.inbox.length;
    judgePledges(s);
    expect(s.inbox.length).toBe(n);
  });
});
