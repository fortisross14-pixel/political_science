import { describe, expect, it } from 'vitest';
import { IDEAS, POOL, billDef } from '../data/bills';
import { DEPTS } from '../data/cityhall';
import { eventDef } from '../data/events';
import { WARDS } from '../data/watertown';
import { chooseDebate, nightAdvance } from './campaign';
import { appoint, cityView, competenceRange, finances, signOrVeto, submitBudget, takeOffice } from './mayor';
import { castVotes, chooseEventOption, continueSim, newGame, scheduleAction } from './sim';
import type { DeptId, GameState } from './types';

type Style = 'steady' | 'austerity' | 'idle';

export function mayorGame(seed: number): GameState {
  const s = newGame('Mayor Bot', 'D', 'mill', seed);
  return takeOffice({ ...s, career: { ...s.career, chapterDone: 'Mayor of Watertown' } });
}

function mayorBot(s: GameState, style: Style): GameState {
  const p = s.pending;
  if (p?.kind === 'mayor-budget') {
    const funding = Object.fromEntries(DEPTS.map((d) => [d.id, style === 'austerity' ? d.need * 0.8 : d.need])) as Record<DeptId, number>;
    const bal = finances(s).balance;
    const tax = s.cityHall!.taxRate + (style === 'austerity' ? -1 : bal < -300 ? 0.5 : bal > 1500 ? -0.5 : 0);
    return submitBudget(s, funding, tax);
  }
  if (p?.kind === 'sign') {
    const b = s.bills.find((x) => x.uid === p.billUid)!;
    return signOrVeto(s, style === 'idle' ? true : cityView(s, billDef(b.defId).positions) >= 0);
  }
  if (p?.kind === 'meeting') return castVotes(s, {});
  if (p?.kind === 'event') {
    if (style === 'idle') return chooseEventOption(s, 1 < eventDef(p.eventId).options.length ? 1 : 0);
    // Steady: the first option, unless it costs more than the reserve can take.
    const opts = eventDef(p.eventId).options;
    const i = (opts[0]!.effects.cityCost ?? 0) > 250 && s.city.reserve < 2500 ? 1 : 0;
    return chooseEventOption(s, Math.min(i, opts.length - 1));
  }
  if (p?.kind === 'debate') return chooseDebate(s, 1);
  if (p?.kind === 'night') return nightAdvance(s);
  if (p) throw new Error(`unhandled ${p.kind}`);
  if (!s.action && style !== 'idle') {
    if (s.stats.energy < 40) return scheduleAction(s, 'rest');
    if (s.race) return continueSim(scheduleAction(s, 'rally', { wardId: WARDS[s.day % 7]!.id }));
    // Replace weak or missing department heads with the most promising candidate.
    if (style === 'steady' && s.stats.pc >= 10) {
      for (const d of DEPTS) {
        const head = s.cityHall!.depts[d.id].head;
        if (head && head.competence > 2) continue;
        const best = [...s.cityHall!.candidates[d.id]].sort((a, b) => competenceRange(b)[1] - competenceRange(a)[1])[0]!;
        return appoint(s, d.id, best.id);
      }
    }
    const liked = [...POOL, ...IDEAS].find((b) => cityView(s, b.positions) > 0.3 && !s.laws.some((l) => l.defId === b.id) && !s.bills.some((x) => x.defId === b.id && x.status === 'committee'));
    if (liked && s.stats.pc >= 30) return continueSim(scheduleAction(s, 'propose', { ideaId: liked.id }));
    return continueSim(scheduleAction(s, s.day % 2 ? 'press-conf' : 'town-hall', { wardId: WARDS[s.day % 7]!.id }));
  }
  return continueSim(s);
}

export function playMayorTerm(style: Style, seed: number) {
  let s = mayorGame(seed);
  const startTerm = s.term.number;
  for (let i = 0; i < 8000 && s.term.number === startTerm && !s.gameOver; i++) s = mayorBot(s, style);
  return s;
}

describe('mayor', () => {
  it('takes office with five departments and a balanced-ish budget', () => {
    const s = mayorGame(1);
    expect(s.career.office).toBe('mayor');
    expect(Object.keys(s.cityHall!.depts)).toHaveLength(5);
    expect(s.members).toHaveLength(7);
    expect(Math.abs(finances(s).balance)).toBeLessThan(1500);
  });

  it('runs a whole term: budgets, signing, re-election', () => {
    const s = playMayorTerm('steady', 3);
    expect(s.career.history.some((h) => h.office === 'mayor' && h.year === 2031)).toBe(true);
    expect(s.bills.filter((b) => b.defId === 'city-budget').length).toBeGreaterThanOrEqual(3);
  });

  it('rewards running the city well over starving it or coasting', () => {
    const out: Record<Style, { approval: number; won: number; reserve: number; roads: number }> = {} as never;
    for (const style of ['steady', 'austerity', 'idle'] as Style[]) {
      const runs = [1, 2, 3, 4, 5, 6].map((seed) => playMayorTerm(style, seed));
      out[style] = {
        approval: runs.reduce((a, s) => a + s.stats.approval, 0) / runs.length,
        won: runs.filter((s) => !s.gameOver).length / runs.length,
        reserve: runs.reduce((a, s) => a + s.city.reserve, 0) / runs.length,
        roads: runs.reduce((a, s) => a + s.city.indicators.roads, 0) / runs.length,
      };
    }
    console.log(out);
    expect(out.steady.approval).toBeGreaterThan(out.austerity.approval + 3);
    expect(out.steady.approval).toBeGreaterThan(out.idle.approval + 3);
    expect(out.steady.won).toBeGreaterThanOrEqual(out.idle.won);
  });
});
