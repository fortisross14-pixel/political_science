// Legacy: how an office is judged when you leave it, and how the whole career adds up.
import { INDICATOR_IDS } from '../world/groups';
import { clamp, debtRatio, driversOf, finances } from '../world/model';
import { bodyName, isNation, theBody } from '../world/places';
import { districtName } from './campaign';
import { placeOf } from './core';
import { numbersScore } from './numbers';
import { warLegacy } from './wars';
import type { GameState, OfficeRecord } from './types';

const grade = (s: number) => (s >= 74 ? 'A' : s >= 60 ? 'B' : s >= 50 ? 'C' : s >= 38 ? 'D' : 'F');

/** What you start an office with; the yardstick for what you leave behind. */
export function setBaseline(state: GameState) {
  const place = placeOf(state);
  const f = finances(place, state.city, driversOf(state.city));
  state.career.base = { day: state.day, ind: { ...state.city.ind }, price: state.city.price, reserve: state.city.reserve / f.revenue, debt: debtRatio(state.city), macro: state.city.macro ? { ...state.city.macro } : undefined };
  state.career.years = [];
  // People judge the numbers from the day you were sworn in.
  if (state.city.macro) state.city.macro0 = { ...state.city.macro };
}

export interface Score {
  score: number;
  grade: string;
  parts: { label: string; value: number; line: string }[];
}

/** The office you hold now, judged as if you left it today. */
export function officeScore(state: GameState): Score {
  const place = placeOf(state);
  const base = state.career.base;
  const pol = state.politics;
  const parts: Score['parts'] = [];
  const approval = state.stats.approval;
  if (state.seat === 'council' || !base) {
    const rel = state.members.reduce((a, m) => a + m.rel * m.seats, 0) / Math.max(1, state.members.reduce((a, m) => a + m.seats, 0));
    parts.push({ label: 'Approval at home', value: approval, line: `${approval.toFixed(0)}% approve` });
    parts.push({ label: 'Integrity', value: state.stats.integrity, line: `${state.stats.integrity.toFixed(0)} of 100` });
    parts.push({ label: 'Standing with colleagues', value: clamp(50 + rel, 0, 100), line: rel > 15 ? 'Well liked' : rel < -15 ? 'Isolated' : 'Respected enough' });
    const score = 0.6 * approval + 0.2 * state.stats.integrity + 0.2 * clamp(50 + rel, 0, 100);
    return { score, grade: grade(score), parts };
  }
  const ids = INDICATOR_IDS.filter((i) => i !== 'trust' && (i !== 'standing' || isNation(place)));
  const delta = ids.reduce((a, i) => a + state.city.ind[i] - base.ind[i], 0) / ids.length;
  const services = clamp(50 + 6 * delta, 0, 100);
  parts.push({ label: 'Services and the economy', value: services, line: `${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} points on average since you took office` });
  parts.push({ label: 'Approval', value: approval, line: `${approval.toFixed(0)}% approve` });
  let money: number;
  if (isNation(place)) {
    const d = debtRatio(state.city) - base.debt;
    money = clamp(50 - 40 * d - 8 * (pol.emergencies ?? 0), 0, 100);
    parts.push({ label: 'The debt', value: money, line: d > 0.05 ? `Grew by ${(d * 100).toFixed(0)}% of a year’s revenue` : d < -0.05 ? 'Shrank on your watch' : 'About where you found it' });
  } else {
    const f = finances(place, state.city, driversOf(state.city));
    const d = state.city.reserve / f.revenue - base.reserve;
    // Bonds you leave behind and emergencies on your watch count against you.
    const service = state.city.debt / Math.max(1, state.city.s0.rev);
    const crises = pol.emergencies ?? 0;
    money = clamp(50 + 250 * d - 600 * service - 12 * crises, 0, 100);
    parts.push({ label: 'The books', value: money, line: crises ? `${crises} fiscal emergenc${crises > 1 ? 'ies' : 'y'} on your watch` : d >= 0 ? 'A bigger reserve than you found' : 'You spent down the reserve' });
  }
  const dp = state.city.price - base.price;
  const housing = clamp(50 - 0.9 * dp, 0, 100);
  parts.push({ label: 'The cost of a home', value: housing, line: `${dp >= 0 ? 'Up' : 'Down'} ${Math.abs(dp).toFixed(0)} points` });
  parts.push({ label: 'Integrity', value: state.stats.integrity, line: `${state.stats.integrity.toFixed(0)} of 100` });
  const consent = clamp(100 - pol.anger - pol.decrees * 5 - (pol.censured ? 10 : 0), 0, 100);
  parts.push({ label: `Work with ${theBody(place)}`, value: consent, line: pol.decrees ? `${pol.decrees} decree${pol.decrees > 1 ? 's' : ''}` : 'Never went around them' });
  let score = 0.3 * services + 0.25 * approval + 0.15 * money + 0.1 * housing + 0.1 * state.stats.integrity + 0.1 * consent;
  // A governor or a president is also judged on the numbers only that office moves.
  const numbers = numbersScore(state);
  if (numbers) {
    parts.splice(1, 0, { label: isNation(place) ? 'The nation’s numbers' : 'The state’s numbers', value: numbers.score, line: numbers.line });
    score = 0.8 * score + 0.2 * numbers.score;
  }
  if (isNation(place) && state.world && state.world.wars.length + state.world.past.length + state.world.avoided > 0) {
    const w = warLegacy(state.world);
    const won = state.world.past.filter((p) => p.outcome === 'won').length;
    const lost = state.world.past.filter((p) => p.outcome === 'lost').length;
    parts.push({ label: 'War and peace', value: clamp(50 + 5 * w, 0, 100), line: state.world.wars.length + state.world.past.length === 0 ? 'You kept the country out of war' : `${won} won, ${lost} lost, ${state.world.wars.length} still being fought` });
    score = clamp(score + 0.6 * w, 0, 100);
  }
  return { score, grade: grade(score), parts };
}

export function officeTitle(state: GameState): string {
  const place = placeOf(state);
  return state.seat === 'mayor' ? `${place.title} of ${place.name}` : `${districtName(state, state.player.districtId)}, ${bodyName(place)} of ${place.name}`;
}

/** Close the book on the office you are leaving. */
export function closeOffice(state: GameState) {
  const s = officeScore(state);
  const rec: OfficeRecord = { title: officeTitle(state), from: state.career.base?.day ?? 0, to: state.day, approval: state.stats.approval, score: s.score, grade: s.grade };
  state.career.record.push(rec);
}

/** Every office so far, the current one included, and what it adds up to. */
export function careerLegacy(state: GameState) {
  const now = officeScore(state);
  const offices: OfficeRecord[] = [...state.career.record, { title: officeTitle(state), from: state.career.base?.day ?? 0, to: state.day, approval: state.stats.approval, score: now.score, grade: now.grade }];
  const place = placeOf(state);
  // Higher office weighs more.
  const weight = (t: string) => (t.startsWith('President') ? 4 : t.startsWith('Governor') ? 3 : /Mayor|Supervisor|Manager/.test(t) ? 2 : 1);
  const total = offices.reduce((a, o) => a + o.score * weight(o.title), 0) / offices.reduce((a, o) => a + weight(o.title), 0);
  const president = isNation(place) && state.seat === 'mayor';
  // 47 presidents so far: a great one ranks near the top.
  const rank = president ? clamp(Math.round(1 + ((100 - now.score) / 100) * 46 * 1.3 - 6), 1, 47) : undefined;
  return { offices, total, grade: grade(total), rank, now };
}
