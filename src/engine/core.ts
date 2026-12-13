// Small shared helpers on GameState: messages, queued decisions, approval and name recognition.
import { GROUP_IDS } from '../world/groups';
import { clamp, districtBonus, districtShares, shares } from '../world/model';
import { placeDef } from '../world/places';
import type { GroupId, PlaceDef } from '../world/types';
import { appealMult, fameMult } from './skills';
import { staffTies } from './staff';
import type { GameState, Message, Pending } from './types';

export const placeOf = (state: GameState): PlaceDef => placeDef(state.placeId);

// ---------- campaign money ----------

/** Campaign money is kept in one unit at every level; a unit is worth more the bigger the office. */
export const moneyScale = (place: PlaceDef): number => (place.level === 'nation' ? 20000 : place.level === 'state' ? 200 : 1);

/** The scale your war chest is counted in: the race you are in, or else the office you hold. */
export const fundsScale = (state: GameState): number => moneyScale(state.race ? placeDef(state.race.placeId) : placeOf(state));

export function dollars(amount: number): string {
  const a = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (a >= 1e9) return sign + '$' + (a / 1e9).toFixed(a >= 1e10 ? 0 : 1) + 'B';
  if (a >= 1e6) return sign + '$' + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
  if (a >= 1e5) return sign + '$' + Math.round(a / 1e3) + 'K';
  return sign + '$' + Math.round(a).toLocaleString('en-US');
}

/** Campaign money as the player should read it: "$2,000" in a town, "$400K" in a state, "$40M" in a presidential race. */
export const fundsLabel = (state: GameState, units: number): string => dollars(units * fundsScale(state));

export function message(state: GameState, m: Omit<Message, 'id' | 'day' | 'read'>) {
  const id = (state.inbox[0]?.id ?? 0) + 1;
  state.inbox.unshift({ ...m, id, day: state.day, read: false });
  if (state.inbox.length > 200) state.inbox.length = 200;
}

/** Queue a decision; it shows now, or after the ones already waiting. */
export function push(state: GameState, p: Pending) {
  if (state.pending) state.waiting.push(p);
  else state.pending = p;
}

/** The current decision is done; bring up the next one. */
export function finish(state: GameState) {
  state.pending = state.waiting.shift();
  state.stopReason = undefined;
}

export function notice(state: GameState, eyebrow: string, headline: string, line: string, tone?: 'good' | 'bad') {
  push(state, { kind: 'notice', eyebrow, headline, line, tone });
  message(state, { title: headline, line, kind: 'result' });
}

// ---------- approval ----------

/** The voters you answer to: the whole place as mayor, your district on the council. */
export function electorate(state: GameState): Record<GroupId, number> {
  const p = placeOf(state);
  return state.seat === 'mayor' ? shares(p, state.city) : districtShares(p, state.city, state.player.districtId);
}

export function approvalOf(state: GameState, sh: Record<GroupId, number>): number {
  let a = 0;
  // Your staff's own standing with a group counts on top of what that group makes of your record.
  const ties = state.staff?.hired.length ? staffTies(state) : undefined;
  // So does your record in the areas a group cares about.
  const card = state.cardMood;
  for (const g of GROUP_IDS) a += sh[g] * (state.politics.approval[g] + (ties?.[g] ?? 0) + (card?.[g] ?? 0));
  return a;
}

/** The place a district or region belongs to: your own, or the one you are running to lead. */
export function ownerOf(state: GameState, districtId: string): PlaceDef {
  const own = placeOf(state);
  if (own.districts.some((d) => d.id === districtId) || own.caucuses?.some((d) => d.id === districtId) || !state.career.target) return own;
  return placeDef(state.career.target);
}

/** Who lives in a district. Outside your own place, the mix is the starting one. */
export function sharesIn(state: GameState, districtId: string): Record<GroupId, number> {
  const p = ownerOf(state, districtId);
  if (p.id === state.placeId) return districtShares(p, state.city, districtId);
  const d = p.districts.find((x) => x.id === districtId)!;
  const raw = GROUP_IDS.map((g) => p.shares[g] * (d.skew[g] ?? 1));
  const sum = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(GROUP_IDS.map((g, i) => [g, raw[i]! / sum])) as Record<GroupId, number>;
}

/** Approval in one district: who lives there, plus what your programs put on its doorstep. */
export const districtApproval = (state: GameState, districtId: string) =>
  clamp(approvalOf(state, sharesIn(state, districtId)) + (ownerOf(state, districtId).id === state.placeId ? districtBonus(placeOf(state), state.city, districtId) : 0), 0, 100);

export function syncApproval(state: GameState) {
  const local = state.seat === 'council' ? 0.6 * districtBonus(placeOf(state), state.city, state.player.districtId) : 0;
  state.stats.approval = clamp(approvalOf(state, electorate(state)) + local, 0, 100);
}

/** Groups judge something you did. Half lands at once; the rest follows as approval drifts. */
export function addRecord(state: GameState, groups: Partial<Record<GroupId | 'all', number>>, scale = 1) {
  const pol = state.politics;
  for (const g of GROUP_IDS) {
    const d = ((groups[g] ?? 0) + (groups.all ?? 0)) * scale;
    if (!d) continue;
    pol.record[g] = clamp(pol.record[g] + d, -30, 30);
    pol.approval[g] = clamp(pol.approval[g] + d * 0.5, 0, 100);
  }
  syncApproval(state);
}

export function gain(state: GameState, fx: { pc?: number; energy?: number; funds?: number; integrity?: number }) {
  const s = state.stats;
  s.pc = clamp(s.pc + (fx.pc ?? 0), 0, 100);
  s.energy = clamp(s.energy + (fx.energy ?? 0), 0, 100);
  s.funds = Math.max(0, s.funds + (fx.funds ?? 0));
  s.integrity = clamp(s.integrity + (fx.integrity ?? 0), 0, 100);
}

// ---------- name recognition, district by district ----------

export function syncRecognition(state: GameState) {
  const p = placeOf(state);
  state.stats.recognition = p.districts.reduce((s, d) => s + d.weight * state.opinion[d.id]!.rec, 0) / p.districts.reduce((s, d) => s + d.weight, 0) * 100;
}

export function nudgeRec(state: GameState, districtId: string, g: number) {
  const o = state.opinion[districtId]!;
  o.rec = clamp(o.rec + (g > 0 ? g * fameMult(state) : g) * (1 - o.rec), 0, 1);
}

export function nudgeFav(state: GameState, districtId: string, delta: number) {
  const o = state.opinion[districtId]!;
  const d = delta > 0 ? delta * appealMult(state) : delta;
  o.fav = clamp(o.fav + d * (1 - Math.max(0, o.fav * Math.sign(d))), -1, 1);
}

/** Recognition gained everywhere, in points of the 0..100 stat. */
export function recognizeAll(state: GameState, points: number) {
  for (const d of placeOf(state).districts) {
    if (points >= 0) nudgeRec(state, d.id, points / 100);
    else state.opinion[d.id]!.rec = clamp(state.opinion[d.id]!.rec + points / 100, 0, 1);
  }
  syncRecognition(state);
}

export function decayOpinion(state: GameState) {
  for (const d of placeOf(state).districts) {
    const o = state.opinion[d.id]!;
    const floor = state.seat === 'mayor' ? 0.7 : d.id === state.player.districtId ? 0.45 : 0.2;
    if (o.rec > floor) o.rec -= (o.rec - floor) * 0.003;
    else o.rec = Math.max(o.rec, Math.min(floor, o.rec + 0.01));
    o.fav *= 0.998;
  }
  syncRecognition(state);
}
