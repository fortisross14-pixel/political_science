import { describe, expect, it } from 'vitest';
import { PLACES } from '../world/places';
import { changeId, compileDesign, decodeDesign, defaultDesign, designNow, designSummary, encodeDesign, OFF } from '../world/designs';
import { leverDef } from '../world/levers';
import { driversOf } from '../world/model';
import { councilForecast, possibleMoves, support } from '../world/politics';
import { changeError, decree, newGame, propose, stepDay } from './sim';
import type { DesignValue } from '../world/types';

const city = PLACES.find((p) => p.pop >= 100000)!;
const game = (seed = 5) => ({ ...newGame({ name: 'Test', party: 'D', placeId: city.id, districtId: city.districts[0]!.id, seat: 'mayor', seed }), stats: { ...newGame({ name: 'Test', party: 'D', placeId: city.id, districtId: city.districts[0]!.id, seat: 'mayor', seed }).stats, pc: 100 } });
const tax = leverDef('hotelTax');
/** Hotel tax: where (district indices), rate, what is taxed. */
const hotel = (where: number[], rate: number, stays: number[]): string => encodeDesign(tax, [where, rate, stays] as DesignValue[]);

describe('designed measures', () => {
  it('round-trips a design and writes it in plain words', () => {
    const s = hotel([0, 2], 1.5, [0, 1]);
    expect(decodeDesign(tax, s)).toEqual([[0, 2], 1.5, [0, 1]]);
    expect(designSummary(tax, s, city)).toBe(`${city.districts[0]!.name} and ${city.districts[2]!.name} · 1.5% · hotels and short-term rentals`);
    expect(designSummary(tax, OFF, city)).toBe('No');
  });

  it('the default design does what the measure says', () => {
    const c = compileDesign(tax, defaultDesign(tax), city).o;
    expect(c.rev).toBeCloseTo(12, 5);
    expect(c.stake?.hospitality).toBeCloseTo(-4, 5);
  });

  it('a heavier tax raises more, and is resisted more than in proportion', () => {
    const light = compileDesign(tax, [[], 1.5, [0, 1, 2, 3]], city).o;
    const heavy = compileDesign(tax, [[], 6, [0, 1, 2, 3]], city).o;
    expect(heavy.rev! / light.rev!).toBeCloseTo(4, 5);
    expect(heavy.stake!.hospitality! / light.stake!.hospitality!).toBeGreaterThan(4);
  });

  it('a small tax in a few districts wins more support than a big one everywhere', () => {
    const s = game();
    const small = changeId('hotelTax', city.id, OFF, hotel([city.districts.length - 1], 1, [0]));
    const big = changeId('hotelTax', city.id, OFF, hotel([], 8, [0, 1, 2, 3]));
    const fs = councilForecast(s, { leverId: small, to: 1, sponsor: 'player' });
    const fb = councilForecast(s, { leverId: big, to: 1, sponsor: 'player' });
    expect(fs.expectedYes).toBeGreaterThan(fb.expectedYes);
    expect(support(city, s.city, small, 1).views.business).toBeGreaterThan(support(city, s.city, big, 1).views.business);
  });

  it('a decreed design takes effect; the next change starts from it', () => {
    const s0 = game();
    const to = hotel([0, 1], 2, [0, 1]);
    const id = changeId('hotelTax', city.id, OFF, to);
    expect(changeError(s0, id, 1)).toBeUndefined();
    const rev0 = driversOf(s0.city).rev;
    const s1 = decree(s0, id, 1);
    expect(designNow(tax, s1.city.settings, s1.city.designs)).toBe(to);
    expect(driversOf(s1.city).rev).toBeGreaterThan(rev0);
    // The old proposal no longer applies; a new one from the design in force does.
    expect(changeError(s1, id, 1)).toBeDefined();
    const next = changeId('hotelTax', city.id, to, hotel([0, 1], 1, [0]));
    expect(changeError({ ...s1, stats: { ...s1.stats, pc: 100 } }, next, 1)).toBeUndefined();
    const s2 = decree({ ...s1, stats: { ...s1.stats, pc: 100 } }, next, 1);
    expect(designNow(tax, s2.city.settings, s2.city.designs)).toBe(hotel([0, 1], 1, [0]));
  });

  it('a design that needs setting up opens when it is ready', () => {
    let s = decree(game(), changeId('bodyCams', city.id, OFF, encodeDesign(leverDef('bodyCams'), [50, [], 1, 2])), 1);
    expect(s.city.settings.bodyCams ?? 0).toBe(0);
    for (let i = 0; i < 70 && !(s.city.settings.bodyCams ?? 0); i++) s = stepDay({ ...s, pending: undefined });
    expect(s.city.settings.bodyCams).toBe(1);
  });

  it('others propose changes to a design in force, and a proposal goes to a vote', () => {
    const s0 = game();
    const on = decree(s0, changeId('hotelTax', city.id, OFF, hotel([], 3, [0, 1, 2, 3])), 1);
    const moves = possibleMoves(on).filter((m) => m.leverId.includes('hotelTax'));
    expect(moves.length).toBeGreaterThan(2);
    for (const m of moves) expect(() => support(city, on.city, m.leverId, m.to)).not.toThrow();
    const s1 = propose({ ...on, stats: { ...on.stats, pc: 100 } }, moves[0]!.leverId, 1);
    expect(s1.proposals.some((p) => p.leverId === moves[0]!.leverId && p.status === 'pending')).toBe(true);
  });
});
