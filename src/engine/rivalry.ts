// D03: opponents with a style and a memory. Each rival plays one of six ways, picks whom to hit
// by who threatens them and who hit them, and remembers you from one election to the next.
// Fictional in-game AI only: every move is one of the moves any candidate has, at the same price.
import { GROUP_IDS, GROUPS } from '../world/groups';
import { clamp, driversOf, finances } from '../world/model';
import type { GroupId } from '../world/types';
import { ymd } from './calendar';
import { nudgeFav, placeOf, sharesIn } from './core';
import type { Candidate, GameState, Race } from './types';

export type RivalStyle = 'activist' | 'centrist' | 'machine' | 'outsider' | 'selffunder' | 'technocrat';

export interface StyleDef {
  name: string;
  /** What the campaign tab says about them. */
  line: string;
  /** How much they like each kind of move, around 1. */
  rally: number;
  tv: number;
  attack: number;
  /** Their own move: a record attack, turning out the base, an endorsement push, a plan. */
  signature: number;
  /** Weekly money, as a share of the usual. */
  income: number;
}

export const STYLES: Record<RivalStyle, StyleDef> = {
  activist: { name: 'Activist', line: 'Runs on one cause and hits hard where you are weakest.', rally: 1.25, tv: 0.7, attack: 1.3, signature: 1, income: 0.8 },
  centrist: { name: 'Centrist', line: 'Courts everyone, attacks rarely, collects endorsements.', rally: 1, tv: 1, attack: 0.5, signature: 0.9, income: 1 },
  machine: { name: 'Party machine', line: 'Knows every precinct captain. Turns out the base at home.', rally: 0.9, tv: 0.8, attack: 0.9, signature: 1.1, income: 1.1 },
  outsider: { name: 'Outsider', line: 'Against everyone in office, including the others running.', rally: 1.1, tv: 1, attack: 1.2, signature: 0.8, income: 0.9 },
  selffunder: { name: 'Self-funder', line: 'Spends their own fortune on television.', rally: 0.7, tv: 1.6, attack: 1, signature: 0.6, income: 2.2 },
  technocrat: { name: 'Technocrat', line: 'Publishes plans and goes after the numbers: debt, waste, results.', rally: 0.9, tv: 1, attack: 0.9, signature: 1.1, income: 1 },
};

/** A rival you have faced before, remembered between elections. */
export interface Foe {
  name: string;
  style: RivalStyle;
  /** How much they hold against you: attack ads you ran, races you beat them in. */
  grudge: number;
  years: number[];
  /** Times they beat you. */
  beat: number;
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** A style that fits who they are; no dice, so starting a race draws nothing extra from the game's luck. */
export function styleFor(state: GameState, c: Candidate): RivalStyle {
  if (c.incumbent) return 'machine';
  if (c.id === 'outsider') return hash(c.name) % 2 ? 'selffunder' : 'outsider';
  const m = state.members.find((x) => x.id === c.id);
  if (m) return Math.abs(m.econ + m.soc) / 2 > 0.4 ? 'activist' : hash(c.name) % 2 ? 'centrist' : 'technocrat';
  return (['activist', 'centrist', 'technocrat', 'machine'] as const)[hash(c.name) % 4]!;
}

/** Give every rival in a new race a style, and bring back what old foes remember. */
export function castRivals(state: GameState, race: Race) {
  const foes = state.foes ?? [];
  for (const c of race.candidates) {
    if (c.player) continue;
    const old = foes.find((f) => f.name === c.name);
    c.style = old?.style ?? styleFor(state, c);
    c.grudge = { you: old?.grudge ?? 0 };
    const memory = old ? ` Ran against you in ${old.years.join(' and ')}${old.grudge >= 1 ? ', and has not forgotten it' : ''}.` : '';
    c.blurb = `${c.blurb} ${STYLES[c.style].name}: ${STYLES[c.style].line.toLowerCase()}${memory}`;
  }
}

/** After the votes are counted: who you faced goes into the book. */
export function rememberRivals(state: GameState, race: Race, youWon: boolean) {
  const foes = (state.foes ??= []);
  const year = ymd(race.electionDay).y;
  for (const c of race.candidates) {
    if (c.player || !c.style) continue;
    let f = foes.find((x) => x.name === c.name);
    if (!f) foes.push((f = { name: c.name, style: c.style, grudge: 0, years: [], beat: 0 }));
    if (!f.years.includes(year)) f.years.push(year);
    // Grudges fade by half between races; a defeat at your hands adds to them.
    f.grudge = clamp(0.5 * f.grudge + (c.grudge?.you ?? 0) + (youWon ? 0.5 : 0), 0, 5);
    if (!youWon) f.beat++;
  }
  if (foes.length > 24) foes.splice(0, foes.length - 24);
}

/** The group a rival would accuse you of failing: the unhappiest of any size. */
function sorestGroup(state: GameState): GroupId {
  return [...GROUP_IDS].sort((a, b) => state.politics.approval[a] - state.politics.approval[b])[0]!;
}

export interface RivalMove {
  score: number;
  run: () => string;
}

/**
 * A rival's own moves this week, on top of the rallies and ads every candidate has.
 */
export function styleMoves(state: GameState, race: Race, idx: number): RivalMove[] {
  const c = race.candidates[idx]!;
  const style = c.style ? STYLES[c.style] : undefined;
  if (!style) return [];
  const out: RivalMove[] = [];

  const own = race.placeId === state.placeId;
  // Hitting your record only works on a record voters can see: the place you govern.
  if (state.seat === 'mayor' && own && c.funds >= 2000 && (c.style === 'activist' || c.style === 'technocrat')) {
    const place = placeOf(state);
    const f = finances(place, state.city, driversOf(state.city));
    const debt = c.style === 'technocrat' && f.balance < 0;
    const g = sorestGroup(state);
    out.push({
      score: 0.55 * style.signature * (debt ? 1.2 : clamp((55 - state.politics.approval[g]) / 25, 0.2, 1.2)),
      run: () => {
        c.funds -= 2000;
        for (const w of race.districts) {
          const sh = sharesIn(state, w);
          const hit = debt ? 0.02 + 0.06 * (sh.affluent + sh.business + sh.middle) : 0.012 + 0.1 * sh[g];
          nudgeFav(state, w, -hit);
        }
        return debt ? `${c.name} says you are running ${place.name} into debt.` : `${c.name} says you abandoned ${GROUPS[g].name.toLowerCase()}.`;
      },
    });
  }
  if (c.style === 'machine') {
    // Turning out the base: the districts that already lean their way.
    const base = [...race.districts].sort((a, b) => (c.fav[b] ?? 0) - (c.fav[a] ?? 0)).slice(0, Math.max(1, Math.ceil(race.districts.length / 3)));
    out.push({
      score: 0.5 * style.signature,
      run: () => {
        for (const w of base) c.fav[w] = clamp((c.fav[w] ?? 0) + 0.03, -1, 1);
        return `${c.name}'s precinct captains are knocking doors at home.`;
      },
    });
  }
  if (c.style === 'centrist' || c.style === 'technocrat') {
    out.push({
      score: 0.42 * style.signature,
      run: () => {
        for (const w of race.districts) c.fav[w] = clamp((c.fav[w] ?? 0) + 0.015, -1, 1);
        return c.style === 'centrist' ? `${c.name} picked up an endorsement.` : `${c.name} published a detailed plan. Editorial boards liked it.`;
      },
    });
  }
  return out;
}

/** Whom an attack goes after: the biggest threat above them, made bigger by a grudge. Returns an index into the race's candidates. */
export function attackTarget(race: Race, idx: number, d: number[]): number {
  const c = race.candidates[idx]!;
  let best = -1;
  let score = -Infinity;
  race.candidates.forEach((t, k) => {
    if (k === idx) return;
    const grudge = c.grudge?.[t.player ? 'you' : t.id] ?? 0;
    // An outsider runs against everyone in office as much as against the leader.
    const office = c.style === 'outsider' && t.incumbent ? 0.05 : 0;
    const s = d[k]! - d[idx]! + 0.04 * grudge + office;
    if (s > score) {
      score = s;
      best = k;
    }
  });
  return best;
}

/** Remember an attack: the target now holds it against the attacker. */
export function noteAttack(race: Race, from: number, to: number) {
  const t = race.candidates[to]!;
  const key = race.candidates[from]!.player ? 'you' : race.candidates[from]!.id;
  t.grudge = { ...(t.grudge ?? {}), [key]: (t.grudge?.[key] ?? 0) + 1 };
}
