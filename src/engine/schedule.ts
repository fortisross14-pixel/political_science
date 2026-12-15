// The calendar: three slots a day, what is booked in them, and what blocks them.
import { actionDef } from '../data/actions';
import { cap, isState, theBody } from '../world/places';
import { isMeetingDay, slotDay, slotOf, slotPart, weekday } from './calendar';
import { trainingDef } from './skills';
import { placeOf } from './core';
import type { GameState, ScheduledAction } from './types';

export const CALENDAR = {
  /** How far ahead you can book, in days. */
  horizon: 90,
  /** The most things you can have booked at once. */
  max: 14,
  /** Days your staff needs to draft a bill once you file it. */
  draftDays: 9,
};

/** Lobbying with money: what it costs in war-chest units, and how much louder it makes your case. */
export const LOBBY = { spend: 1500, boost: 1.8 };

const lastSlot = (a: ScheduledAction) => a.slot + Math.max(1, a.slots) - 1;

/** The day a booking is over (for staff work: the day it is ready). */
export const actionEndDay = (a: ScheduledAction) => slotDay(lastSlot(a));

/** Bookings that take your own time, soonest first. */
export const booked = (state: GameState) => state.schedule.filter((a) => !a.background);

/** What you have booked in a slot, if anything. */
export const bookingAt = (state: GameState, slot: number) => booked(state).find((a) => a.slot <= slot && slot <= lastSlot(a));

/** Something that takes a slot whatever you planned: the council's evening, a debate, Election Day. */
export function slotBlock(state: GameState, slot: number): string | undefined {
  const day = slotDay(slot);
  if (state.race && day === state.race.electionDay) return 'Election Day';
  const tr = state.training;
  if (tr && day >= tr.start && day <= tr.end && weekday(day) >= 1 && weekday(day) <= 5 && slotPart(slot) === PART[trainingDef(tr.id).slot]) {
    const own = meetingBlock(state, slot);
    if (!own) return trainingDef(tr.id).name;
  }
  return meetingBlock(state, slot);
}

const PART = { morning: 0, afternoon: 1, evening: 2 } as const;

function meetingBlock(state: GameState, slot: number): string | undefined {
  const day = slotDay(slot);
  if (slotPart(slot) !== 2) return undefined;
  if (state.race?.debateDay === day) return 'Debate night';
  if (isMeetingDay(day)) return isState(placeOf(state)) ? `${cap(theBody(placeOf(state)))} meets` : 'Council meeting';
  return undefined;
}

/** Why an activity cannot start in this slot, if it cannot. */
export function slotError(state: GameState, defId: string, slot: number, length?: number): string | undefined {
  const def = { ...actionDef(defId), slots: length ?? actionDef(defId).slots };
  if (slot < slotOf(state.day + 1, 0)) return 'That time has passed';
  if (slotDay(slot) > state.day + CALENDAR.horizon) return 'Too far ahead';
  if (def.slots >= 3 && slotPart(slot) !== 0) return 'Starts in the morning';
  for (let x = slot; x < slot + def.slots; x++) {
    if (bookingAt(state, x)) return def.slots > 1 ? 'Clashes with something booked' : 'Already booked';
    const block = slotBlock(state, x);
    // A whole-day activity simply breaks for the meeting; a short one cannot sit on top of it.
    if (block && (def.slots < 3 || block === 'Election Day')) return block;
  }
  return undefined;
}

/** The first slot from tomorrow morning where the activity fits. */
export function nextFreeSlot(state: GameState, defId: string, length?: number): number | undefined {
  const from = slotOf(state.day + 1, 0);
  for (let x = from; x < from + 3 * CALENDAR.horizon; x++) if (!slotError(state, defId, x, length)) return x;
  return undefined;
}

/** How many of a day's three slots your bookings take. */
export function slotsUsedOn(state: GameState, day: number): number {
  let n = 0;
  for (let p = 0; p < 3; p++) if (bookingAt(state, slotOf(day, p)) || (state.training && slotBlock(state, slotOf(day, p)) === trainingDef(state.training.id).name)) n++;
  return n;
}

/** Is anything of your own booked ahead? */
export const busy = (state: GameState) => booked(state).length > 0;
