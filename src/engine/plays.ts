// Campaign moves you design rather than switch on: an ad campaign (which media, about what, where,
// how much, how long), door-knocking (where, how many homes, what you say, who knocks), a rally
// (where, how big, what about), a fundraiser (what kind), get-out-the-vote, and debates you accept
// or turn down and prepare for. Before you book one you see arrows by district; afterwards a
// message gives the exact points, which are never quite what was forecast.
import { clamp } from '../world/model';
import { DIMS, peopleOf } from '../world/people';
import { placeDef } from '../world/places';
import { CAMPAIGN, decided, districtIntention, districtName, reach, strongest, weightOf } from './campaign';
import { gain, message, nudgeFav, nudgeRec, ownerOf, syncRecognition } from './core';
import { addVolunteers, focusOf, liftWithBacker, prospects } from './backing';
import { staffCampaign } from './staff';
import { noteAttack } from './rivalry';
import { edge } from './skills';
import type { Rng } from './rng';
import type { GameState, Race } from './types';

export type Media = 'print' | 'billboard' | 'radio' | 'tv' | 'online' | 'social';
export type Topic = 'self' | 'core' | 'second' | 'attack';
export type Pitch = 'self' | 'core' | 'listen';
export type Size = 'hall' | 'park' | 'arena';
export type Raise = 'small' | 'big' | 'online';

export type PlayDesign =
  | { kind: 'ad'; media: Media[]; topic: Topic; budget: 1 | 2 | 3; districts: string[]; weeks: 1 | 2 | 4; target?: string }
  | { kind: 'doors'; districts: string[]; homes: 300 | 1000 | 3000; pitch: Pitch; who: 'you' | 'volunteers' }
  | { kind: 'rally'; district: string; size: Size; pitch: Pitch }
  | { kind: 'fundraiser'; type: Raise }
  | { kind: 'gotv'; districts: string[]; effort: 1 | 2 }
  | { kind: 'prep' }
  | { kind: 'meet'; who: string; how: MeetHow };

export type MeetHow = 'coffee' | 'dinner' | 'stage' | 'tour';
/** 1.10: meeting the people who could endorse you. Time and capital, never money for them: buying an endorsement is illegal. */
export const MEETS: Record<MeetHow, { name: string; line: string; energy: number; pc: number; funds: number; slots: number; warm: number; lift: number }> = {
  coffee: { name: 'Coffee with their director', line: 'An hour, one on one. Cheap, and a small step.', energy: 3, pc: 2, funds: 0, slots: 1, warm: 0.05, lift: 0 },
  dinner: { name: 'Dinner with their leaders', line: 'Their board at your table: you hear them out, they size you up. You pay for the meal.', energy: 5, pc: 5, funds: 300, slots: 1, warm: 0.11, lift: 0 },
  stage: { name: 'Invite them on stage at a rally', line: 'A seat and a word at your next rally: their people see you together.', energy: 5, pc: 4, funds: 200, slots: 1, warm: 0.08, lift: 0.02 },
  tour: { name: 'Visit their people', line: 'Walk the shop floor, the ward, the union hall. Their members meet you.', energy: 9, pc: 3, funds: 0, slots: 2, warm: 0.08, lift: 0.015 },
};
/** Most a run of meetings can add to the odds of one endorsement; each new meeting with the same people adds less. */
export const MEET_CAP = 0.3;
export const MEET_REPEAT = 0.6;

export interface PlayCost {
  funds: number;
  energy: number;
  pc: number;
  slots: number;
}

/** The action on the calendar each design books as (so the calendar, delegation and saves keep working). */
export const PLAY_DEF: Record<PlayDesign['kind'], string> = { ad: 'tv-ad', doors: 'doors', rally: 'rally', fundraiser: 'fundraiser', gotv: 'gotv', prep: 'debate-prep', meet: 'stakeholder' };

type Aud = Partial<Record<string, number>>;
export const MEDIA: Record<Media, { name: string; line: string; cost: number; rec: number; fav: number; local: boolean; swing: number; aud: Aud }> = {
  print: { name: 'Newspapers and mailers', line: 'Read by older, well-schooled and well-off voters. Can be sent to chosen areas.', cost: 600, rec: 0.008, fav: 0.005, local: true, swing: 0.15, aud: { retired: 1.6, hum: 1.3, sci: 1.2, high: 1.3, students: 0.4, own: 1.2 } },
  billboard: { name: 'Billboards', line: 'Everyone drives past: your name, not your argument.', cost: 900, rec: 0.03, fav: 0.002, local: true, swing: 0.15, aud: {} },
  radio: { name: 'Radio', line: 'Commuters and trades: families, middle incomes. Hard to aim at one area.', cost: 1000, rec: 0.016, fav: 0.006, local: false, swing: 0.2, aud: { tech: 1.4, basic: 1.2, kids: 1.2, midInc: 1.2, students: 0.6 } },
  tv: { name: 'Television', line: 'The biggest reach, mostly older and less-schooled viewers. Expensive and spills everywhere.', cost: 4000, rec: 0.07, fav: 0.022, local: false, swing: 0.2, aud: { retired: 1.5, basic: 1.3, kids: 1.1, students: 0.4 } },
  online: { name: 'Online ads', line: 'Search and news sites: working adults and graduates. Aimed by area.', cost: 800, rec: 0.012, fav: 0.005, local: true, swing: 0.25, aud: { adults: 1.4, hum: 1.2, sci: 1.4, retired: 0.5 } },
  social: { name: 'Social media', line: 'Cheap and personal, young voters and renters. Works on charisma; can go viral or flop.', cost: 500, rec: 0.008, fav: 0.0045, local: true, swing: 0.6, aud: { students: 2, adults: 1.3, rent: 1.3, retired: 0.3 } },
};
export const MEDIA_IDS = Object.keys(MEDIA) as Media[];
export const BUDGETS = [{ name: 'Low', cost: 0.5, k: 0.6 }, { name: 'Medium', cost: 1, k: 1 }, { name: 'High', cost: 2, k: 1.5 }];
export const WEEKS: Record<1 | 2 | 4, number> = { 1: 1, 2: 1.75, 4: 3 };
const FADE: Record<1 | 2 | 4, number> = { 1: 1, 2: 0.88, 4: 0.77 };
export const HOMES: Record<300 | 1000 | 3000, { k: number; slots: number; energy: number; vol: number; funds: number }> = {
  300: { k: 0.45, slots: 3, energy: 8, vol: 8, funds: 150 },
  1000: { k: 1, slots: 6, energy: 16, vol: 25, funds: 400 },
  3000: { k: 2.1, slots: 9, energy: 26, vol: 75, funds: 1000 },
};
export const SIZES: Record<Size, { name: string; line: string; funds: number; energy: number; k: number; vol: number }> = {
  hall: { name: 'A school hall', line: 'A hundred chairs. Easy to fill.', funds: 300, energy: 8, k: 0.6, vol: 3 },
  park: { name: 'A park', line: 'A few hundred people, a stage and a sound system.', funds: 900, energy: 11, k: 1, vol: 6 },
  arena: { name: 'An arena', line: 'Thousands, if they come. Empty seats are news too.', funds: 2500, energy: 16, k: 1.5, vol: 12 },
};
export const RAISES: Record<Raise, { name: string; line: string; energy: number; pc: number; k: number }> = {
  small: { name: 'Small-donor dinner', line: 'A room of supporters at $50 a plate. Safe.', energy: 17, pc: 0, k: 1 },
  big: { name: 'Big-donor reception', line: 'A few wealthy hosts. Twice the money; some risk of a "bought" story.', energy: 12, pc: 3, k: 2.2 },
  online: { name: 'Online drive', line: 'Emails and posts. Little effort; grows with your volunteers and a digital manager.', energy: 4, pc: 0, k: 0.55 },
};
export const PLAYS = { singleCost: 0.7, adWear: 0.3, gotvDays: 21, gotvVol: 20, prepMax: 3, adNoise: 0.2, doorNoise: 0.15, attackBackfire: 0.25 };

// ---------- who can do what ----------

const raceDistricts = (state: GameState) => state.race?.districts ?? [];
const share = (state: GameState, ids: string[]) => {
  const all = raceDistricts(state);
  const tot = all.reduce((a, w) => a + weightOf(state, w), 0) || 1;
  return (ids.length ? ids : all).reduce((a, w) => a + weightOf(state, w), 0) / tot;
};
const isAll = (state: GameState, ids: string[]) => !ids.length || ids.length >= raceDistricts(state).length;
export const gotvOpen = (state: GameState) => !!state.race && state.race.electionDay - state.day <= PLAYS.gotvDays;

export function playCost(state: GameState, d: PlayDesign): PlayCost {
  switch (d.kind) {
    case 'ad': {
      const s = share(state, d.districts);
      const funds = d.media.reduce((a, m) => a + MEDIA[m].cost * (MEDIA[m].local ? Math.max(0.25, s) : Math.max(0.7, s)), 0) * BUDGETS[d.budget - 1]!.cost * d.weeks;
      // A one-district race buys local airtime: a fraction of the price, and the effect is not cut down either.
      const local = raceDistricts(state).length === 1 ? PLAYS.singleCost : 1;
      return { funds: Math.round((funds * local) / 10) * 10, energy: 4, pc: 0, slots: 1 };
    }
    case 'doors': {
      const h = HOMES[d.homes];
      return d.who === 'you' ? { funds: 0, energy: h.energy, pc: 0, slots: h.slots } : { funds: h.funds, energy: 3, pc: 0, slots: 1 };
    }
    case 'rally': {
      const z = SIZES[d.size];
      return { funds: z.funds, energy: z.energy, pc: 0, slots: 1 };
    }
    case 'fundraiser': {
      const r = RAISES[d.type];
      return { funds: 0, energy: r.energy, pc: r.pc, slots: 1 };
    }
    case 'gotv':
      return { funds: (d.effort === 2 ? 500 : 200) * Math.max(1, d.districts.length || raceDistricts(state).length), energy: 5, pc: 0, slots: 1 };
    case 'prep':
      return { funds: 0, energy: 6, pc: 0, slots: 2 };
    case 'meet': {
      const m = MEETS[d.how];
      return { funds: m.funds, energy: m.energy, pc: m.pc, slots: m.slots };
    }
  }
}

/** Why a design can't be booked, before money and the calendar are checked. */
export function playRuleError(state: GameState, d: PlayDesign): string | undefined {
  const race = state.race;
  if (d.kind !== 'fundraiser' && !race) return 'Only during a campaign';
  const plat = state.platform;
  switch (d.kind) {
    case 'ad':
      if (!d.media.length) return 'Pick at least one medium';
      if (d.topic === 'core' && !plat?.core.length) return 'Set your platform first';
      if (d.topic === 'second' && !plat?.second.length) return 'You have no secondary items';
      if (d.topic === 'attack' && !race!.candidates.some((c) => !c.player && (!d.target || c.id === d.target))) return 'Nobody to attack';
      return undefined;
    case 'doors':
      if (d.who === 'you' && !state.candidate) return 'You knock doors yourself only when you hold no office';
      if (d.who === 'volunteers' && (race!.volunteers ?? 0) < HOMES[d.homes].vol) return `Needs ${HOMES[d.homes].vol} volunteers`;
      if (d.pitch === 'core' && !plat?.core.length) return 'Set your platform first';
      return undefined;
    case 'rally':
      if (d.pitch === 'core' && !plat?.core.length) return 'Set your platform first';
      return undefined;
    case 'gotv': {
      if (!gotvOpen(state)) return `Only in the last ${PLAYS.gotvDays / 7} weeks`;
      const n = d.districts.length || race!.districts.length;
      if ((race!.volunteers ?? 0) < PLAYS.gotvVol * Math.min(n, 4)) return `Needs ${PLAYS.gotvVol * Math.min(n, 4)} volunteers`;
      return undefined;
    }
    case 'prep':
      if (!nextDebate(state)) return 'No debate accepted';
      if ((race!.prep ?? 0) >= PLAYS.prepMax) return 'As ready as you can be';
      return undefined;
    case 'meet': {
      const p = prospects(state).find((x) => x.id === d.who);
      if (!p) return 'Pick who to meet';
      if (p.status === 'backing') return 'Already backing you';
      if (p.status === 'against') return 'Backing someone else';
      if ((race!.warm?.[d.who] ?? 0) >= MEET_CAP) return 'They have heard all you can say';
      if (state.schedule.some((a) => a.play?.kind === 'meet' && a.play.who === d.who)) return 'A meeting with them is already booked';
      return undefined;
    }
  }
  return undefined;
}

// ---------- what a design does ----------

/** How much more (or less) a medium's audience lives in a district than in the place as a whole. */
function audience(state: GameState, m: Media, id: string): number {
  const aud = MEDIA[m].aud;
  if (!Object.keys(aud).length) return 1;
  const owner = ownerOf(state, id);
  if (owner.id !== state.placeId) return 1;
  const fit = (w: string) => {
    const p = peopleOf(owner, state.city, w);
    let x = 0;
    let n = 0;
    for (const dim of DIMS) {
      if (!dim.segs.some((s) => aud[s.id] !== undefined)) continue;
      x += dim.segs.reduce((a, s, k) => a + p.share[dim.id][k]! * (aud[s.id] ?? 1), 0);
      n++;
    }
    return n ? x / n : 1;
  };
  const mean = owner.districts.reduce((a, d) => a + d.weight * fit(d.id), 0) / owner.districts.reduce((a, d) => a + d.weight, 0);
  return fit(id) / mean;
}

const topicK = (t: Topic | Pitch) => (t === 'core' ? { rec: 0.75, fav: 1.6 } : t === 'second' ? { rec: 0.85, fav: 1.3 } : t === 'listen' ? { rec: 0.6, fav: 1.5 } : { rec: 1, fav: 1 });
const A = (state: GameState) => CAMPAIGN.actions * (state.candidate ? CAMPAIGN.fullTime : 1);

/** One week of an ad campaign: the share of the whole that lands each day is applied by the daily tick. */
function adWeek(state: GameState, race: Race, d: Extract<PlayDesign, { kind: 'ad' }>, k: number) {
  const where = isAll(state, d.districts) ? race.districts : d.districts;
  const mix = Math.pow(0.9, d.media.length - 1);
  const b = BUDGETS[d.budget - 1]!.k;
  for (const m of d.media) {
    const M = MEDIA[m];
    const worn = 1 / (1 + PLAYS.adWear * (race.adWeeks?.[m] ?? 0));
    const skill = m === 'social' ? 1 + 0.4 * edge(state, 'charisma', 'looks') : 1;
    const dig = (m === 'social' || m === 'online') && focusOf(state) === 'digital' ? 1.3 : m === 'tv' && focusOf(state) === 'digital' ? 1.15 : 1;
    const base = A(state) * b * mix * worn * skill * dig * k;
    const targets = M.local ? where : race.districts;
    for (const w of targets) {
      const spill = M.local || where.includes(w) ? 1 : 0.6;
      const au = audience(state, m, w) * spill;
      if (d.topic === 'attack') {
        const t = race.candidates.find((c) => c.id === d.target) ?? race.candidates[strongest(state, race)]!;
        t.fav[w] = clamp((t.fav[w] ?? 0) - 1.6 * (M.fav + M.rec * 0.2) * base * au, -1, 1);
        nudgeFav(state, w, -0.18 * M.fav * base * au);
      } else {
        const tk = topicK(d.topic);
        nudgeRec(state, w, M.rec * tk.rec * base * au);
        nudgeFav(state, w, M.fav * tk.fav * base * au);
      }
    }
  }
}

/** What a design does right away (an ad only starts running). `k` is the luck of the day: 1 is the forecast. */
function applyNow(state: GameState, d: PlayDesign, k: number, rng?: Rng): string {
  const race = state.race;
  switch (d.kind) {
    case 'doors': {
      if (!race) return '';
      const H = HOMES[d.homes];
      const who = d.who === 'you' ? 1 + 0.35 * edge(state, 'charisma') : 0.75 * (focusOf(state) === 'field' ? 1.25 : 1);
      const tk = topicK(d.pitch);
      const where = isAll(state, d.districts) ? race.districts : d.districts;
      const per = (H.k * who * A(state) * k) / Math.sqrt(where.length);
      for (const w of where) {
        reach(race, w, (x, f) => {
          nudgeRec(state, x, 0.08 * tk.rec * per * f);
          nudgeFav(state, x, 0.09 * tk.fav * per * f);
        });
      }
      if (d.who === 'you') addVolunteers(state, Math.round(H.vol / 8));
      race.tokens = Math.min(6, race.tokens + (d.homes >= 1000 ? 1 : 0));
      syncRecognition(state);
      return `${d.who === 'you' ? 'You' : 'Your volunteers'} knocked on ${d.homes.toLocaleString('en-US')} doors in ${where.length === race.districts.length && where.length > 1 ? 'every area' : where.map((w) => districtName(state, w)).join(', ')}${d.pitch === 'listen' ? ', mostly listening' : ''}.`;
    }
    case 'rally': {
      if (!race) return '';
      const z = SIZES[d.size];
      const rec = state.opinion[d.district]?.rec ?? 0;
      const flop = d.size === 'arena' && rng ? rng.next() < clamp((0.4 - rec) * 2, 0, 0.6) : false;
      const tk = topicK(d.pitch);
      const s = z.k * A(state) * k * (flop ? 0.4 : 1) * (1 + 0.3 * edge(state, 'charisma', 'oratory'));
      reach(race, d.district, (x, f) => {
        nudgeRec(state, x, 0.12 * tk.rec * s * f);
        nudgeFav(state, x, (flop ? -0.01 : 0.05 * tk.fav * s) * f);
      });
      syncRecognition(state);
      const v = addVolunteers(state, flop ? 1 : z.vol);
      return flop ? `Rows of empty seats in ${districtName(state, d.district)}. The papers ran the photo.` : `A good crowd at ${z.name.toLowerCase()} in ${districtName(state, d.district)}. ${v} signed up to volunteer.`;
    }
    case 'gotv': {
      if (!race) return '';
      const where = isAll(state, d.districts) ? race.districts : d.districts;
      race.gotv = race.gotv ?? {};
      for (const w of where) {
        const before = race.gotv[w] ?? 0;
        nudgeFav(state, w, (0.012 * d.effort * k) / (1 + before));
        race.gotv[w] = before + d.effort;
      }
      const teams = Math.max(1, Math.round((d.effort * Math.min(where.length, 4)) / 2));
      race.tokens = Math.min(8, race.tokens + teams);
      return `Phone banks${d.effort === 2 ? ' and rides to the polls' : ''} in ${where.length === race.districts.length && where.length > 1 ? 'every area' : where.map((w) => districtName(state, w)).join(', ')}. ${teams} more team${teams > 1 ? 's' : ''} for Election Day.`;
    }
    case 'prep': {
      if (!race) return '';
      race.prep = Math.min(PLAYS.prepMax, (race.prep ?? 0) + 1);
      return `Mock debates with your staff. Ready level ${race.prep} of ${PLAYS.prepMax}.`;
    }
    case 'meet':
      return race ? meetNow(state, d) : '';
  }
  return '';
}

// ---------- forecast and report ----------

/** Your share of the decided vote in each district of the race, in points. */
function shares(state: GameState): Record<string, number> {
  const race = state.race;
  if (!race) return {};
  return Object.fromEntries(race.districts.map((w) => [w, decided(districtIntention(state, race, w).shares)[0]! * 100]));
}
const diff = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries(Object.keys(a).map((w) => [w, (b[w] ?? 0) - a[w]!]));

/** Arrows for a design: what it should move, by district, in points of your vote share. */
export function playForecast(state: GameState, d: PlayDesign): Record<string, number> {
  if (!state.race || d.kind === 'fundraiser' || d.kind === 'prep' || d.kind === 'meet') return {};
  const s = structuredClone(state);
  const before = shares(s);
  // Ads land day by day while opinion fades a little, so a long run lands below its sum.
  if (d.kind === 'ad') adWeek(s, s.race!, d, WEEKS[d.weeks] * FADE[d.weeks]);
  else applyNow(s, d, 1);
  return diff(before, shares(s));
}

/** Vote-share points to arrows: under a tenth of a point is flat, one point or more is two. */
export const playArrows = (x: number) => (x >= 1 ? 2 : x >= 0.1 ? 1 : x <= -1 ? -2 : x <= -0.1 ? -1 : 0);

function report(state: GameState, title: string, line: string, moved: Record<string, number>, forecast: Record<string, number>) {
  const rows = Object.entries(moved)
    .filter(([, x]) => Math.abs(x) >= 0.05)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .map(([w, x]) => `${districtName(state, w)} ${x > 0 ? '+' : ''}${x.toFixed(1)}${!playArrows(forecast[w] ?? 0) && Math.abs(x) < 0.5 ? ' (unexpected)' : ''}`);
  message(state, { title, line, body: rows.length ? `Your share of the vote, in points:\n${rows.join('\n')}` : 'It made no difference anyone could measure.', kind: 'action' });
}

/** Run a booked design. Ads start running; everything else lands now and reports. */
export function runPlay(state: GameState, rng: Rng, d: PlayDesign): string {
  const race = state.race;
  if (d.kind === 'fundraiser') return '';
  if (!race) return 'The campaign is over.';
  if (d.kind === 'ad') {
    const swing = Math.max(...d.media.map((m) => MEDIA[m].swing));
    const luck = clamp(1 + (rng.next() * 2 - 1) * swing * 1.5, 0.2, 2.2);
    const days = d.weeks * 7;
    race.running = [...(race.running ?? []), { design: d, days, left: days, luck, moved: {}, forecast: playForecast(state, d) }];
    for (const m of d.media) race.adWeeks = { ...(race.adWeeks ?? {}), [m]: (race.adWeeks?.[m] ?? 0) + d.weeks };
    if (d.topic === 'attack') {
      const t = race.candidates.findIndex((c) => c.id === d.target);
      noteAttack(race, race.candidates.findIndex((c) => c.player), t > 0 ? t : strongest(state, race));
      gain(state, { integrity: -1 - d.weeks / 2 });
    }
    return `Your ads start today and run ${d.weeks === 1 ? 'a week' : `${d.weeks} weeks`}.`;
  }
  const forecast = playForecast(state, d);
  const before = shares(state);
  const luck = clamp(1 + (rng.next() * 2 - 1) * PLAYS.doorNoise * 1.7, 0.4, 1.6);
  const line = applyNow(state, d, luck, rng);
  if (d.kind !== 'prep' && d.kind !== 'meet') report(state, d.kind === 'doors' ? 'Door-knocking: how it landed' : d.kind === 'rally' ? 'Rally: how it landed' : 'Get out the vote: how it landed', line, diff(before, shares(state)), forecast);
  return d.kind === 'prep' || d.kind === 'meet' ? line : '';
}

/** Each day: running ads land a little more; when one ends, the exact result. */
export function tickPlays(state: GameState, rng: Rng) {
  const race = state.race;
  if (!race?.running?.length) return;
  for (const r of race.running) {
    const before = shares(state);
    adWeek(state, race, r.design, (WEEKS[r.design.weeks] / r.days) * r.luck);
    const moved = diff(before, shares(state));
    for (const [w, x] of Object.entries(moved)) r.moved[w] = (r.moved[w] ?? 0) + x;
    r.left--;
  }
  syncRecognition(state);
  for (const r of race.running.filter((x) => x.left <= 0)) {
    const d = r.design;
    let line = `${d.media.map((m) => MEDIA[m].name.toLowerCase()).join(', ')} · ${d.weeks === 1 ? 'one week' : `${d.weeks} weeks`}.`;
    if (d.topic === 'attack' && rng.next() < PLAYS.attackBackfire) {
      for (const w of race.districts) {
        const before = decided(districtIntention(state, race, w).shares)[0]! * 100;
        nudgeFav(state, w, -0.02);
        r.moved[w] = (r.moved[w] ?? 0) + decided(districtIntention(state, race, w).shares)[0]! * 100 - before;
      }
      line += ' It backfired: people talked more about the tone than about your opponent.';
    }
    report(state, 'Your ads: how they landed', `Your ${d.topic === 'attack' ? 'attack ' : ''}ad campaign has finished: ${line}`, r.moved, r.forecast);
  }
  race.running = race.running.filter((x) => x.left > 0);
}

// ---------- debates ----------

export interface Debate {
  day: number;
  host: string;
  /** How much it matters: the televised one is 1. */
  weight: number;
  status: 'invited' | 'accepted' | 'declined' | 'held';
}

/** Two to three invitations, the main televised debate last. */
export function inviteDebates(state: GameState, race: Race) {
  if (!race.debateDay || race.debates) return;
  const big = race.districts.length > 6;
  const place = placeDef(race.placeId);
  const invited = 'invited' as const;
  const list: Debate[] = [
    { day: Math.max(state.day + 7, race.debateDay - 28), host: big ? 'The League of Women Voters forum' : `The ${place.name} library forum`, weight: 0.5, status: invited },
    { day: Math.max(state.day + 8, race.debateDay - 14), host: big ? 'The Chamber of Commerce debate' : 'The Rotary Club breakfast debate', weight: 0.6, status: invited },
    { day: race.debateDay, host: big ? 'The statewide televised debate' : 'The local TV debate', weight: 1, status: invited },
  ].filter((x, i, a) => x.day < race.electionDay && a.findIndex((z) => z.day === x.day) === i);
  race.debates = list;
}

export const nextDebate = (state: GameState) => state.race?.debates?.filter((x) => x.status === 'accepted' && x.day > state.day).sort((a, b) => a.day - b.day)[0];

export function answerDebate(prev: GameState, index: number, accept: boolean): GameState {
  const x = prev.race?.debates?.[index];
  if (!x || x.status === 'held' || x.day <= prev.day) return prev;
  const state = structuredClone(prev);
  state.race!.debates![index]!.status = accept ? 'accepted' : 'declined';
  return state;
}

/** Today's debate: true when you are on stage (the caller asks you how to play it). One you turned down is an empty chair. */
export function debateToday(state: GameState): boolean {
  const race = state.race;
  if (!race) return false;
  if (!race.debates) return race.debateDay === state.day;
  let on = false;
  for (const x of race.debates) {
    if (x.day !== state.day || x.status === 'held') continue;
    if (x.status === 'accepted') {
      on = true;
      race.debateNow = { weight: x.weight, prep: race.prep ?? 0 };
      race.prep = 0;
    } else {
      for (const w of race.districts) {
        for (const c of race.candidates) if (!c.player) c.rec[w] = clamp((c.rec[w] ?? 0) + 0.03 * x.weight * (1 - (c.rec[w] ?? 0)), 0, 1);
        nudgeFav(state, w, -0.01 * x.weight);
      }
      race.log.unshift({ day: state.day, text: `${x.host}: your opponents debated an empty chair.` });
    }
    x.status = 'held';
  }
  return on;
}

/** What a meeting adds to the odds that they endorse you: skill and a campaign manager help; the same people again, less. */
export function meetGain(state: GameState, d: Extract<PlayDesign, { kind: 'meet' }>): number {
  const m = MEETS[d.how];
  const n = state.race?.met?.[d.who] ?? 0;
  const now = state.race?.warm?.[d.who] ?? 0;
  const k = (1 + 0.5 * edge(state, 'charisma', 'negotiation') + 0.5 * staffCampaign(state)) * MEET_REPEAT ** n;
  return Math.max(0, Math.min(MEET_CAP - now, m.warm * k));
}

function meetNow(state: GameState, d: Extract<PlayDesign, { kind: 'meet' }>): string {
  const race = state.race!;
  const p = prospects(state).find((x) => x.id === d.who);
  if (!p) return '';
  const got = meetGain(state, d);
  race.warm = { ...(race.warm ?? {}), [d.who]: (race.warm?.[d.who] ?? 0) + got };
  race.met = { ...(race.met ?? {}), [d.who]: (race.met?.[d.who] ?? 0) + 1 };
  // Someone who said no hears you out again: you may ask once more.
  let reopened = '';
  if (race.backers?.[d.who] === 'declined') {
    delete race.backers[d.who];
    reopened = ' They will hear a new ask.';
  }
  const m = MEETS[d.how];
  if (m.lift && p.kind === 'lobby') liftWithBacker(state, d.who, m.lift);
  if (d.who.startsWith('party-') && state.player.party === d.who.slice(6)) state.partyTies = Math.min(100, (state.partyTies ?? 0) + 3);
  const after = prospects(state).find((x) => x.id === d.who)!;
  message(state, { title: `${m.name}: ${p.name}`, line: `Their odds of endorsing you rose ${Math.round(got * 100)} points, to ${Math.round(after.chance * 100)}%.${reopened}`, kind: 'result' });
  return `${p.name}: +${Math.round(got * 100)} points.`;
}
