import { benefit, quarterlyStory, resolveStory } from './quarterlyStory';
// The calendar with times of day, lobbying both ways, impact rows, and the three save slots.
import { answerWorks } from './works';
import { answerCrisis } from './wars';
import { answerOffer } from './lobby';
import { describe, expect, it } from 'vitest';
import { adoptOldSave, clearSlot, loadSlot, migrate, saveSlot, slotSummary } from '../storage/save';
import { placeDef, PLACES } from '../world/places';
import { isMeetingDay, nextMeeting, slotDay, slotOf } from './calendar';
import { actionEndDay, bookingAt, LOBBY, slotBlock, slotError } from './schedule';
import { actionError, cancelAction, chooseEventOption, continueSim, dismissNotice, newGame, scheduleAction, stepDay, whip, castVotes } from './sim';
import type { GameState, Seat } from './types';

const mk = (seat: Seat = 'council', seed = 3, place = PLACES[0]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat, seed });
};
/** Play past whatever comes up, taking the first option, until `until` holds. */
function run(s: GameState, until: (s: GameState) => boolean, max = 400): GameState {
  for (let i = 0; i < max && !until(s) && !s.gameOver; i++) {
    const p = s.pending;
    if (!p) s = stepDay(s);
    else if (p.kind === 'event') s = chooseEventOption(s, 0);
    else if (p.kind === 'notice') s = dismissNotice(s);
    else if (p.kind === 'offer') s = answerOffer(s, false);
    else if (p.kind === 'crisis') s = answerCrisis(s, 0);
    else if (p.kind === 'works') s = answerWorks(s, 0);
    else if (p.kind === 'meeting') s = castVotes(s, Object.fromEntries(p.uids.map((u) => [u, 'yes' as const])));
    else break;
  }
  return s;
}
const withStore = (fn: (store: Map<string, string>) => void) => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  try {
    fn(store);
  } finally {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
};

describe('booking the calendar', () => {
  it('books a slot, refuses a clash, and several things fit in one day', () => {
    let s = mk();
    const day = s.day + 2;
    s = scheduleAction(s, 'coffee', { memberId: s.members[0]!.id }, slotOf(day, 0));
    expect(s.schedule).toHaveLength(1);
    expect(bookingAt(s, slotOf(day, 0))?.defId).toBe('coffee');
    // The same slot is taken.
    expect(actionError(s, 'press', slotOf(day, 0))).toBe('Already booked');
    expect(scheduleAction(s, 'press', {}, slotOf(day, 0))).toBe(s);
    // The afternoon of the same day is free.
    s = scheduleAction(s, 'press', {}, slotOf(day, 1));
    expect(s.schedule.map((a) => a.defId)).toEqual(['coffee', 'press']);
    // A five-day canvass cannot start on top of them, nor in the afternoon.
    expect(slotError(s, 'canvass', slotOf(day, 0))).toBe('Clashes with something booked');
    expect(slotError(s, 'canvass', slotOf(day + 1, 1))).toBe('Starts in the morning');
    expect(slotError(s, 'coffee', slotOf(s.day, 2))).toBe('That time has passed');
  });

  it('without a slot it takes the next one that fits, from tomorrow morning', () => {
    let s = mk();
    s = scheduleAction(s, 'office-hours');
    expect(s.schedule[0]!.slot).toBe(slotOf(s.day + 1, 0));
    s = scheduleAction(s, 'office-hours');
    expect(s.schedule[1]!.slot).toBe(slotOf(s.day + 1, 1));
    s = scheduleAction(s, 'rest');
    // Time off is whole days: it starts the first morning with nothing in the way.
    expect(s.schedule[2]!.slot).toBe(slotOf(s.day + 2, 0));
    expect(actionEndDay(s.schedule[2]!)).toBe(s.day + 4);
  });

  it('the evening of a meeting day is taken by the meeting', () => {
    const s = mk();
    const meeting = nextMeeting(s.day);
    expect(isMeetingDay(meeting)).toBe(true);
    expect(slotBlock(s, slotOf(meeting, 2))).toBe('Council meeting');
    expect(actionError(s, 'coffee', slotOf(meeting, 2))).toBe('Council meeting');
    expect(actionError(s, 'coffee', slotOf(meeting, 1))).toBeUndefined();
    // A whole-day activity breaks for the meeting rather than being refused.
    expect(slotError(s, 'rest', slotOf(meeting, 0))).toBeUndefined();
  });

  it('cancelling gives back what it cost, and things happen on their day in slot order', () => {
    let s = mk();
    const pc = s.stats.pc;
    const day = s.day + 1;
    s = scheduleAction(s, 'deal', { memberId: s.members[0]!.id }, slotOf(day, 1));
    expect(s.stats.pc).toBe(pc - 5);
    s = cancelAction(s, 0);
    expect(s.schedule).toHaveLength(0);
    expect(s.stats.pc).toBe(pc);
    s = scheduleAction(s, 'press', {}, slotOf(day, 1));
    s = scheduleAction(s, 'coffee', { memberId: s.members[0]!.id }, slotOf(day, 0));
    const energy = s.stats.energy;
    s = run(s, (x) => x.day >= day && !x.pending);
    expect(s.schedule).toHaveLength(0);
    const done = s.inbox.filter((m) => m.kind === 'action').map((m) => m.title);
    // Newest first in the inbox: the afternoon interview was filed after the morning coffee.
    expect(done.slice(0, 2)).toEqual(['Newspaper interview: done', 'Coffee with a member: done']);
    expect(s.stats.energy).toBeLessThan(energy);
  });

  it('filing a bill takes a slot; the staff drafts it in the background and it reaches the agenda', () => {
    let s = mk('council', 5);
    s = { ...s, stats: { ...s.stats, pc: 80 } };
    const before = s.proposals.length;
    const lever = Object.keys(s.city.settings).find((id) => !id.startsWith('@') && scheduleAction(s, 'sponsor', { leverId: id, to: s.city.settings[id]! + 1 }) !== s)!;
    s = scheduleAction(s, 'sponsor', { leverId: lever, to: s.city.settings[lever]! + 1 });
    expect(s.schedule[0]!.slots).toBe(1);
    s = run(s, (x) => x.schedule.some((a) => a.background));
    const draft = s.schedule.find((a) => a.background)!;
    // Staff work does not take your time: that morning is still free.
    expect(bookingAt(s, draft.slot)).toBeUndefined();
    s = run(s, (x) => !x.schedule.some((a) => a.background));
    expect(s.proposals.filter((p) => p.sponsor === 'player').length).toBe(1);
    expect(s.proposals.length).toBeGreaterThan(before);
  });
});

describe('lobbying and what it changed', () => {
  const withBill = () => {
    let s = mk('mayor', 9);
    s = run(s, (x) => x.proposals.some((p) => p.status === 'pending' && p.voteDay > x.day + 3), 900);
    const p = s.proposals.find((x) => x.status === 'pending' && x.voteDay > s.day + 3)!;
    s = { ...s, stats: { ...s.stats, pc: 80, energy: 100, funds: 5000 }, pending: undefined, waiting: [] };
    return { s, p };
  };
  const chance = (s: GameState, uid: number, memberId: string) => whip(s, s.proposals.find((x) => x.uid === uid)!).rows.find((r) => r.member.id === memberId)!.p;

  it('for raises a member’s chance of a Yes, against lowers it, money makes it louder', () => {
    const { s, p } = withBill();
    expect(p).toBeDefined();
    const m = s.members.slice().sort((a, b) => b.rel - a.rel)[0]!;
    const base = chance(s, p.uid, m.id);
    const slot = slotOf(s.day + 1, 0);
    const done = (x: GameState) => run(x, (y) => y.day > s.day && !y.schedule.length);
    const pro = done(scheduleAction(s, 'lobby', { memberId: m.id, uid: p.uid }, slot));
    const con = done(scheduleAction(s, 'lobby', { memberId: m.id, uid: p.uid, against: true }, slot));
    const paid = scheduleAction(s, 'lobby', { memberId: m.id, uid: p.uid, against: true, spend: 1 }, slot);
    expect(paid.stats.funds).toBe(s.stats.funds - LOBBY.spend);
    const loud = done(paid);
    expect(chance(pro, p.uid, m.id)).toBeGreaterThan(base);
    expect(chance(con, p.uid, m.id)).toBeLessThan(base);
    expect(chance(loud, p.uid, m.id)).toBeLessThan(chance(con, p.uid, m.id));
    // The message says what moved.
    const msg = con.inbox.find((x) => x.title === 'Lobby on a vote: done')!;
    expect(msg.impact?.some((r) => r.label.includes('chance of a Yes') && r.before !== r.after)).toBe(true);
    // You wanted a No, so a falling chance reads as good news.
    expect(msg.impact!.find((r) => r.label.includes('chance of a Yes'))!.tone).toBe('up');
  });

  it('coffee, office hours and a fundraiser report what they changed', () => {
    let s = mk();
    s = scheduleAction(s, 'coffee', { memberId: s.members[1]!.id }, slotOf(s.day + 1, 0));
    s = scheduleAction(s, 'office-hours', {}, slotOf(s.day + 1, 1));
    s = scheduleAction(s, 'fundraiser', {}, slotOf(s.day + 2, 0));
    s = run(s, (x) => !x.schedule.length && !x.pending);
    const impact = (title: string) => s.inbox.find((m) => m.title === title)?.impact ?? [];
    expect(impact('Coffee with a member: done').some((r) => r.label.startsWith('Your standing with'))).toBe(true);
    expect(impact('Office hours: done').some((r) => r.label === 'Approval at home')).toBe(true);
    expect(impact('Fundraiser: done').some((r) => r.label === 'War chest' && r.tone === 'up')).toBe(true);
  });

  it('a meeting calls on whoever you booked', () => {
    let s = mk();
    s = scheduleAction(s, 'meet', { targetId: 'group:workers' }, slotOf(s.day + 1, 0));
    expect(s.schedule).toHaveLength(1);
    expect(scheduleAction(mk(), 'meet')).toEqual(mk());
    const n = s.inbox.length;
    s = run(s, (x) => !x.schedule.length && !x.pending);
    expect(s.inbox.length).toBeGreaterThan(n);
  });
});

describe('save slots', () => {
  it('three slots keep three careers apart; a damaged one does not touch the others', () => {
    withStore((store) => {
      const a = mk('council', 1);
      const b = continueSim(mk('mayor', 2, PLACES[1]!.id));
      saveSlot(1, a);
      saveSlot(2, b);
      expect(loadSlot(1)!.seat).toBe('council');
      expect(loadSlot(2)!.day).toBe(b.day);
      expect(loadSlot(3)).toBeUndefined();
      expect(slotSummary(2)).toMatchObject({ slot: 2, name: 'Test', seat: 'mayor', placeId: PLACES[1]!.id, day: b.day });
      store.set('political-science.slot.1', '{not json');
      expect(slotSummary(1)?.broken).toBe(true);
      expect(loadSlot(1)).toBeUndefined();
      expect(loadSlot(2)!.day).toBe(b.day);
      clearSlot(1);
      expect(slotSummary(1)).toBeUndefined();
    });
  });

  it('a career under the old single key moves into the first free slot, once', () => {
    withStore((store) => {
      saveSlot(1, mk('council', 1));
      const old = mk('mayor', 4);
      store.set('political-science.save.v2', JSON.stringify(old));
      adoptOldSave();
      expect(store.has('political-science.save.v2')).toBe(false);
      expect(loadSlot(1)!.seat).toBe('council');
      expect(loadSlot(2)!.seat).toBe('mayor');
      adoptOldSave();
      expect(slotSummary(3)).toBeUndefined();
    });
  });

  it('an old save with one action and a queue becomes calendar bookings', () => {
    const fresh = mk();
    const old = JSON.parse(JSON.stringify(fresh)) as Record<string, unknown>;
    delete old.schedule;
    old.action = { defId: 'canvass', start: fresh.day - 1, end: fresh.day + 3 };
    old.queue = [{ defId: 'coffee', start: fresh.day + 4, end: fresh.day + 4, memberId: fresh.members[0]!.id }, { defId: 'gone-activity', start: 9, end: 9 }];
    const s = migrate(old as unknown as GameState);
    expect(s.schedule.map((a) => a.defId)).toEqual(['canvass', 'coffee']);
    expect(slotDay(s.schedule[0]!.slot)).toBe(fresh.day + 1);
    expect(s.schedule[1]!.slot).toBeGreaterThanOrEqual(s.schedule[0]!.slot + 15);
    expect(s.schedule[1]!.memberId).toBe(fresh.members[0]!.id);
    expect('action' in s || 'queue' in s).toBe(false);
    // And it plays on.
    const later = run(s, (x) => !x.schedule.length && !x.pending);
    expect(later.day).toBeGreaterThan(fresh.day + 5);
  });
});
describe('quarterly briefing', () => {
  for (const seat of ['mayor','council'] as const) {
    it(`rewards completed work once for the ${seat}`, () => {
      let s = mk(seat);
      const listen = quarterlyStory(s).actions[0]!.id;
      s = scheduleAction(s, listen, seat === 'mayor' ? {districtId: s.player.districtId} : {});
      s = scheduleAction(s, 'coffee', {memberId: s.members[0]!.id});
      expect(resolveStory(s, 0)).toBe(s);
      s = run(s, x => quarterlyStory(x).ready && !x.pending, 10);
      expect(quarterlyStory(s).ready).toBe(true);
      const next = resolveStory(s, 0);
      expect(next.stats.pc).toBe(s.stats.pc + 8);
      expect(resolveStory(next, 1)).toBe(next);
      const publicChoice = resolveStory(s, 1);
      const stat = benefit(s, 'recognition').endsWith('integrity') ? 'integrity' : 'recognition';
      expect(publicChoice.stats[stat]).toBeGreaterThan(s.stats[stat]);
      const april = quarterlyStory({...next, day: 90});
      expect(april.outcome).toBeUndefined();
      expect(april.actions.some(a => a.done)).toBe(false);
    });
  }
});

it('rotates eight stories and previews both outcomes without spending the reward', () => {
  const s = mk();
  const seen = new Set<string>();
  for (let n = 0; n < 8; n++) {
    const { story, actions, end } = quarterlyStory(s);
    seen.add(story.title);
    for (const { id } of actions) s.lastDone[id] = s.day;
    story.choices.forEach(([,reward], i) => {
      const preview = benefit(s, reward);
      const next = resolveStory(s, i);
      expect(next).not.toBe(s);
      expect(parseInt(preview)).toBe(Math.round(next.stats[reward]) - Math.round(s.stats[reward]));
      expect(s.quarterlyStory).toBeUndefined();
    });
    s.day = end + 1;
  }
  expect(seen.size).toBe(8);
});

it('gives a fully recognized player the advertised integrity boost', () => {
  const s = mk('mayor');
  for (const opinion of Object.values(s.opinion)) opinion.rec = 1;
  s.stats.recognition = 100;
  for (const { id } of quarterlyStory(s).actions) s.lastDone[id] = s.day;
  expect(benefit(s, 'recognition')).toBe('+3 integrity');
  expect(resolveStory(s, 1).stats.integrity).toBe(s.stats.integrity + 3);
});
