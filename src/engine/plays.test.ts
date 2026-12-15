import { describe, expect, it } from 'vitest';
import { placeDef } from '../world/places';
import { botRun, BOTS } from './bots';
import { answerDebate, debateToday, HOMES, inviteDebates, MEDIA, playArrows, playCost, playForecast, playRuleError, type PlayDesign } from './plays';
import { programAreas, setPlatform } from './program';
import { actionError, bookPlay, cancelAction, newGame } from './sim';
import type { GameState } from './types';

const cand = (seed = 1): GameState => {
  const p = placeDef('maple-hollow');
  let s = newGame({ name: 'C', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'council', seed, candidate: true });
  const a = programAreas(s.race!.placeId);
  s = setPlatform(s, [a[0]!.id], [a[1]!.id]);
  s.stats.funds = 20000;
  return s;
};
const ad = (over: Partial<Extract<PlayDesign, { kind: 'ad' }>> = {}): PlayDesign => ({ kind: 'ad', media: ['online'], topic: 'self', budget: 2, districts: [], weeks: 1, ...over });

describe('designed campaign moves', () => {
  it('the price follows the design: more media, a bigger budget and longer runs cost more', () => {
    const s = cand();
    const base = playCost(s, ad()).funds;
    expect(playCost(s, ad({ media: ['online', 'tv'] })).funds).toBeGreaterThan(base);
    expect(playCost(s, ad({ budget: 3 })).funds).toBe(2 * base);
    expect(playCost(s, ad({ budget: 1 })).funds).toBe(base / 2);
    expect(playCost(s, ad({ weeks: 4 })).funds).toBe(4 * base);
    expect(playCost(s, ad({ media: ['tv'] })).funds).toBeGreaterThan(playCost(s, ad({ media: ['social'] })).funds);
  });

  it('a booking takes the design price, and cancelling gives it back', () => {
    const s = cand();
    const d = ad({ media: ['tv', 'radio'], weeks: 2 });
    const b = bookPlay(s, d);
    expect(b.stats.funds).toBe(s.stats.funds - playCost(s, d).funds);
    expect(b.schedule.at(-1)!.play).toEqual(d);
    expect(cancelAction(b, b.schedule.length - 1).stats.funds).toBe(s.stats.funds);
  });

  it('rules: door-knocking yourself only out of office; volunteers needed; an empty media list is refused', () => {
    const s = cand();
    expect(playRuleError(s, ad({ media: [] }))).toBeTruthy();
    expect(playRuleError(s, { kind: 'doors', districts: [], homes: 1000, pitch: 'self', who: 'you' })).toBeUndefined();
    const inOffice = { ...s, candidate: undefined } as GameState;
    expect(playRuleError(inOffice, { kind: 'doors', districts: [], homes: 1000, pitch: 'self', who: 'you' })).toMatch(/no office/);
    const v = { ...s, race: { ...s.race!, volunteers: HOMES[1000].vol - 1 } };
    expect(playRuleError(v, { kind: 'doors', districts: [], homes: 1000, pitch: 'self', who: 'volunteers' })).toMatch(/volunteers/);
    expect(playRuleError(s, { kind: 'gotv', districts: [], effort: 1 })).toMatch(/last/);
    expect(actionError(s, 'tv-ad', undefined, ad({ media: ['tv'], budget: 3, weeks: 2 }))).toBeUndefined();
    expect(actionError({ ...s, stats: { ...s.stats, funds: 10 } }, 'tv-ad', undefined, ad())).toMatch(/money/);
  });

  it('arrows before; after an ad finishes, a message with the exact points', () => {
    const s = cand();
    const d = ad({ media: ['tv'], weeks: 1 });
    const f = playForecast(s, d);
    expect(Object.keys(f)).toEqual(s.race!.districts);
    expect(playArrows(Object.values(f)[0]!)).toBeGreaterThan(0);
    // Forecasting changes nothing.
    expect(playForecast(s, d)).toEqual(f);
    const b = bookPlay(s, d);
    const { s: e } = botRun(b, BOTS.idle, (st) => st.day > s.day + 10);
    const m = e.inbox.find((x) => x.title === 'Your ads: how they landed');
    expect(m).toBeTruthy();
    expect(m!.body).toMatch(/[+-]\d+\.\d/);
  });

  it('an attack ad lowers the opponent and costs integrity', () => {
    const s = cand();
    const rival = s.race!.candidates.find((c) => !c.player)!;
    const w = s.race!.districts[0]!;
    const b = bookPlay(s, ad({ topic: 'attack', media: ['tv'], weeks: 1 }));
    const { s: e } = botRun(b, BOTS.idle, (st) => st.day > s.day + 10);
    expect(e.stats.integrity).toBeLessThan(s.stats.integrity);
    expect(e.race!.candidates.find((c) => c.id === rival.id)!.fav[w]!).toBeLessThan((rival.fav[w] ?? 0) + 0.02);
  });

  it('each medium reaches its own people: TV and social media do not land the same everywhere', () => {
    const p = placeDef('oakmont');
    const s0 = newGame({ name: 'C', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'mayor', seed: 3 });
    // A mayor's race across every district.
    const s = { ...s0, race: { office: 'mayor' as const, placeId: p.id, districts: p.districts.map((d) => d.id), electionDay: s0.day + 60, candidates: [{ id: 'you', name: 'You', party: 'D' as const, lean: -0.4, player: true, rec: {}, fav: {}, funds: 0, blurb: '' }, { id: 'x', name: 'X', party: 'R' as const, lean: 0.4, rec: {}, fav: {}, funds: 0, blurb: '' }], polls: [], tokens: 2, log: [] } } as GameState;
    const tv = playForecast(s, ad({ media: ['tv'] }));
    const so = playForecast(s, ad({ media: ['social'] }));
    const ratio = p.districts.map((d) => (so[d.id] ?? 0) / Math.max(1e-6, tv[d.id] ?? 0));
    expect(Math.max(...ratio) / Math.min(...ratio)).toBeGreaterThan(1.05);
    expect(MEDIA.social.local && !MEDIA.tv.local).toBe(true);
  });
});

describe('debates', () => {
  const mayorRace = () => {
    const p = placeDef('oakmont');
    let s = newGame({ name: 'C', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'mayor', seed: 4 });
    s = { ...s, race: { office: 'mayor', placeId: p.id, districts: p.districts.map((d) => d.id), electionDay: s.day + 70, debateDay: s.day + 50, candidates: [{ id: 'you', name: 'You', party: 'D', lean: -0.4, player: true, rec: {}, fav: {}, funds: 0, blurb: '' }, { id: 'x', name: 'X', party: 'R', lean: 0.4, rec: {}, fav: {}, funds: 0, blurb: '' }], polls: [], tokens: 2, log: [] } };
    inviteDebates(s, s.race!);
    return s;
  };

  it('a race brings several invitations, the televised one weighing most', () => {
    const s = mayorRace();
    expect(s.race!.debates!.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...s.race!.debates!.map((x) => x.weight))).toBe(1);
  });

  it('accepted: you are on stage with your preparation; declined: an empty chair helps the others', () => {
    const s = answerDebate(answerDebate(mayorRace(), 0, false), 1, true);
    expect(s.race!.debates![0]!.status).toBe('declined');
    const prep = bookPlay(s, { kind: 'prep' });
    expect(prep.schedule.length).toBe(s.schedule.length + 1);
    const t = structuredClone(s);
    t.day = t.race!.debates![0]!.day;
    const rec = t.race!.candidates[1]!.rec[t.race!.districts[0]!] ?? 0;
    expect(debateToday(t)).toBe(false);
    expect(t.race!.candidates[1]!.rec[t.race!.districts[0]!]!).toBeGreaterThan(rec);
    t.day = t.race!.debates![1]!.day;
    t.race!.prep = 2;
    expect(debateToday(t)).toBe(true);
    expect(t.race!.debateNow).toEqual({ weight: t.race!.debates![1]!.weight, prep: 2 });
    expect(t.race!.prep).toBe(0);
  });
});

describe('opponents', () => {
  it('start with their own endorsements and volunteers', () => {
    const s = cand(7);
    const r = s.race!.candidates.filter((c) => !c.player);
    expect(r.every((c) => (c.volunteers ?? 0) > 0)).toBe(true);
    expect(r.some((c) => (c.backers?.length ?? 0) > 0)).toBe(true);
  });
});
