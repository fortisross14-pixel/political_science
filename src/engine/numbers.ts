// The headline numbers of a state or the nation over time: what has changed since you were
// sworn in, year by year, and what the papers make of it. This is how a governor or a
// president is judged; a mayor has no such numbers.
import { creditGrade, macroDef, macrosFor, type MacroDef } from '../world/macro';
import { debtRatio } from '../world/model';
import { tierOf } from '../world/places';
import { ymd } from './calendar';
import { message, placeOf } from './core';
import type { GameState } from './types';

export interface NumberRow {
  def: MacroDef;
  start: number;
  now: number;
  /** Positive when it moved the right way. */
  gain: number;
  good: boolean;
  bad: boolean;
}

/** Each headline number: where it stood when you took office, where it stands, and whether that is better. */
export function numberRows(state: GameState): NumberRow[] {
  const place = placeOf(state);
  const x = state.city.macro;
  if (!x) return [];
  const base = state.career.base?.macro ?? state.city.macro0 ?? x;
  return macrosFor(tierOf(place)).map((def) => {
    const start = base[def.id] ?? x[def.id]!;
    const now = x[def.id]!;
    const gain = (def.better === 'up' ? 1 : -1) * (now - start) * def.weight;
    return { def, start, now, gain, good: gain > 1.5, bad: gain < -1.5 };
  });
}

/** The numbers as one mark out of 100 for the record: 50 is "as you found them". */
export function numbersScore(state: GameState): { score: number; line: string } | undefined {
  if (state.seat !== 'mayor') return undefined;
  const rows = numberRows(state);
  if (!rows.length) return undefined;
  const total = rows.reduce((a, r) => a + Math.max(-10, Math.min(10, r.gain)), 0);
  const better = rows.filter((r) => r.good).map((r) => r.def.name.toLowerCase());
  const worse = rows.filter((r) => r.bad).map((r) => r.def.name.toLowerCase());
  const line = !better.length && !worse.length ? 'About where you found them' : `${better.length ? `Better: ${better.slice(0, 3).join(', ')}` : ''}${better.length && worse.length ? '. ' : ''}${worse.length ? `Worse: ${worse.slice(0, 3).join(', ')}` : ''}`;
  return { score: Math.max(0, Math.min(100, 50 + total * 0.9)), line };
}

/** Once a month: the year's entry on 1 January, and the stories the numbers make. Returns chain events to raise. */
export function watchNumbers(state: GameState): string[] {
  const place = placeOf(state);
  const tier = tierOf(place);
  const x = state.city.macro;
  const events: string[] = [];
  if (!x || tier === 'local') return events;
  const { m, y } = ymd(state.day);
  if (m === 0) {
    const years = (state.career.years ??= []);
    years.push({ year: y - 1, macro: { ...x }, approval: state.stats.approval, debt: debtRatio(state.city) });
    if (years.length > 16) years.shift();
  }
  const flags = (state.flags ??= {});
  const flip = (key: string, on: boolean, start: () => void, end?: () => void) => {
    if (on && !flags[key]) {
      flags[key] = state.day;
      start();
    } else if (!on && flags[key]) {
      delete flags[key];
      end?.();
    }
  };
  const growth = tier === 'nation' ? x.gdp! : x.jobs!;
  const fmt = (id: string) => macroDef(tier, id)!.fmt(x[id]!);
  flip('recession', growth < (tier === 'nation' ? 0 : -0.5),
    () => message(state, { title: 'Recession', line: tier === 'nation' ? `The economy is shrinking: ${fmt('gdp')} a year. Unemployment is ${fmt('jobless')} and rising.` : `The state is losing jobs: ${fmt('jobs')} a year. Unemployment is ${fmt('jobless')}.`, kind: 'info' }),
    () => message(state, { title: 'The recession is over', line: tier === 'nation' ? `Growth is back: ${fmt('gdp')} a year.` : `Jobs are growing again: ${fmt('jobs')} a year.`, kind: 'info' }));
  // A president or a governor has to answer for these; a legislator only reads about them.
  const boss = state.seat === 'mayor';
  if (tier === 'nation') {
    flip('inflation', x.inflation! > 5.5, () => { if (boss) events.push('n-inflation'); else message(state, { title: 'Prices are running away', line: `Inflation is ${fmt('inflation')}.`, kind: 'info' }); });
    flip('jobless', x.jobless! > 7.5, () => { if (boss) events.push('n-jobless'); else message(state, { title: 'The jobless lines', line: `Unemployment is ${fmt('jobless')}.`, kind: 'info' }); });
  } else {
    flip('pension', x.pension! < 50, () => { if (boss) events.push('g-pension'); });
    const grade = creditGrade(x.credit!);
    const was = state.creditGrade;
    if (was && was !== grade) {
      const up = x.credit! > (state.creditScore ?? x.credit!);
      message(state, { title: up ? 'Credit rating raised' : 'Credit rating cut', line: `${place.name} is now rated ${grade} (was ${was}). ${up ? 'Borrowing for projects gets cheaper.' : 'Everything you borrow for will cost more.'}`, kind: 'info', impact: [{ label: 'Credit rating', before: was, after: grade, tone: up ? 'up' : 'down' }] });
      if (!up && boss && x.credit! < 52 && !flags.downgrade) {
        flags.downgrade = state.day;
        events.push('g-downgrade');
      }
    }
    state.creditGrade = grade;
    state.creditScore = x.credit;
  }
  return events;
}
