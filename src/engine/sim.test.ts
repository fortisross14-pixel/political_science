import { describe, expect, it } from 'vitest';
import { electionDay, formatDay, isMeetingDay, nextMeeting } from './calendar';
import {
  castVotes,
  chooseEventOption,
  continueSim,
  newGame,
  scheduleAction,
  wardView,
  whipCount,
} from './sim';
import { answerOpening, chooseDebate, nightAdvance } from './campaign';
import type { GameState, Vote } from './types';

let runForMayor = false;

/** A simple bot: votes with its ward, answers events with the first option, keeps busy. */
function botStep(s: GameState): GameState {
  if (s.pending?.kind === 'meeting') {
    const votes: Record<number, Vote> = {};
    for (const uid of s.pending.billUids) {
      const b = s.bills.find((x) => x.uid === uid)!;
      votes[uid] = wardView(s, b.defId) >= 0 ? 'yes' : 'no';
    }
    return castVotes(s, votes);
  }
  if (s.pending?.kind === 'event') return chooseEventOption(s, 0);
  if (s.pending?.kind === 'opening') return answerOpening(s, runForMayor);
  if (s.pending?.kind === 'debate') return chooseDebate(s, 1);
  if (s.pending?.kind === 'night') return nightAdvance(s);
  if (!s.action) {
    if (s.stats.energy < 40) return scheduleAction(s, 'rest');
    if (s.race && s.race.office === 'mayor') {
      const ward = s.race.wards[s.day % s.race.wards.length]!;
      return continueSim(scheduleAction(s, s.day % 2 ? 'doors' : 'rally', { wardId: ward }));
    }
    return continueSim(scheduleAction(s, s.day % 3 === 0 ? 'canvass' : 'office-hours'));
  }
  return continueSim(s);
}

describe('calendar', () => {
  it('starts on Fri 1 Jan 2027 and meets on 1st/3rd Mondays', () => {
    expect(formatDay(0)).toBe('Fri 1 Jan 2027');
    expect(formatDay(nextMeeting(-1))).toBe('Mon 4 Jan 2027');
    expect(formatDay(nextMeeting(3))).toBe('Mon 18 Jan 2027');
    expect(isMeetingDay(3)).toBe(true);
    expect(formatDay(electionDay(2030))).toBe('Tue 5 Nov 2030');
  });
});

describe('sim', () => {
  it('stops at the first council meeting with a vote', () => {
    let s = newGame('Alex', 'D', 'mill', 42);
    for (let i = 0; i < 10 && s.pending?.kind !== 'meeting'; i++) {
      s = s.pending?.kind === 'event' ? chooseEventOption(s, 0) : continueSim(s);
    }
    expect(s.pending?.kind).toBe('meeting');
    expect(s.day).toBeLessThanOrEqual(3);
  });

  it('gives a whip count for every colleague', () => {
    const s = newGame('Alex', 'D', 'mill', 1);
    const w = whipCount(s, s.bills[0]!);
    expect(w.rows).toHaveLength(6);
    expect(w.expectedYes).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    const run = () => {
      let s = newGame('A', 'R', 'drum', 7);
      for (let i = 0; i < 60; i++) s = botStep(s);
      return [s.day, s.stats.approval, s.laws.length];
    };
    expect(run()).toEqual(run());
  });

  it('a bot plays a full term to Election Day without breaking', () => {
    let s = newGame('Bot', 'D', 'downtown', 99);
    let guard = 0;
    while (s.term.number === 1 && !s.gameOver && guard++ < 5000) s = botStep(s);
    expect(guard).toBeLessThan(5000);
    expect(s.day).toBeGreaterThanOrEqual(electionDay(2030));
    expect(s.laws.length).toBeGreaterThan(2);
    expect(Number.isFinite(s.stats.approval)).toBe(true);
  });

  it('a drafted bill is introduced and voted on', () => {
    let s = newGame('Alex', 'D', 'mill', 3);
    s = scheduleAction(s, 'draft', { ideaId: 'ward-streetlights' });
    let guard = 0;
    while (!s.bills.some((b) => b.sponsor === 'player' && b.status !== 'committee') && guard++ < 300) s = botStep(s);
    const mine = s.bills.find((b) => b.sponsor === 'player')!;
    expect(mine.playerVote).toBe('yes');
  });
});

describe('budget season', () => {
  it('opens in April, takes project asks and is voted in June', () => {
    let s = newGame('Alex', 'D', 'mill', 11);
    let sawBudget = false;
    let asked = false;
    let guard = 0;
    while (ymdMonth(s.day) < 6 && guard++ < 400) {
      if (s.budget && !asked && !s.pending) {
        sawBudget = true;
        s = scheduleAction(s, 'budget-ask', { projectId: 'repave' });
        asked = true;
      }
      s = botStep(s);
    }
    expect(sawBudget).toBe(true);
    const budget = s.bills.find((b) => b.defId === 'city-budget')!;
    expect(budget.status).not.toBe('committee');
    expect(s.budget).toBeUndefined();
  });
});

describe('vote deals', () => {
  it('a colleague who owes you votes yes; breaking your word costs integrity', () => {
    let s = newGame('Alex', 'D', 'mill', 5);
    const m = s.members[0]!;
    s = { ...s, deals: { [m.id]: { iOwe: 1, theyOwe: 1 } } };
    // Their bill comes up and you vote no.
    s = { ...s, bills: [...s.bills.map((b) => ({ ...b, sponsor: b.uid === 1 ? m.id : b.sponsor }))] };
    while (s.pending?.kind !== 'meeting') s = s.pending?.kind === 'event' ? chooseEventOption(s, 0) : continueSim(s);
    const before = s.stats.integrity;
    const relBefore = s.members[0]!.relationship;
    s = castVotes(s, { 1: 'no' });
    expect(s.stats.integrity).toBeLessThan(before);
    expect(s.members[0]!.relationship).toBeLessThan(relBefore - 20);
    expect(s.deals[m.id]!.iOwe).toBe(0);
  });
});

function ymdMonth(day: number) {
  return new Date(Date.UTC(2027, 0, 1 + day)).getUTCMonth();
}

describe('campaigns', () => {
  it('runs the council re-election as a race with an election night', () => {
    runForMayor = false;
    let s = newGame('Bot', 'D', 'downtown', 21);
    let sawNight = false;
    for (let guard = 0; s.term.number === 1 && !s.gameOver && guard < 6000; guard++) {
      if (s.pending?.kind === 'night') sawNight = true;
      s = botStep(s);
    }
    expect(sawNight).toBe(true);
    expect(s.career.history.some((h) => h.office === 'council')).toBe(true);
  });

  it('a mayoral run plays out in 2028 and either wins the chapter or keeps the seat', () => {
    runForMayor = true;
    let s = newGame('Bot', 'R', 'drum', 8);
    let guard = 0;
    while (!s.career.history.some((h) => h.office === 'mayor') && !s.gameOver && guard++ < 6000) s = botStep(s);
    runForMayor = false;
    const h = s.career.history.find((x) => x.office === 'mayor')!;
    expect(h).toBeDefined();
    expect(h.year).toBe(2028);
    if (h.result === 'won') expect(s.career.chapterDone).toBe('Mayor of Watertown');
    else expect(s.career.office).toBe('council');
  });
});
