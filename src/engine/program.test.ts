import { describe, expect, it } from 'vitest';
import { placeDef } from '../world/places';
import { dayOf } from './calendar';
import { botRun, BOTS, campaignPlay } from './bots';
import { STARTER_TOWNS } from './unlocks';
import { beginProgram, itemVerdict, judgeProgram, noteActed, platformError, PROGRAM, setPlatform } from './program';
import { actionError, changeError, continueSim, newGame, resignError, resignToRun } from './sim';
import { deliveryFactor, WORKS } from './works';
import type { GameState } from './types';
import type { City } from '../world/types';

const candidate = (town: string, seed: number) => {
  const p = placeDef(town);
  return newGame({ name: 'C', party: seed % 2 ? 'D' : 'R', placeId: town, districtId: p.districts[seed % p.districts.length]!.id, seat: 'council', seed, candidate: true });
};

describe('a career that starts on the trail', () => {
  it('starts with no office and a race for an open seat', () => {
    const s = candidate('maple-hollow', 3);
    expect(s.candidate).toBeDefined();
    expect(s.race?.office).toBe('council');
    expect(s.race!.electionDay - s.day).toBeGreaterThan(100);
    expect(s.race!.electionDay - s.day).toBeLessThan(160);
    // Nothing to vote on, sponsor or file while you hold no office.
    expect(changeError(s, 'policing', 2)).toBe('You hold no office');
    expect(actionError(s, 'sponsor')).toBe('You hold no office');
    expect(actionError(s, 'office-hours')).toBe('You hold no office');
    expect(actionError(s, 'rally')).toBeUndefined();
  });

  it('ends in a seat or in defeat, never in limbo; campaigning wins more often than not', () => {
    let won = 0;
    let n = 0;
    for (const town of STARTER_TOWNS) for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s0 = candidate(town, seed);
      const { s } = botRun(s0, { ...BOTS.sensible, play: campaignPlay }, (st) => !st.candidate || st.day > s0.race!.electionDay + 3);
      n++;
      if (s.gameOver) {
        expect(s.lostBy).toBe('election');
        continue;
      }
      expect(s.candidate).toBeUndefined();
      expect(s.seat).toBe('council');
      // Your district's old member is gone: you hold the seat.
      const d = placeDef(town).districts.find((x) => x.id === s.player.districtId)!;
      if (!d.seats) expect(s.members.some((m) => m.districtId === s.player.districtId)).toBe(false);
      won++;
    }
    expect(won / n).toBeGreaterThan(0.45);
    expect(won / n).toBeLessThan(0.95);
  }, 120000);

  it('a candidate who does nothing usually loses', () => {
    let won = 0;
    for (const town of STARTER_TOWNS) for (const seed of [1, 2, 3, 4]) {
      const s0 = candidate(town, seed);
      const { s } = botRun(s0, { ...BOTS.idle }, (st) => !st.candidate || st.day > s0.race!.electionDay + 3);
      if (!s.gameOver) won++;
    }
    expect(won / 20).toBeLessThan(0.5);
  }, 120000);
});

describe('resigning to run full time', () => {
  const mayor = (seed: number) => newGame({ name: 'M', party: 'D', placeId: 'maple-hollow', districtId: placeDef('maple-hollow').districts[0]!.id, seat: 'mayor', seed, startDay: dayOf(2030, 0, 1) });

  it('leaves the office behind and runs with nothing to fall back on', () => {
    let s = mayor(5);
    expect(resignError(s)).toBeUndefined();
    s = resignToRun(s);
    expect(s.candidate?.resigned).toMatch(/of Maple Hollow/);
    expect(s.race?.placeId).toBe(s.career.target);
    expect(s.career.record.length).toBe(1);
    expect(changeError(s, 'policing', 2)).toBe('You hold no office');
    // Nothing lands on your desk while you hold no office.
    for (let i = 0; i < 200 && !s.gameOver && s.candidate; i++) {
      if (s.pending) {
        expect(['sign', 'meeting', 'works'].includes(s.pending.kind)).toBe(false);
        s = { ...s, pending: undefined };
      }
      s = continueSim(s);
    }
    expect(s.day).toBeGreaterThan(dayOf(2030, 0, 1) + 30);
  }, 60000);

  it('a win carries you into the new office; a loss ends the career', () => {
    let outcomes = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const play = (st: GameState) => (st.race && !st.candidate && !resignError(st) ? resignToRun(st) : campaignPlay(st));
      const { s } = botRun(mayor(seed), { ...BOTS.sensible, run: true, play }, (st) => st.career.history.length > 0 && !st.career.elect && !st.pending, 20000);
      if (s.gameOver) expect(s.gameOver).toMatch(/gave up your office/);
      else {
        expect(s.candidate).toBeUndefined();
        expect(s.career.history[0]!.result).toBe('won');
      }
      outcomes++;
    }
    expect(outcomes).toBe(6);
  }, 300000);
});

describe('the platform', () => {
  it('core and secondary items, with limits', () => {
    const s = candidate('pine-notch', 2);
    expect(platformError(s, [], [])).toBeTruthy();
    expect(platformError(s, ['housing', 'safety', 'transit'], [])).toMatch(/At most/);
    expect(platformError(s, ['housing'], ['housing'])).toBeTruthy();
    const t = setPlatform(s, ['housing', 'safety'], ['parks']);
    expect(t.platform?.core).toEqual(['housing', 'safety']);
    expect(t.program).toBeUndefined();
  });

  it('is judged on acting and on results: core harder than secondary, doing nothing while it worsens worst', () => {
    const v = (w: 'core' | 'second', acted: boolean, o: 'up' | 'flat' | 'down') => itemVerdict(w, acted, o);
    expect(v('core', true, 'up')).toBeGreaterThan(v('core', false, 'up'));
    expect(v('core', false, 'up')).toBeGreaterThan(0);
    expect(v('core', true, 'down')).toBeLessThan(0);
    expect(v('core', false, 'down')).toBeLessThan(v('core', true, 'down'));
    expect(v('core', false, 'flat')).toBeLessThan(0);
    for (const a of [true, false]) for (const o of ['up', 'flat', 'down'] as const) expect(Math.abs(v('second', a, o))).toBeLessThan(Math.abs(v('core', a, o)) + 1e-9);
  });

  it('a program carries the record it says it does', () => {
    let s = newGame({ name: 'M', party: 'D', placeId: 'oakmont', districtId: 'riverside', seat: 'mayor', seed: 4 });
    s = setPlatform(s, ['safety'], ['parks']);
    expect(s.program?.core).toEqual(['safety']);
    const t = structuredClone(s);
    noteActed(t, 'safety');
    expect(t.program!.acted.safety).toBe(1);
    noteActed(t, 'taxes');
    expect(t.program!.acted.taxes).toBeUndefined();
    const before = t.politics.record.workers;
    judgeProgram(t);
    // Acted on safety (flat: +0.5) and nothing on parks (flat: -0.75).
    expect(t.politics.record.workers - before).toBeCloseTo(PROGRAM.verdict.core.acted.flat + PROGRAM.verdict.second.idle.flat, 5);
    expect(t.program!.judged).toBe(true);
    // Judged once.
    const r = t.politics.record.workers;
    judgeProgram(t);
    expect(t.politics.record.workers).toBe(r);
    beginProgram(t, undefined);
    expect(t.program!.judged).toBe(true);
  });
});

describe('works against their plan', () => {
  const w = (o: Partial<City['works'][number]>): City['works'][number] => ({ leverId: 'x', to: 1, start: 0, done: 360, due0: 360, cost0: 1000, e: 1, rate: 1000, ...o });

  it('late, over budget or smaller means less credit, but never none', () => {
    const base = deliveryFactor(w({})).k;
    expect(base).toBeCloseTo(1, 5);
    const late = deliveryFactor(w({ done: 480 })).k;
    const lateOver = deliveryFactor(w({ done: 480, extra: 300 })).k;
    const all = deliveryFactor(w({ done: 480, extra: 300, e: 0.8 })).k;
    expect(late).toBeLessThan(base);
    expect(lateOver).toBeLessThan(late);
    expect(all).toBeLessThan(lateOver);
    const worst = deliveryFactor(w({ done: 5000, extra: 99999, e: 0.1 })).k;
    expect(worst).toBeGreaterThanOrEqual(WORKS.floor);
    expect(worst).toBeLessThan(0.3);
    expect(deliveryFactor(w({ done: 300 })).k).toBeGreaterThan(1);
    expect(deliveryFactor(w({ done: 300, extra: -500 })).k).toBeLessThanOrEqual(1 + WORKS.bonus + 1e-9);
  });

  it('a project under way meets trouble and good surprises, and keeps its plan', () => {
    let good = 0;
    let bad = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      let s = newGame({ name: 'M', party: 'D', placeId: 'oakmont', districtId: 'riverside', seat: 'mayor', seed });
      s.city.works.push({ id: 999, leverId: s.city.works[0]?.leverId ?? 'policing', to: 1, start: s.day, done: s.day + 720, rate: 2000, e: 1, due0: s.day + 720, cost0: 4000 });
      const { s: e } = botRun(s, BOTS.idle, (st) => st.day > s.day + 600);
      s = e;
      good += s.inbox.filter((m) => /nice surprise/.test(m.title)).length;
      bad += s.inbox.filter((m) => /Trouble|You paid to keep it|Delayed|Scaled back/.test(m.title)).length;
    }
    expect(good).toBeGreaterThan(0);
    expect(bad).toBeGreaterThan(0);
  }, 120000);
});
