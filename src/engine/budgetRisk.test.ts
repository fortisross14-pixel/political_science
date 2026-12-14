import { describe, expect, it } from 'vitest';
import { PLACES } from '../world/places';
import { measuresOf } from '../world/levers';
import { costlyPieces, costRange, proposalRange, settleCosts, budgetTick } from './budgetRisk';
import { makeRng } from './rng';
import { newGame, whip } from './sim';
import { finances, driversOf, touch } from '../world/model';
import type { GameState, Proposal } from './types';

const city = PLACES.find((p) => p.pop >= 100000)!;
const mayor = (): GameState => newGame({ name: 'T', party: 'D', placeId: city.id, districtId: city.districts[0]!.id, seat: 'mayor', seed: 5 });

/** A change that costs money to run: a measure moved to a dearer setting. */
function costly(s: GameState) {
  for (const l of measuresOf(city)) {
    if (l.design || l.months || l.base || l.plan || l.zoned || l.fund) continue;
    const from = s.city.settings[l.id] ?? l.def;
    const to = l.options.findIndex((o, i) => i !== from && (o.cost ?? 0) - (l.options[from]!.cost ?? 0) >= 1 && !(o.rev ?? 0));
    if (to >= 0) return { leverId: l.id, from, to };
  }
  throw new Error('no costly measure');
}

const pending = (s: GameState, k: { leverId: string; from: number; to: number }): Proposal => ({
  uid: 999, leverId: k.leverId, from: k.from, to: k.to, sponsor: 'player', introduced: s.day, voteDay: s.day + 30, status: 'pending',
  lobby: {}, noise: {}, clauses: [{ leverId: k.leverId, from: k.from, to: k.to }],
});

describe('what a measure costs', () => {
  it('is a range that leans toward costing more', () => {
    const s = mayor();
    const k = costly(s);
    const r = costRange(s, k.leverId, k.to);
    expect(r.year).toBeLessThan(0);
    // Costs are negative: the high end spends more than the estimate, the low end less.
    expect(r.yearHigh).toBeLessThan(r.year);
    expect(r.yearLow).toBeGreaterThan(r.year);
    expect(Math.abs(r.yearHigh - r.year)).toBeGreaterThan(Math.abs(r.yearLow - r.year));
  });

  it('gets revised while a bill is studied, at most twice, and members feel a rise', () => {
    const s = mayor();
    const p = pending(s, costly(s));
    s.proposals.push(p);
    const before = whip(s, p).expectedYes;
    const rng = makeRng(1);
    for (let i = 0; i < 400; i++) budgetTick(s, rng);
    expect(p.revisions).toBe(2);
    expect(p.costX).not.toBe(1);
    expect(proposalRange(s, p).year).toBeCloseTo(costRange(s, p.leverId, p.to).year * p.costX!, 5);
    const up = { ...p, costX: 1.3 };
    expect(whip(s, up).expectedYes).toBeLessThan(before);
    const down = { ...p, costX: 0.8 };
    expect(whip(s, down).expectedYes).toBeGreaterThan(before);
  });

  it('can run over once it is law, and the budget pays for it', () => {
    let overs = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = mayor();
      const k = costly(s);
      const p = pending(s, k);
      // What it costs to run now, with the bill in force.
      const run = () => -finances(city, s.city, driversOf(s.city)).balance;
      // Which pieces cost is read before the bill is in force (it is the change that costs).
      const pieces = costlyPieces(s, p);
      expect(pieces).toEqual([k.leverId]);
      s.city.settings[k.leverId] = k.to;
      touch(s.city);
      settleCosts(s, p, makeRng(seed), pieces);
      if (!s.overruns?.length) continue;
      overs++;
      const o = s.overruns[0]!;
      const was = run();
      s.day = o.day;
      budgetTick(s, makeRng(seed));
      expect(s.overruns.length).toBe(0);
      expect(s.city.terms?.[o.key]?.c).toBeCloseTo(1 + o.x, 5);
      if (o.x > 0) expect(run()).toBeGreaterThan(was);
      else expect(run()).toBeLessThan(was);
      expect(s.inbox.some((m) => /budget/.test(m.title))).toBe(true);
    }
    // Two chances in five each time.
    expect(overs).toBeGreaterThanOrEqual(4);
    expect(overs).toBeLessThanOrEqual(14);
  });
});
