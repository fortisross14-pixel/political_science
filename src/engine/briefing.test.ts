// R2: the briefing finds what matters, and Continue's modes stop where they say.
import { describe, expect, it } from 'vitest';
import { PLACES, placeDef } from '../world/places';
import { briefing, goOf } from './briefing';
import { slotOf, weekday } from './calendar';
import { chooseEventOption, continueSim, dismissNotice, newGame, scheduleAction, stepDay } from './sim';
import type { GameState, Seat } from './types';

const mk = (seat: Seat = 'council', seed = 3, place = PLACES[0]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat, seed });
};
const answer = (s: GameState) => (s.pending?.kind === 'event' ? chooseEventOption(s, 0) : s.pending?.kind === 'notice' ? dismissNotice(s) : s);

describe('the briefing (F01)', () => {
  it('a new council member is told about the next meeting’s votes, with a link to them', () => {
    const b = briefing(mk());
    const votes = [...b.priorities, ...b.more].find((i) => i.id === 'votes');
    expect(votes?.go).toEqual({ tab: 'hall', hall: 'law' });
    expect(b.priorities.length).toBeLessThanOrEqual(3);
  });

  it('what can end a career comes first', () => {
    const s = mk('mayor', 4, PLACES[3]!.id);
    s.city.reserve = -5e6;
    s.politics.recallDay = s.day + 20;
    const b = briefing(s);
    expect(b.priorities[0]!.id).toBe('recall');
    expect(b.priorities[1]!.id).toBe('broke');
  });

  it('a request links straight to the dial and the option asked for', () => {
    const s = mk('mayor', 4, PLACES[3]!.id);
    const leverId = Object.keys(s.city.settings)[0]!;
    s.politics.requests.push({ id: 1, group: 'workers', leverId, from: 0, to: 1, day: s.day, deadline: s.day + 5 });
    const it = [...briefing(s).priorities, ...briefing(s).more].find((i) => i.id === 'req-1');
    expect(it?.go).toMatchObject({ tab: 'hall', leverId, to: 1 });
  });

  it('every message kind that names a place in the game links there', () => {
    expect(goOf({ id: 1, day: 0, title: '', line: '', kind: 'vote', read: false })).toEqual({ tab: 'hall', hall: 'law' });
    expect(goOf({ id: 1, day: 0, title: '', line: '', kind: 'summary', read: false })).toBeUndefined();
  });
});

describe('Continue’s modes', () => {
  it('quiet: a finished activity goes to the inbox without stopping the clock', () => {
    let s = mk('council', 6);
    s = scheduleAction(s, 'office-hours', {}, slotOf(s.day + 1, 1));
    const loud = continueSim(s);
    expect(loud.stopReason).toMatch(/finished/);
    const quiet = continueSim(s, { quiet: true });
    expect(quiet.day).toBeGreaterThanOrEqual(loud.day);
    expect(quiet.inbox.some((m) => m.title === 'Office hours: done')).toBe(true);
  });

  it('quiet Continue and quiet day-by-day stepping agree', () => {
    let a = mk('mayor', 8, PLACES[2]!.id);
    let b = a;
    for (let r = 0; r < 4; r++) {
      a = continueSim(a, { quiet: true });
      for (let i = 0; i < 400; i++) {
        b = stepDay(b, { quiet: true });
        if (b.stopReason !== 'Paused' || b.pending || b.gameOver) break;
      }
      expect(JSON.stringify({ ...b, stopReason: undefined })).toBe(JSON.stringify({ ...a, stopReason: undefined }));
      a = answer(a);
      b = answer(b);
      if (a.pending) break;
    }
  });

  it('to the end of the week: stops on Monday, or sooner when something needs you', () => {
    const s = mk('mayor', 5, PLACES[4]!.id);
    const monday = s.day + ((8 - weekday(s.day)) % 7 || 7);
    const r = continueSim(s, { quiet: true, untilDay: monday, untilLabel: 'A new week' });
    expect(r.day).toBeLessThanOrEqual(monday);
    if (r.day === monday && !r.pending) expect(r.stopReason).toBe('A new week');
    expect(weekday(monday)).toBe(1);
  });
});
