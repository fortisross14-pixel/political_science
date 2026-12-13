// Appointees: the people who run your departments (a cabinet, at the top). How good they are
// decides how much of every dollar turns into results. Names are fictional.
import { clamp } from '../world/model';
import { tierOf } from '../world/places';
import type { IndicatorId, PlaceDef } from '../world/types';
import { gain, message, placeOf, push } from './core';
import { makeRng, pick, type Rng } from './rng';
import type { Appointee, GameState, PostId, Team } from './types';

export const POSTS: { id: PostId; ind: IndicatorId[]; titles: [string, string, string]; nationOnly?: boolean }[] = [
  { id: 'safety', ind: ['safety'], titles: ['Public Safety Director', 'Public Safety Commissioner', 'Secretary of Defense'] },
  { id: 'health', ind: ['health', 'safetyNet'], titles: ['Health & Services Director', 'Health Commissioner', 'Secretary of Health'] },
  { id: 'works', ind: ['roads', 'transit'], titles: ['Public Works Director', 'Transportation Commissioner', 'Secretary of Transportation'] },
  { id: 'education', ind: ['schools', 'parks'], titles: ['Schools & Parks Director', 'Education Commissioner', 'Secretary of Education'] },
  { id: 'economy', ind: ['economy'], titles: ['Development Director', 'Commerce Commissioner', 'Treasury Secretary'] },
  { id: 'world', ind: ['standing'], titles: ['', '', 'Secretary of State'], nationOnly: true },
];

const NAMES = [
  'Maria Delgado', 'Tom Hennessey', 'Priya Raman', 'Walt Kozlowski', 'Denise Carter', 'Brian Ostrander', 'Kim Nguyen', 'Ray Thibodeau',
  'Angela Ruiz', 'Gary Lamb', 'Nadia Hassan', 'Jim Bouchard', 'Lori Fitzgerald', 'Marcus Webb', 'Helen Sorensen', 'Dave Ruffo',
  'Tasha Greene', 'Paul Ducharme', 'Irene Castellanos', 'Victor Oyelaran', 'Beth Mulroney', 'Samir Haddad', 'Joyce Pemberton', 'Andre Baptiste',
  'Colleen Faherty', 'Ming Zhao', 'Russell Drummond', 'Fatima Qureshi', 'Leon Abramowitz', 'Carla Montoya', 'Hugh Stanfield', 'Renata Oliveira',
];

export const postsOf = (place: PlaceDef) => POSTS.filter((p) => !p.nationOnly || place.level === 'nation');
export const postTitle = (place: PlaceDef, id: PostId) => POSTS.find((p) => p.id === id)!.titles[{ local: 0, state: 1, nation: 2 }[tierOf(place)]]!;

function makeAppointee(rng: Rng, day: number, quality: number, used: Set<string>): Appointee {
  const free = NAMES.filter((n) => !used.has(n));
  const name = pick(rng, free.length ? free : NAMES);
  used.add(name);
  return {
    id: `a${Math.floor(rng.next() * 1e9)}`, name,
    competence: clamp(Math.round(1.5 + rng.next() * 3 + quality), 1, 5),
    loyalty: clamp(0.35 + rng.next() * 0.6, 0, 1),
    scandal: rng.next() ** 2,
    since: day,
  };
}

function namesInUse(team: Team): Set<string> {
  const used = new Set<string>();
  for (const a of Object.values(team.posts)) if (a) used.add(a.name);
  for (const list of Object.values(team.shortlist)) for (const a of list) used.add(a.name);
  return used;
}

const shortlist = (rng: Rng, day: number, used: Set<string>) => [makeAppointee(rng, day, 0.6, used), makeAppointee(rng, day, 0, used), makeAppointee(rng, day, -0.4, used)];

/** You inherit your predecessor's people; they are rarely the best. */
export function newTeam(place: PlaceDef, rng: Rng, day: number): Team {
  const team: Team = { posts: {}, shortlist: {} as Team['shortlist'] };
  const used = new Set<string>();
  for (const p of postsOf(place)) team.posts[p.id] = makeAppointee(rng, day, -0.2, used);
  for (const p of postsOf(place)) team.shortlist[p.id] = shortlist(rng, day, used);
  return team;
}

/** What your people add to (or take from) where each service is heading. An empty post drifts badly. */
export function teamExtra(state: GameState): Partial<Record<IndicatorId, number>> {
  const out: Partial<Record<IndicatorId, number>> = {};
  if (!state.team) return out;
  for (const p of postsOf(placeOf(state))) {
    const a = state.team.posts[p.id];
    const v = a ? (a.competence - 3) * 2 : -4;
    for (const i of p.ind) out[i] = (out[i] ?? 0) + v;
  }
  return out;
}

/** Before you hire, a résumé only tells you roughly how good someone is. */
export function competenceRange(a: Appointee): [number, number] {
  return [Math.max(1, a.competence - 1), Math.min(5, a.competence + (a.competence % 2 === 0 ? 0 : 1))];
}

export const APPOINT_COST = 10;

export function appointError(state: GameState): string | undefined {
  if (state.seat !== 'mayor' || !state.team) return 'Only the executive appoints';
  if (state.stats.pc < APPOINT_COST) return 'Not enough political capital';
  if (state.pending || state.gameOver) return 'Not now';
  return undefined;
}

/** Name someone to a post. Above the local level the legislature must confirm, and an angry one won't. */
export function appoint(prev: GameState, post: PostId, candidateId: string): GameState {
  const cand = prev.team?.shortlist[post]?.find((c) => c.id === candidateId);
  if (appointError(prev) || !cand) return prev;
  const state = structuredClone(prev);
  const team = state.team!;
  const place = placeOf(state);
  const rng = makeRng(state.seed);
  gain(state, { pc: -APPOINT_COST });
  const title = postTitle(place, post);
  const rejected = place.level && rng.next() < clamp((state.politics.anger - 25) / 50, 0, 0.9);
  if (rejected) {
    team.shortlist[post] = team.shortlist[post]!.filter((c) => c.id !== candidateId);
    message(state, { title: `${cand.name} was not confirmed`, line: `They voted down your pick for ${title}. Mend fences, or try someone else.`, kind: 'result' });
  } else {
    const old = team.posts[post];
    team.posts[post] = { ...cand, since: state.day };
    team.shortlist[post] = [];
    team.shortlist[post] = shortlist(rng, state.day, namesInUse(team));
    message(state, { title: `${cand.name} is your new ${title}`, line: old ? `${old.name} is out.` : 'The post is filled.', kind: 'result' });
  }
  state.seed = rng.seed();
  return state;
}

/** Each day, a small chance that someone is caught out or walks. Returns why the clock should stop. */
export function tickTeam(state: GameState, rng: Rng): string | undefined {
  const team = state.team;
  if (!team) return undefined;
  for (const p of postsOf(placeOf(state))) {
    const a = team.posts[p.id];
    if (!a) continue;
    if (rng.next() < a.scandal * 0.0005) {
      push(state, { kind: 'event', eventId: 'team-scandal', post: p.id });
      return `A scandal: ${a.name}`;
    }
    if (rng.next() < (1 - a.loyalty) * 0.0003) {
      push(state, { kind: 'event', eventId: 'team-quits', post: p.id });
      return `${a.name} wants to leave`;
    }
  }
  return undefined;
}

/** Outcome of an event about one of your people. */
export function applyTeamFx(state: GameState, post: PostId | undefined, fx: { fire?: boolean; loyalty?: number }) {
  const team = state.team;
  if (!team || !post) return;
  const a = team.posts[post];
  if (!a) return;
  if (fx.fire) {
    team.posts[post] = undefined;
    message(state, { title: `${a.name} is out`, line: `You have no ${postTitle(placeOf(state), post)}. Appoint one in Team.`, kind: 'info' });
    return;
  }
  if (fx.loyalty) a.loyalty = clamp(a.loyalty + fx.loyalty, 0, 1);
  a.scandal *= 0.5;
}
