import { credit, progress } from './spotlight';
// F02, first slice: "plan my week". A template books the coming seven days the way you would by
// hand: the same activities, the same costs, the same rules (it calls scheduleAction). Better
// staff choose better targets; nobody books anything you could not have booked yourself.
import { actionDef } from '../data/actions';
import { GROUP_IDS } from '../world/groups';
import { slotDay, slotOf, weekday } from './calendar';
import { districtApproval, electorate, placeOf } from './core';
import { slotError } from './schedule';
import { actionError, cancelAction, scheduleAction } from './sim';
import type { GameState } from './types';

export type WeekPlan = 'district' | 'campaign' | 'relations' | 'rest' | 'mix';

export const WEEK_PLANS: { id: WeekPlan; name: string; line: string }[] = [
  { id: 'mix', name: 'Build momentum', line: 'Mix outreach, allies, media and fundraising. Prioritize work that earns a new Spotlight mark.' },
  { id: 'district', name: 'A week with the voters', line: 'Town halls or office hours where you are weakest, a meeting with the unhappiest group, an interview.' },
  { id: 'campaign', name: 'A campaign week', line: 'Rallies and doors where the race is closest, a fundraiser, an ad if the money is there.' },
  { id: 'relations', name: 'A week for colleagues', line: 'Coffee with the members who like you least, and a trade of votes.' },
  { id: 'rest', name: 'A quiet week', line: 'Time off, and nothing else. Energy comes back.' },
];

/** Who has the chief of staff's job: they pick the targets. Without one, you get the obvious ones. */
const hasChief = (s: GameState) => !!s.staff?.hired.some((x) => x.role === 'chief');

/** Where you are weakest: the district with the least approval (in a race, the least warmth). */
function weakestDistricts(s: GameState): string[] {
  const p = placeOf(s);
  const ids = s.race ? s.race.districts : p.districts.map((d) => d.id);
  const score = (id: string) => (s.race ? (s.opinion[id]?.rec ?? 0) * 0.5 + (s.opinion[id]?.fav ?? 0) : districtApproval(s, id));
  return [...ids].sort((a, b) => score(a) - score(b));
}

/** What a template would book: activity ids with their targets, in order of importance. */
function wishes(s: GameState, plan: WeekPlan): { defId: string; target: Record<string, unknown> }[] {
  const weak = weakestDistricts(s);
  // A chief of staff looks past the obvious first choice to where it would count most.
  const d0 = (hasChief(s) && weak.length > 2 ? weak[1] : weak[0]) ?? weak[0];
  const sh = electorate(s);
  const angry = [...GROUP_IDS].filter((g) => sh[g] >= 0.08).sort((a, b) => s.politics.approval[a] - s.politics.approval[b])[0];
  const cold = [...s.members].sort((a, b) => a.rel - b.rel);
  const exec = s.seat === 'mayor';
  switch (plan) {
    case 'mix': {
      const tasks = [
        s.race ? { defId: 'doors', target: { districtId: weak[0] } } : exec ? { defId: 'town-hall', target: { districtId: weak[0] } } : { defId: 'office-hours', target: {} },
        { defId: 'coffee', target: { memberId: cold[0]!.id } },
        { defId: exec ? 'press-conf' : 'press', target: {} },
        { defId: 'fundraiser', target: {} },
      ];
      const p = progress(s);
      const remaining = tasks.filter(t => !p.earned.includes(credit[t.defId]!) && !s.schedule.some(a => credit[a.defId] === credit[t.defId]));
      return remaining.slice(0, Math.max(1, p.goal - p.earned.length));
    }
    case 'district':
      return [
        exec ? { defId: 'town-hall', target: { districtId: weak[0] } } : { defId: 'office-hours', target: {} },
        { defId: 'meet', target: { targetId: angry ? `group:${angry}` : `district:${weak[0]}` } },
        ...exec ? [{ defId: 'press-conf', target: {} }] : [],
        { defId: 'press', target: {} },
      ];
    case 'campaign':
      return [
        { defId: 'rally', target: { districtId: weak[0] } },
        { defId: 'doors', target: { districtId: d0 } },
        { defId: 'fundraiser', target: {} },
        { defId: 'rally', target: { districtId: weak[1] ?? weak[0] } },
        { defId: 'tv-ad', target: {} },
      ];
    case 'relations':
      return [
        ...cold.slice(0, 2).map((m) => ({ defId: 'coffee', target: { memberId: m.id } })),
        ...(cold[2] ? [{ defId: 'deal', target: { memberId: cold[2].id } }] : []),
      ];
    case 'rest':
      return [{ defId: 'rest', target: {} }];
  }
}

export interface PlanResult {
  state: GameState;
  booked: string[];
  /** What it could not fit, and why. */
  skipped: string[];
}

/** Book a week from a template. Each booking goes through the same checks as booking by hand; a war chest or energy that runs out stops it. */
export function planWeek(prev: GameState, plan: WeekPlan): PlanResult {
  let s = prev;
  const out: PlanResult = { state: prev, booked: [], skipped: [] };
  if (!plansFor(prev).includes(plan)) return { ...out, skipped: ['Only during a campaign'] };
  const end = slotOf(prev.day + 8, 0);
  const used = new Set<number>();
  for (const w of wishes(prev, plan)) {
    const def = actionDef(w.defId);
    const err = actionError(s, w.defId);
    if (err) {
      out.skipped.push(`${def.name}: ${err.toLowerCase()}`);
      continue;
    }
    // One thing a day, weekdays first, so the free parts of each day give your energy back.
    let slot: number | undefined;
    const fits = (x: number) => !slotError(s, w.defId, x) && !actionError(s, w.defId, x);
    for (const weekends of [false, true]) {
      for (let d = prev.day + 1; d <= prev.day + 7 && slot === undefined; d++) {
        const wd = weekday(d);
        if (used.has(d) || (!weekends && (wd === 0 || wd === 6))) continue;
        for (let part = 0; part < 3 && slot === undefined; part++) if (slotOf(d, part) < end && fits(slotOf(d, part))) slot = slotOf(d, part);
      }
      if (slot !== undefined) break;
    }
    if (slot === undefined) {
      out.skipped.push(`${def.name}: no room this week`);
      continue;
    }
    const next = scheduleAction(s, w.defId, w.target, slot);
    if (next === s) {
      out.skipped.push(`${def.name}: not possible`);
      continue;
    }
    s = next;
    for (let d = slotDay(slot); d <= slotDay(slot + Math.max(1, def.slots) - 1); d++) used.add(d);
    out.booked.push(def.name);
  }
  out.state = s;
  return out;
}

/** Cancel everything of your own in the coming week that has not started. What it cost comes back. */
export function clearWeek(prev: GameState): PlanResult {
  let s = prev;
  const names: string[] = [];
  for (;;) {
    const i = s.schedule.findIndex((a) => !a.background && slotDay(a.slot) > s.day && slotDay(a.slot) <= s.day + 7);
    if (i < 0) break;
    const name = actionDef(s.schedule[i]!.defId).name;
    const next = cancelAction(s, i);
    if (next === s) break;
    names.push(name);
    s = next;
  }
  return { state: s, booked: names, skipped: [] };
}

/** Templates that make sense now. */
export const plansFor = (s: GameState): WeekPlan[] => WEEK_PLANS.map((p) => p.id).filter((id) => id !== 'campaign' || !!s.race);



// ---------- F02: standing mandates ----------

export type MandateLevel = 'off' | 'recommend' | 'act';
export interface Mandate {
  level: MandateLevel;
  /** At most this much from the war chest in one week, in the units the war chest is kept in. */
  cap: number;
}
export const MANDATE_CAPS = [0, 1000, 3000] as const;

/** What your staff would do with next week: rest when you are worn out, campaign in a race, mend fences when lawmakers are angry, else the voters. */
export function recommendPlan(s: GameState): { plan: WeekPlan; why: string } {
  if (s.stats.energy < 35) return { plan: 'rest', why: `your energy is ${s.stats.energy.toFixed(0)}` };
  if (s.race) return { plan: 'campaign', why: 'you are in a race' };
  const cold = s.members.filter((m) => m.rel < 0).length > s.members.length / 2;
  if (s.politics.anger >= 20 || cold) return { plan: 'relations', why: s.politics.anger >= 20 ? 'lawmakers are angry' : 'most lawmakers are cool toward you' };
  return { plan: 'district', why: 'nothing more pressing' };
}

/** Why your staff cannot act on their own, if they cannot. */
export function mandateError(s: GameState): string | undefined {
  if (!hasChief(s)) return 'Only a chief of staff books your week for you';
  return undefined;
}

/**
 * On Monday, with a mandate to act and an empty week ahead: the chief of staff books the recommended
 * week, unless it would cost more than the cap. Never votes, signs, decrees, hires or goes to war:
 * only the same bookings you could make on the Calendar. Returns the new state and what was done.
 */
export function actOnMandate(s: GameState): { state: GameState; note?: string } {
  const m = s.mandate;
  if (!m || m.level !== 'act' || mandateError(s) || s.pending || s.gameOver) return { state: s };
  const ahead = s.schedule.some((a) => !a.background && slotDay(a.slot) > s.day && slotDay(a.slot) <= s.day + 7);
  if (ahead) return { state: s };
  const { plan, why } = recommendPlan(s);
  const r = planWeek(s, plan);
  const spent = s.stats.funds - r.state.stats.funds;
  const name = WEEK_PLANS.find((p) => p.id === plan)!.name.toLowerCase();
  if (spent > m.cap) return { state: s, note: `Your chief of staff did not book ${name}: it would cost more than you allowed.` };
  if (!r.booked.length) return { state: s };
  return { state: r.state, note: `Your chief of staff booked ${name} (${why}): ${r.booked.join(', ')}. Change it on the Calendar.` };
}
