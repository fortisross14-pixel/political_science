import { describe, it, expect } from 'vitest';
import { PLACES } from '../world/places';
import { planWeek } from './delegate';
import { newGame, scheduleAction, stepDay, cancelAction } from './sim';
import { earnSpotlight, opportunity, progress, takeOpportunity } from './spotlight';
import type { Mode } from './modes';

function start(mode: Mode = 'standard', candidate = false) {
  const p = PLACES[0]!;
  return newGame({ name: 'Sam', party: 'D', districtId: p.districts[0]!.id, placeId: p.id, seed: 9, seat: 'council', mode, candidate });
}

describe('spotlight', () => {
  it('counts finished activity types, never cancelled or duplicate bookings', () => {
    let s = start('relaxed');
    s = scheduleAction(s, 'office-hours');
    expect(progress(cancelAction(s, 0)).earned).toEqual([]);
    s = scheduleAction(s, 'office-hours');
    s = stepDay(s);
    expect(progress(s).earned).toEqual(['field']);
    expect(opportunity(s)).toBeUndefined();
    s = stepDay(scheduleAction(s, 'coffee', { memberId: s.members[0]!.id }));
    expect(opportunity(s)).toBeDefined();
  });
  it('ties difficulty to variety and respects the energy budget', () => {
    for (const mode of ['relaxed','standard','expert'] as const) {
      const s = start(mode);
      const r = planWeek(s, 'mix');
      expect(r.booked).toHaveLength(progress(s).goal);
      expect(progress(r.state).earned).toHaveLength(0);
      s.stats.energy = 0;
      expect(planWeek(s, 'mix').booked.length).toBeLessThan(r.booked.length);
    }
  });
  it('requires energy, spends once, unlocks the summit and cools down', () => {
    const s = start();
    for (const a of ['coffee','passed','office-hours']) earnSpotlight(s,a);
    expect(takeOpportunity(s, 'summit')).toBe(s);
    const tired = structuredClone(s);
    tired.stats.energy = 2;
    expect(takeOpportunity(tired, 'public')).toBe(tired);
    const result = takeOpportunity(s, 'public');
    expect(result.stats.approval).toBeGreaterThan(s.stats.approval);
    expect(takeOpportunity(result, 'public')).toBe(result);
    earnSpotlight(result,'passed');
    expect(progress(result).earned).toEqual([]);
    result.day += 30;
    for (const a of ['press','coffee','passed']) earnSpotlight(result,a);
    expect(takeOpportunity(result,'summit').stats.pc).toBe(result.stats.pc + 8);
  });
  it('turns a campaign invitation into active volunteers', () => {
    const s = start('relaxed',true);
    earnSpotlight(s,'rally');
    earnSpotlight(s,'fundraiser');
    expect(takeOpportunity(s,'organize').race!.volunteers).toBe((s.race!.volunteers ?? 0) + 12);
  });
});

it('gives exhausted players a recovery boost outside Expert', () => {
  for (const mode of ['standard','expert'] as const) {
    const s = start(mode);
    s.stats.energy = 10;
    let next = scheduleAction(s, 'rest');
    for (let day = 0; day < 3; day++) next = stepDay(next);
    expect(next.stats.energy).toBe(mode === 'expert' ? 45 : 55);
  }
});

it('prices shortcuts, guards exclusive choices and avoids a repeat invitation', () => {
  const s = start('relaxed');
  earnSpotlight(s,'press');
  earnSpotlight(s,'coffee');
  s.spotlight!.invitation = 0;
  expect(takeOpportunity(s, 'disclose')).toBe(s);
  const funded = takeOpportunity(s, 'sponsor');
  expect(funded.stats.funds).toBe(s.stats.funds + 1800);
  expect(funded.stats.integrity).toBe(s.stats.integrity - 4);
  funded.day += 30;
  funded.seed = 6;
  earnSpotlight(funded,'press');
  earnSpotlight(funded,'coffee');
  expect(funded.spotlight!.invitation).not.toBe(0);
  const open = takeOpportunity(funded, 'disclose');
  expect(open.stats.integrity).toBe(s.stats.integrity);
  expect(open.stats.pc).toBe(s.stats.pc - 6);
});
