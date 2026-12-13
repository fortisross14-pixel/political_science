// Initiatives decided district by district, plans that bundle them into one decision, the
// works that build them, and the record they leave area by area.
import { describe, expect, it } from 'vitest';
import { leverDef, leversOf, parsePlan, planId, zoneId } from '../world/levers';
import { driversOf, finances, outlook, upgradeInitiatives } from '../world/model';
import { placeDef } from '../world/places';
import { support } from '../world/politics';
import type { PlanSpec } from '../world/types';
import { gradeOf } from './card';
import { push } from './core';
import { answerOffer } from './lobby';
import { castVotes, changeError, chooseEventOption, decree, dismissNotice, newGame, propose, signOrVeto, stepDay } from './sim';
import type { GameState } from './types';
import { answerWorks } from './works';

const PLACE = 'port-sterling';
const place = placeDef(PLACE);
const D = place.districts.map((d) => d.id);
const mk = (seed = 4) => {
  const s = newGame({ name: 'Test', party: 'D', placeId: PLACE, districtId: D[0]!, seat: 'mayor', seed });
  return { ...s, stats: { ...s.stats, pc: 100 } };
};
const spec = (s: GameState, base: string, to: number, districts = D, terms: Partial<PlanSpec> = {}): PlanSpec => ({
  base, placeId: PLACE, mode: 0, quality: 1, pace: 1, ...terms,
  steps: districts.map((d) => ({ d, from: s.city.settings[zoneId(base, place, d)] ?? 0, to })),
});
/** Let days pass, vetoing and declining everything; `works` is how trouble on a project is answered. */
function days(s: GameState, n: number, works = 0): GameState {
  const end = s.day + n;
  for (let i = 0; i < n * 6 && s.day < end && !s.gameOver; i++) {
    const p = s.pending;
    if (!p) s = stepDay(s);
    else if (p.kind === 'event') s = chooseEventOption(s, 0);
    else if (p.kind === 'notice') s = dismissNotice(s);
    else if (p.kind === 'offer') s = answerOffer(s, false);
    else if (p.kind === 'sign') s = signOrVeto(s, false);
    else if (p.kind === 'works') s = answerWorks(s, works);
    else if (p.kind === 'meeting') s = castVotes(s, Object.fromEntries(p.uids.map((u) => [u, 'yes' as const])));
    else break;
  }
  return s;
}

describe('initiatives', () => {
  it('are decided district by district, at a level of scope', () => {
    const s = mk();
    const z = leverDef(zoneId('bikeLanes', place, D[0]!));
    expect(z.kind).toBe('initiative');
    expect(z.options.map((o) => o.label)).toEqual(['None', 'Only main streets', 'Main streets and connectors', 'Most streets', 'Most of the grid']);
    expect('bikeLanes' in s.city.settings).toBe(false);
    expect(s.city.settings[z.id]).toBe(0);
    // The first level does the most for the money.
    const m = (k: number) => z.options[k]!.m!.bikes!;
    const c = (k: number) => z.options[k]!.cost!;
    expect(m(1) / c(1)).toBeGreaterThan(m(4) / c(4));
    expect(m(4)).toBeGreaterThan(m(2));
    expect(leversOf(place).filter((l) => l.kind === 'initiative').length).toBeGreaterThan(60);
  });
  it('a plan is one decision: more districts and more scope cost more', () => {
    const s = mk();
    const small = planId(spec(s, 'bikeLanes', 1, D.slice(0, 3)));
    const big = planId(spec(s, 'bikeLanes', 4));
    expect(planId(parsePlan(small))).toBe(small);
    expect(parsePlan(small).steps).toHaveLength(3);
    expect(leverDef(small).name).toMatch(/^Bike lanes: only main streets in /);
    const a = outlook(place, s.city, small, 1);
    const b = outlook(place, s.city, big, 1);
    expect(a.capital).toBeGreaterThan(0);
    expect(b.capital).toBeGreaterThan(4 * a.capital);
    expect(b.dM.bikes!).toBeGreaterThan(a.dM.bikes!);
    expect(a.rate).toBeCloseTo(a.capital / (a.months / 12), 3);
    expect(support(place, s.city, small, 1).people).toBeGreaterThan(0.2);
  });
  it('quality and pace are a trade of money, time and results', () => {
    const s = mk();
    const o = (t: Partial<PlanSpec>) => outlook(place, s.city, planId(spec(s, 'bikeLanes', 2, D.slice(0, 2), t)), 1);
    const std = o({});
    expect(o({ quality: 2 }).capital).toBeGreaterThan(std.capital);
    expect(o({ quality: 2 }).dM.bikes!).toBeGreaterThan(std.dM.bikes!);
    expect(o({ quality: 0 }).capital).toBeLessThan(std.capital);
    const rush = o({ pace: 0 });
    const slow = o({ pace: 2 });
    expect(rush.months).toBeLessThan(std.months);
    expect(slow.months).toBeGreaterThan(std.months);
    // Slower takes less out of each month, and a little more in the end.
    expect(slow.rate).toBeLessThan(std.rate);
    expect(slow.capital).toBeGreaterThan(std.capital);
    expect(rush.capital).toBeGreaterThan(std.capital);
  });
});

describe('works', () => {
  it('are paid from the budget while they last, then the plan is in force', () => {
    const s0 = mk();
    const id = planId(spec(s0, 'bikeLanes', 2, D.slice(0, 3)));
    expect(changeError(s0, id, 1)).toBeUndefined();
    const s1 = decree(s0, id, 1);
    const w = s1.city.works[0]!;
    expect(w.leverId).toBe(id);
    expect(w.rate).toBeGreaterThan(0);
    expect(finances(place, s1.city, driversOf(s1.city)).works).toBeCloseTo(w.rate!, 3);
    expect(s1.city.debt).toBe(s0.city.debt);
    expect(s1.city.settings[zoneId('bikeLanes', place, D[0]!)]).toBe(0);
    // Nothing else for bike lanes until it is done.
    expect(changeError(s1, planId(spec(s1, 'bikeLanes', 1, [D[4]!])), 1)).toMatch(/being built/);
    const s2 = days(s1, w.done - s1.day + 2);
    expect(s2.city.works.some((x) => x.leverId === id)).toBe(false);
    for (const d of D.slice(0, 3)) expect(s2.city.settings[zoneId('bikeLanes', place, d)]).toBe(2);
    expect(s2.city.settings[zoneId('bikeLanes', place, D[4]!)]).toBe(0);
    expect(finances(place, s2.city, driversOf(s2.city)).works).toBe(0);
    expect(s2.inbox.some((m) => m.title.startsWith('Finished: Bike lanes'))).toBe(true);
    expect(driversOf(s2.city).m.bikes).toBeGreaterThan(0);
  });
  it('trouble on a project is settled with money, time or quality', () => {
    const s0 = mk();
    const s1 = structuredClone(decree(s0, planId(spec(s0, 'bikeLanes', 3)), 1));
    const w = s1.city.works[0]!;
    push(s1, { kind: 'works', workId: w.id!, problem: 'cost' });
    const paid = answerWorks(s1, 0);
    expect(paid.city.reserve).toBeLessThan(s1.city.reserve);
    expect(paid.city.works[0]!.done).toBe(w.done);
    const late = answerWorks(s1, 1);
    expect(late.city.works[0]!.done).toBeGreaterThan(w.done);
    expect(late.city.works[0]!.rate!).toBeLessThan(w.rate!);
    const cut = answerWorks(s1, 2);
    expect(cut.city.works[0]!.e!).toBeLessThan(1);
    expect(cut.pending).toBeUndefined();
    // The cheaper version does less once it opens.
    const full = days(paid, w.done - s1.day + 2);
    const less = days(cut, w.done - s1.day + 2);
    expect(driversOf(less.city).m.bikes!).toBeLessThan(driversOf(full.city).m.bikes!);
  });
  it('a bike share launched where there are no lanes flops; with lanes it works', () => {
    const s0 = mk();
    const share = (s: GameState) => planId(spec(s, 'bikeShare', 2, D.slice(0, 2)));
    const bare = decree(s0, share(s0), 1);
    const flop = days(bare, bare.city.works[0]!.done - bare.day + 2);
    expect(flop.inbox.some((m) => m.title.startsWith('A flop'))).toBe(true);
    expect(gradeOf(flop, 'transit').card!.failed).toBe(1);
    // Lanes first, then the bikes.
    const lanes = decree(s0, planId(spec(s0, 'bikeLanes', 2, D.slice(0, 2))), 1);
    const built = days(lanes, lanes.city.works[0]!.done - lanes.day + 2);
    const both = decree({ ...built, stats: { ...built.stats, pc: 100 } }, share(built), 1);
    const good = days(both, both.city.works[0]!.done - both.day + 2);
    expect(good.inbox.some((m) => m.title.startsWith('A flop'))).toBe(false);
    const gain = (s: GameState, before: GameState) => driversOf(s.city).m.bikes! - (driversOf(before.city).m.bikes ?? 0);
    expect(gain(good, built)).toBeGreaterThan(1.5 * gain(flop, s0));
  });
});

describe('your record by area', () => {
  it('starts blank; proposing moves it a little, delivering moves it a lot, and it takes a side', () => {
    const s0 = mk();
    expect(gradeOf(s0, 'transit').letter).toBe('N/A');
    const id = planId(spec(s0, 'bikeLanes', 2, D.slice(0, 3)));
    const proposed = propose(s0, id, 1);
    expect(proposed.proposals.some((p) => p.leverId === id)).toBe(true);
    const g1 = gradeOf(proposed, 'transit');
    expect(g1.letter).not.toBe('N/A');
    expect(g1.lean).toBeLessThan(0);
    const built = decree(s0, id, 1);
    const done = days(built, built.city.works[0]!.done - built.day + 2);
    const g2 = gradeOf(done, 'transit');
    expect(g2.score!).toBeGreaterThan(g1.score!);
    expect(g2.card!.delivered).toBe(1);
    expect(g2.lean).toBeLessThan(g1.lean);
    // The young, who care about transit and lean that way, like it; other areas stay blank.
    expect(done.cardMood!.young).toBeGreaterThan(0);
    expect(done.cardMood!.young).toBeGreaterThan(done.cardMood!.seniors);
    expect(gradeOf(done, 'health').letter).toBe('N/A');
  });
  it('late and cheapened work earns less than work done as promised', () => {
    const s0 = mk();
    const s1 = structuredClone(decree(s0, planId(spec(s0, 'bikeLanes', 3)), 1));
    const w = s1.city.works[0]!;
    push(s1, { kind: 'works', workId: w.id!, problem: 'delay' });
    const onTime = days(answerWorks(s1, 0), w.done - s1.day + 2);
    const late = days(answerWorks(s1, 1), w.done - s1.day + 200);
    expect(gradeOf(late, 'transit').card!.late).toBe(1);
    expect(gradeOf(late, 'transit').card!.pts).toBeLessThan(gradeOf(onTime, 'transit').card!.pts);
  });
});

describe('older saves', () => {
  it('a program that ran everywhere becomes the full level in every district', () => {
    const s = mk();
    const city = structuredClone(s.city);
    for (const d of D) delete city.settings[zoneId('footPatrols', place, d)];
    city.settings.footPatrols = 1;
    city.settings[zoneId('tutoring', place, D[1]!)] = 1;
    city.settings.tutoring = 0;
    upgradeInitiatives(place, city);
    expect('footPatrols' in city.settings).toBe(false);
    for (const d of D) expect(city.settings[zoneId('footPatrols', place, d)]).toBe(4);
    expect(city.settings[zoneId('tutoring', place, D[1]!)]).toBe(4);
    expect(city.settings[zoneId('tutoring', place, D[0]!)]).toBe(0);
  });
});
