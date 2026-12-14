// D01 / F04: the career that follows you. A short chronicle of what you did and where, and a
// snapshot of every place you used to govern, looked in on every quarter. Nothing here is a
// popularity bonus: it is memory, shown to you, and used by rivals and old colleagues.
import { INDICATORS } from '../world/groups';
import { newCity } from '../world/model';
import { placeDef } from '../world/places';
import type { IndicatorId } from '../world/types';
import { formatDay, ymd } from './calendar';
import { message, placeOf } from './core';
import { officeTitle } from './legacy';
import type { GameState } from './types';

export type ChronKind = 'office' | 'race' | 'law' | 'works' | 'promise' | 'story' | 'ally' | 'enemy' | 'scandal' | 'comeback';

export interface Chron {
  day: number;
  placeId: string;
  kind: ChronKind;
  text: string;
  tone?: 'good' | 'bad';
}

export interface Former {
  placeId: string;
  title: string;
  left: number;
  /** Where the numbers stood when you left, and where the place started before you. */
  ind: Partial<Record<IndicatorId, number>>;
  start: Partial<Record<IndicatorId, number>>;
  approval: number;
  works: string[];
}

/** Kept short: the oldest small items go first; offices, races and comebacks stay. */
export const CHRON_MAX = 160;
const KEEP: ChronKind[] = ['office', 'race', 'comeback'];

export function chronicle(state: GameState, kind: ChronKind, text: string, tone?: 'good' | 'bad') {
  const list = (state.chronicle ??= []);
  list.push({ day: state.day, placeId: state.placeId, kind, text, tone });
  while (list.length > CHRON_MAX) {
    const i = list.findIndex((c) => !KEEP.includes(c.kind));
    list.splice(i < 0 ? 0 : i, 1);
  }
}

/** What you did in a place, by kind. */
export const doneIn = (state: GameState, placeId: string, kind: ChronKind) => (state.chronicle ?? []).filter((c) => c.placeId === placeId && c.kind === kind);

/** Leaving a place for a bigger one: snapshot it, and remember who stood with you and who did not. */
export function leavePlace(state: GameState) {
  const place = placeOf(state);
  const start = newCity(place).ind;
  const allies = state.members.filter((m) => m.rel >= 45).sort((a, b) => b.rel - a.rel).slice(0, 3);
  const enemies = state.members.filter((m) => m.rel <= -35).sort((a, b) => a.rel - b.rel).slice(0, 3);
  for (const m of allies) chronicle(state, 'ally', `${m.name} stood with you in ${place.name}`, 'good');
  for (const m of enemies) chronicle(state, 'enemy', `${m.name} fought you in ${place.name}`, 'bad');
  const former: Former = {
    placeId: place.id, title: officeTitle(state), left: state.day,
    ind: { ...state.city.ind }, start: { ...start }, approval: state.stats.approval,
    works: doneIn(state, place.id, 'works').map((c) => c.text),
  };
  state.former = [...(state.former ?? []).filter((f) => f.placeId !== place.id), former];
}

/** The record you carry into a new office: one message, the facts only. */
export function carriedRecord(state: GameState, fromId: string): string[] {
  const from = placeDef(fromId);
  const lines: string[] = [];
  const works = doneIn(state, fromId, 'works');
  if (works.length) lines.push(`You built in ${from.name}: ${works.slice(-3).map((w) => w.text.replace(/^Opened: |^Finished: /, '')).join(', ')}.`);
  const promises = doneIn(state, fromId, 'promise');
  const kept = promises.filter((p) => p.tone === 'good').length;
  if (promises.length) lines.push(`Your promises there: ${kept} kept, ${promises.length - kept} broken. Reporters will look them up.`);
  const enemies = doneIn(state, fromId, 'enemy');
  if (enemies.length) lines.push(`${enemies.map((e) => e.text.split(' fought')[0]).join(', ')} still ${enemies.length > 1 ? 'talk' : 'talks'} about you, and not kindly.`);
  const allies = doneIn(state, fromId, 'ally');
  if (allies.length) lines.push(`${allies.map((e) => e.text.split(' stood')[0]).join(', ')} will take your call.`);
  const stories = doneIn(state, fromId, 'story');
  if (stories.length) lines.push(`On the record: ${stories.map((s) => s.text).join('; ')}.`);
  return lines;
}

/** Where a former place stands now: what you left, fading back toward what it was before you, year by year. */
export function formerNow(f: Former, day: number): Partial<Record<IndicatorId, number>> {
  const years = Math.max(0, (day - f.left) / 365);
  const keep = Math.pow(0.8, years);
  const out: Partial<Record<IndicatorId, number>> = {};
  for (const [k, v] of Object.entries(f.ind) as [IndicatorId, number][]) {
    const s = f.start[k] ?? v;
    out[k] = s + (v - s) * keep;
  }
  return out;
}

/**
 * On the first of each quarter, a note from one of the places you used to govern: what still stands
 * of what you built, and what has slipped back. Goes to the inbox; never stops the clock.
 */
export function checkFormer(state: GameState) {
  const list = (state.former ?? []).filter((f) => f.placeId !== state.placeId);
  const { m, d } = ymd(state.day);
  if (!list.length || d !== 1 || m % 3 !== 0) return;
  const f = list[Math.floor(state.day / 91) % list.length]!;
  if (state.day - f.left < 80) return;
  const now = formerNow(f, state.day);
  const moved = (Object.keys(f.ind) as IndicatorId[])
    .map((k) => ({ k, d: (now[k] ?? 0) - (f.ind[k] ?? 0), gain: (f.ind[k] ?? 0) - (f.start[k] ?? 0) }))
    .filter((x) => Math.abs(x.gain) >= 2)
    .sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain))
    .slice(0, 2);
  const place = placeDef(f.placeId);
  const lines: string[] = [];
  if (f.works.length) lines.push(`Still standing: ${f.works.slice(-2).map((w) => w.replace(/^Opened: |^Finished: /, '')).join(' and ')}.`);
  for (const x of moved) {
    const name = INDICATORS[x.k].name.toLowerCase();
    lines.push(x.gain > 0 ? `${INDICATORS[x.k].name}, which you lifted by ${x.gain.toFixed(0)}, ${x.d < -1 ? `has given back ${(-x.d).toFixed(0)} under your successor` : 'is holding'}.` : `${cap1(name)}, which fell ${(-x.gain).toFixed(0)} on your watch, ${x.d > 1 ? `has recovered ${x.d.toFixed(0)}` : 'has not recovered'}.`);
  }
  if (!lines.length) lines.push('Little has changed since you left.');
  message(state, { title: `News from ${place.name}`, line: lines.join(' '), body: `You left as ${f.title.toLowerCase()} on ${formatDay(f.left, false)}.`, kind: 'info' });
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
