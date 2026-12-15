// Bots that play the game, for the balance tests. The game itself never imports this.
import { answerWorks } from './works';
import { answerOffer } from './lobby';
import { answerCrisis } from './wars';
import { eventDef } from '../data/events';
import { leversOf } from '../world/levers';
import { drivers, finances, outlook } from '../world/model';
import { isNation, placeDef } from '../world/places';
import { chamber, councilForecast, possibleMoves, support } from '../world/politics';
import type { IndicatorId } from '../world/types';
import { answerOpening, chooseDebate, decided, districtIntention, evOf, nightAdvance } from './campaign';
import { officeScore } from './legacy';
import { askEndorsement, pledgeError, pledgeOffers, prospects, seekError, takePledge } from './backing';
import { answerDebate, gotvOpen, nextDebate, type PlayDesign } from './plays';
import { actionError, bookPlay, castVotes, changeError, chooseEventOption, continueSim, decree, dismissNotice, districtView, enroll, propose, scheduleAction, signOrVeto, takeOffice, trainingError } from './sim';
import { courseGain, ownSkill, parOf, TRAININGS, type Skills } from './skills';
import { BANDS, qualityRange, rankOf, staffCap, staffOf, type Band, type RoleId } from './staff';
import { closeJob, hire, hireError, openError, openJob, payroll, salaryUnits } from './staffing';
import { busy } from './schedule';
import { appoint, competenceRange, postsOf } from './team';
import type { GameState, Vote } from './types';

export type Play = (s: GameState) => GameState | undefined;

export interface Bot {
  /** Which option of an event to take, given how many there are. */
  ev: (n: number, id: string) => number;
  sign: 'popular' | 'all';
  votes: 'district' | 'random' | 'abstain';
  /** Run for the next office when the race opens. */
  run?: boolean;
  play?: Play;
  /** Whether to take an interest group's offer; without it every offer is declined. */
  offers?: (s: GameState) => boolean;
}

/** The middle option, unless it trades a vote or costs real integrity; then the last one that does neither. */
export const mid = (n: number, id?: string) => {
  const m = Math.floor((n - 1) / 2);
  if (!id) return m;
  const opts = eventDef(id).options;
  const shady = (i: number) => !!opts[i]?.fx.deal || (opts[i]?.fx.integrity ?? 0) < -2;
  if (!shady(m)) return m;
  for (let i = n - 1; i >= 0; i--) if (!shady(i)) return i;
  return m;
};

export function botStep(s: GameState, bot: Bot): GameState {
  const p = s.pending;
  if (p?.kind === 'meeting') {
    const votes: Record<number, Vote> = {};
    for (const uid of p.uids) {
      const pr = s.proposals.find((x) => x.uid === uid)!;
      const coin = ((s.seed ^ (uid * 2654435761)) >>> 0) % 2 === 0;
      votes[uid] = bot.votes === 'abstain' ? 'abstain' : bot.votes === 'random' ? (coin ? 'yes' : 'no') : districtView(s, pr.leverId, pr.to) >= 0 ? 'yes' : 'no';
    }
    return castVotes(s, votes);
  }
  if (p?.kind === 'sign') {
    const pr = s.proposals.find((x) => x.uid === p.uid)!;
    return signOrVeto(s, bot.sign === 'all' ? true : support(placeDef(s.placeId), s.city, pr.leverId, pr.to).people >= 0.5);
  }
  if (p?.kind === 'event') return chooseEventOption(s, bot.ev(eventDef(p.eventId).options.length, p.eventId));
  if (p?.kind === 'notice') return dismissNotice(s);
  if (p?.kind === 'opening') return answerOpening(s, !!bot.run);
  if (p?.kind === 'debate') return chooseDebate(s, 1);
  if (p?.kind === 'night') return nightAdvance(s);
  if (p?.kind === 'offer') return answerOffer(s, bot.offers?.(s) ?? false);
  if (p?.kind === 'crisis') return answerCrisis(s, 1);
  if (p?.kind === 'works') return answerWorks(s, 0);
  if (s.career.elect) return takeOffice(s);
  const acted = bot.play?.(s);
  if (acted && acted !== s) return acted;
  return continueSim(s);
}

export interface Trace {
  days: number;
  stops: number;
  decisions: number;
  events: Record<string, number[]>;
  maxAnger: number;
  warned: boolean;
  censured: boolean;
  minApproval: number;
  /** Approval and legacy score as the polls close in your own race. */
  atElection?: { approval: number; score: number; grade: string };
}

export function botRun(start: GameState, bot: Bot, until: (s: GameState) => boolean, max = 40000): { s: GameState; t: Trace } {
  let s = start;
  const t: Trace = { days: 0, stops: 0, decisions: 0, events: {}, maxAnger: 0, warned: false, censured: false, minApproval: 100 };
  let nightSeen = false;
  for (let i = 0; i < max && !s.gameOver && !until(s); i++) {
    const p = s.pending;
    if (p?.kind === 'event') (t.events[p.eventId] ??= []).push(s.day);
    if (p && (p.kind === 'event' || p.kind === 'sign' || p.kind === 'meeting' || p.kind === 'opening' || p.kind === 'debate')) t.decisions++;
    if (p?.kind === 'night' && !nightSeen) {
      nightSeen = true;
      const sc = officeScore(s);
      t.atElection = { approval: s.stats.approval, score: sc.score, grade: sc.grade };
    }
    if (!p && !s.career.elect) t.stops++;
    s = botStep(s, bot);
    t.maxAnger = Math.max(t.maxAnger, s.politics.anger);
    t.warned ||= s.politics.warned;
    t.censured ||= s.politics.censured;
    t.minApproval = Math.min(t.minApproval, s.stats.approval);
  }
  t.days = s.day - start.day;
  return { s, t };
}

// ---------- what a bot does with its days ----------

const gainOf = (dT: Record<IndicatorId, number>) => Object.entries(dT).reduce((a, [k, v]) => a + (k === 'trust' ? 0 : v), 0);

/** One-step moves with what the people, the lawmakers and the budget office say about each. */
export function ratedMoves(s: GameState) {
  const place = placeDef(s.placeId);
  const { majority } = chamber(s);
  return possibleMoves(s).map((m) => {
    const sup = support(place, s.city, m.leverId, m.to);
    const out = outlook(place, s.city, m.leverId, m.to);
    const fc = councilForecast(s, { leverId: m.leverId, to: m.to, sponsor: 'player' }, sup);
    return { ...m, people: sup.people, dBalance: out.dBalance, gain: gainOf(out.dT), passes: fc.expectedYes >= majority, yes: fc.expectedYes };
  });
}

const lastOwn = (s: GameState) => s.proposals.reduce((a, p) => (p.sponsor === 'player' ? Math.max(a, p.introduced) : a), -999);

/** Campaign with what you have: TV when you can pay, rallies and doors where it is close and big. */
export const campaignPlay: Play = (s) => {
  const race = s.race;
  if (!race || busy(s)) return undefined;
  if (s.stats.energy < 30) return scheduleAction(s, 'rest');
  if (!actionError(s, 'tv-ad')) return scheduleAction(s, 'tv-ad');
  const score = (id: string) => {
    const d = decided(districtIntention(s, race, id).shares);
    const margin = Math.abs(d[0]! - Math.max(...d.slice(1)));
    const size = race.ec ? evOf(s, id) : (placeDef(race.placeId).districts.find((x) => x.id === id)?.weight ?? 1);
    return size * Math.exp(-margin / 0.08) * (1.3 - (s.opinion[id]?.rec ?? 0));
  };
  const where = [...race.districts].sort((a, b) => score(b) - score(a))[Math.floor(s.day / 3) % Math.min(3, race.districts.length)]!;
  if (s.day % 5 === 0 && !actionError(s, 'fundraiser')) return scheduleAction(s, 'fundraiser');
  if (!actionError(s, 'rally') && s.day % 2 === 0) return scheduleAction(s, 'rally', { districtId: where });
  if (!actionError(s, 'doors')) return scheduleAction(s, 'doors', { districtId: where });
  return undefined;
};

/** A careful executive: decent people in the posts, money into what is weakest while the books allow, repairs when they don't. */
export const sensiblePlay: Play = (s) => {
  if (s.seat !== 'mayor') return campaignPlay(s);
  const place = placeDef(s.placeId);
  const midOf = (a: { competence: number } | undefined) => (a ? (competenceRange(a as never)[0] + competenceRange(a as never)[1]) / 2 : 0);
  if (s.team && s.stats.pc >= 25 && s.politics.anger < 25) {
    for (const p of postsOf(place)) {
      const best = [...(s.team.shortlist[p.id] ?? [])].sort((a, b) => midOf(b) - midOf(a))[0];
      if (best && midOf(best) >= midOf(s.team.posts[p.id]) + 1) {
        const next = appoint(s, p.id, best.id);
        if (next !== s) return next;
      }
    }
  }
  if (s.stats.pc >= 30 && s.day - lastOwn(s) >= 75 && !s.proposals.some((p) => p.sponsor === 'player' && p.status === 'pending')) {
    const f = finances(place, s.city, drivers(s.city.settings));
    const nation = isNation(place);
    const short = !nation && (f.balance < -0.01 * f.revenue || s.city.reserve < 0.03 * f.revenue);
    const moves = ratedMoves(s).filter((m) => m.passes);
    const asked = new Set(s.politics.requests.map((r) => `${r.leverId}:${r.to}`));
    let choice: (typeof moves)[number] | undefined;
    if (short) choice = moves.filter((m) => m.dBalance > 0 && m.people >= 0.4).sort((a, b) => b.people - a.people)[0];
    else {
      const room = nation ? 0.004 * f.revenue : Math.max(0, f.balance - 0.005 * f.revenue);
      choice = moves
        .filter((m) => m.people >= 0.52 && -m.dBalance <= room && (m.gain > 0.5 || asked.has(`${m.leverId}:${m.to}`)))
        .sort((a, b) => b.gain + (asked.has(`${b.leverId}:${b.to}`) ? 3 : 0) - a.gain - (asked.has(`${a.leverId}:${a.to}`) ? 3 : 0))[0];
    }
    if (choice) {
      const next = propose(s, choice.leverId, choice.to);
      if (next !== s) return next;
    }
  }
  if (s.race) return campaignPlay(s);
  if (!busy(s) && s.stats.energy > 60 && s.day % 9 === 0) return scheduleAction(s, s.day % 2 ? 'press-conf' : 'town-hall', { districtId: place.districts[s.day % place.districts.length]!.id });
  return undefined;
};

/** Gives things away, tax cut after spending rise, and never looks at the bill. */
export const populistPlay: Play = (s) => {
  if (s.seat !== 'mayor' || s.stats.pc < 15 || s.day - lastOwn(s) < 20) return undefined;
  // Tax cuts and new spending only: the best-liked giveaway on offer, through the legislature if it will, by decree if not.
  // Of the giveaways most people like, the biggest: a careful pick of cheap favors is not what this bot is for.
  const m = ratedMoves(s).filter((x) => x.dBalance < 0 && x.people >= 0.5).sort((a, b) => a.dBalance - b.dBalance)[0];
  if (!m) return undefined;
  return m.passes ? propose(s, m.leverId, m.to) : s.stats.pc >= 30 ? decree(s, m.leverId, m.to) : undefined;
};

/** Decrees the most popular change every time there is capital for it. */
export const decreePlay: Play = (s) => {
  if (s.seat !== 'mayor' || s.stats.pc < 15) return undefined;
  const m = ratedMoves(s).sort((a, b) => b.people - a.people)[0];
  return m ? decree(s, m.leverId, m.to) : undefined;
};

/** Every tax up, every service down, through the legislature if it will, around it if not. */
export const cruelPlay: Play = (s) => {
  if (s.seat !== 'mayor' || s.stats.pc < 15) return undefined;
  const place = placeDef(s.placeId);
  const busy = new Set(possibleMoves(s).map((m) => m.leverId));
  for (const l of leversOf(place)) {
    if (!l.purse || !busy.has(l.id)) continue;
    const cur = s.city.settings[l.id]!;
    const isTax = !l.fund && l.options.some((o) => Object.keys((o as { set?: object }).set ?? {}).some((k) => k.startsWith('tax')));
    if (!l.fund && !isTax) continue;
    const to = l.fund ? cur - 1 : cur + 1;
    const move = ratedMoves(s).find((m) => m.leverId === l.id && m.to === to);
    if (!move) continue;
    const next = move.passes ? propose(s, l.id, to) : decree(s, l.id, to);
    if (next !== s) return next;
  }
  return undefined;
};

/** A legislator who shows up at home between votes. */
export const homePlay: Play = (s) => {
  if (busy(s)) return undefined;
  if (s.race) return campaignPlay(s);
  if (s.stats.energy < 40) return scheduleAction(s, 'rest');
  return s.day % 6 === 0 ? scheduleAction(s, s.day % 12 === 0 ? 'canvass' : 'office-hours') : undefined;
};

// ---------- the personal side: courses, staff, donors and interest groups ----------

/** A typical character sheet: strong in two things, weak in the rest. */
export const TYPICAL: Skills = { charisma: 11, oratory: 7, looks: 4, intelligence: 6, negotiation: 7, legal: 4, social: 5, economic: 12 };

/** Would the change an interest group wants pass (or the one it wants stopped fail) if you did the obvious thing? */
function deliverable(s: GameState): boolean {
  const p = s.pending;
  if (p?.kind !== 'offer') return false;
  const o = (s.offers ?? []).find((x) => x.id === p.offerId);
  if (!o) return false;
  const { majority } = chamber(s);
  if (o.block) {
    const pr = s.proposals.find((x) => x.leverId === o.leverId && x.status === 'pending');
    return !!pr && councilForecast(s, pr).expectedYes < majority - 0.5;
  }
  // The offer itself is the decision on screen; ask as if it had been answered.
  if (changeError({ ...s, pending: undefined }, o.leverId, o.to)) return false;
  const yes = councilForecast(s, { leverId: o.leverId, to: o.to, sponsor: 'player' }).expectedYes;
  return yes >= majority + (s.seat === 'mayor' ? 0 : 0.3);
}

/** The jobs worth having, most useful first, for the office you hold. */
const WANTED: RoleId[] = ['assistant', 'economic', 'legislative', 'liaison', 'social', 'legal', 'press', 'chief', 'finance', 'policy'];
const midStars = (c: Parameters<typeof qualityRange>[0]) => (qualityRange(c)[0] + qualityRange(c)[1]) / 2;

/**
 * What an organised player does besides governing: keeps promises made to interest groups, hires
 * when the war chest can carry it for half a year, takes a course when there is money and no race,
 * and holds a fundraiser now and then.
 */
export const personalPlay: Play = (s) => {
  const st = staffOf(s);
  // Résumés in: hire the best-looking one you can pay, or drop the posting.
  for (const o of st.openings) {
    if (!o.candidates.length) continue;
    const best = [...o.candidates].filter((c) => !hireError(s, o.id, c.id)).sort((a, b) => midStars(b) - midStars(a) || a.salary - b.salary)[0];
    return best ? hire(s, o.id, best.id) : closeJob(s, o.id);
  }
  // Promises to keep.
  for (const o of s.offers ?? []) {
    if (!o.accepted || o.block || s.city.settings[o.leverId] === o.to) continue;
    if (s.proposals.some((p) => p.leverId === o.leverId && (p.status === 'pending' || p.status === 'desk'))) continue;
    if (s.schedule.some((a) => a.leverId === o.leverId)) continue;
    if (changeError(s, o.leverId, o.to)) continue;
    const next = s.seat === 'mayor' ? propose(s, o.leverId, o.to) : scheduleAction(s, 'sponsor', { leverId: o.leverId, to: o.to });
    if (next !== s) return next;
  }
  // Never miss payroll: when the war chest is down to two months of it, call the donors, race or no race,
  // though not again within three days: donors who just gave give less (sim.ts, 'fundraiser').
  const rested = s.day - (s.lastDone.fundraiser ?? -999) >= 3;
  if (payroll(s) > 0 && s.stats.funds < 2 * payroll(s) && rested && !busy(s) && !actionError(s, 'fundraiser')) return scheduleAction(s, 'fundraiser');
  // A new position, when a year of the whole payroll is in the bank and no campaign is about to need the money.
  const cost = (band: Band) => salaryUnits(s, { salary: BANDS[band]!.salary });
  if (!s.race && !st.openings.length && st.hired.length < Math.min(staffCap(s), 1 + 2 * rankOf(s)) && s.day % 7 === 3) {
    const role = WANTED.find((r) => !st.hired.some((h) => h.role === r) && !openError(s, r));
    if (role) {
      const band: Band = s.stats.funds > 24 * (payroll(s) + cost(1)) && rankOf(s) >= 1 ? 1 : 0;
      if (s.stats.funds > 12 * (payroll(s) + cost(band))) return openJob(s, role, band);
    }
  }
  // A course in what the office finds you weakest at, outside campaign season.
  if (!s.training && !s.race && s.day % 7 === 5 && s.player.skills) {
    const pick = [...TRAININGS].sort((a, b) => ownSkill(s, a.skill) - ownSkill(s, b.skill)).find((t) => ownSkill(s, t.skill) < parOf(s) + 4 && courseGain(s, t.skill) > 0 && !trainingError(s, t.id) && s.stats.funds > 3 * (payroll(s) + 1) + t.cost);
    if (pick) return enroll(s, pick.id);
  }
  // Donors, every few weeks.
  if (!s.race && !busy(s) && s.stats.energy > 55 && s.day % 14 === 9 && !actionError(s, 'fundraiser')) return scheduleAction(s, 'fundraiser');
  return undefined;
};

/** A bot that also runs its own shop: the personal layer first, then whatever it did before. */
export const withPersonal = (bot: Bot): Bot => ({
  ...bot,
  offers: deliverable,
  play: (s) => {
    const mine = personalPlay(s);
    return mine && mine !== s ? mine : bot.play?.(s);
  },
});

export const BOTS = {
  idle: { ev: mid, sign: 'popular', votes: 'district' } as Bot,
  sensible: { ev: mid, sign: 'popular', votes: 'district', play: sensiblePlay } as Bot,
  populist: { ev: (n: number, id: string) => (id === 'fiscal' ? n - 1 : mid(n)), sign: 'all', votes: 'district', play: populistPlay } as Bot,
  decree: { ev: mid, sign: 'popular', votes: 'district', play: decreePlay } as Bot,
  cruel: { ev: (n: number) => n - 1, sign: 'popular', votes: 'district', play: cruelPlay } as Bot,
  legHome: { ev: mid, sign: 'popular', votes: 'district', play: homePlay } as Bot,
  legRandom: { ev: mid, sign: 'popular', votes: 'random' } as Bot,
  legIdle: { ev: mid, sign: 'popular', votes: 'abstain' } as Bot,
};

// ---------- campaign strategies (1.8): four ways to run, for the balance tests ----------

type Strategy = 'money' | 'grassroots' | 'digital' | 'machine';

/** Where a campaign move does most: big, close, and not yet well known. */
function hotDistrict(s: GameState, k = 0): string {
  const race = s.race!;
  const score = (id: string) => {
    const d = decided(districtIntention(s, race, id).shares);
    const margin = Math.abs(d[0]! - Math.max(...d.slice(1)));
    const size = race.ec ? evOf(s, id) : (placeDef(race.placeId).districts.find((x) => x.id === id)?.weight ?? 1);
    return size * Math.exp(-margin / 0.08) * (1.3 - (s.opinion[id]?.rec ?? 0));
  };
  return [...race.districts].sort((a, b) => score(b) - score(a))[k % Math.min(3, race.districts.length)]!;
}

const tryPlay = (s: GameState, d: PlayDesign) => {
  const n = bookPlay(s, d);
  return n === s ? undefined : n;
};

/** A campaign run one way: money (lobby pledges, big donors, TV), grassroots (doors, halls), digital (social and online), machine (endorsements, rallies). */
export function strategyPlay(kind: Strategy): Play {
  return (s) => {
    const race = s.race;
    if (!race) return undefined;
    // The once-a-race moves first: endorsements, pledges, debates.
    if (kind === 'machine') {
      for (const p of prospects(s).filter((x) => x.status === 'open' && (x.kind !== 'lobby' || x.chance > 0.3)).sort((a, b) => b.chance - a.chance)) {
        if (!seekError(s, p.id)) return askEndorsement(s, p.id);
      }
    }
    if (kind === 'money') {
      const o = pledgeOffers(s).sort((a, b) => b.second.funds - a.second.funds)[0];
      const open = (s.lobbyPledges ?? []).filter((p) => p.status === 'open').length;
      if (o && open < 3 && !pledgeError(s, o.lobbyId, 'second')) return takePledge(s, o.lobbyId, 'second');
    }
    const i = race.debates?.findIndex((x) => x.status === 'invited' && x.day > s.day) ?? -1;
    if (i >= 0) return answerDebate(s, i, true);
    if (busy(s)) return undefined;
    if (s.stats.energy < 30) return scheduleAction(s, 'rest');
    const w = hotDistrict(s, Math.floor(s.day / 3));
    const plat = s.platform?.core.length ? 'core' : 'self';
    if (gotvOpen(s) && (race.gotv?.[w] ?? 0) < 2) {
      const n = tryPlay(s, { kind: 'gotv', districts: [w], effort: 2 });
      if (n) return n;
    }
    if (nextDebate(s) && (race.prep ?? 0) < 2) {
      const n = tryPlay(s, { kind: 'prep' });
      if (n) return n;
    }
    const plays: PlayDesign[] =
      kind === 'money' ? [
        { kind: 'ad', media: ['tv', 'radio'], topic: plat, budget: 2, districts: [], weeks: 2 },
        { kind: 'ad', media: ['tv'], topic: 'self', budget: 1, districts: [], weeks: 1 },
        { kind: 'fundraiser', type: 'big' },
        { kind: 'rally', district: w, size: 'park', pitch: 'self' },
      ] : kind === 'grassroots' ? [
        { kind: 'doors', districts: [w], homes: 1000, pitch: s.day % 2 ? 'listen' : plat, who: s.candidate ? 'you' : 'volunteers' },
        { kind: 'doors', districts: [w], homes: 300, pitch: 'listen', who: 'volunteers' },
        { kind: 'rally', district: w, size: 'hall', pitch: plat },
        { kind: 'fundraiser', type: 'small' },
      ] : kind === 'digital' ? [
        { kind: 'ad', media: ['social', 'online'], topic: s.day % 3 ? plat : 'self', budget: 2, districts: race.districts.length > 2 ? [w] : [], weeks: 2 },
        { kind: 'fundraiser', type: 'online' },
        { kind: 'rally', district: w, size: 'hall', pitch: 'self' },
        { kind: 'ad', media: ['social'], topic: 'self', budget: 1, districts: [], weeks: 1 },
      ] : [
        { kind: 'rally', district: w, size: 'park', pitch: plat },
        { kind: 'doors', districts: [w], homes: 1000, pitch: 'self', who: 'volunteers' },
        { kind: 'fundraiser', type: 'small' },
        { kind: 'ad', media: ['print'], topic: 'self', budget: 2, districts: [], weeks: 2 },
      ];
    // Money first when the war chest is low; otherwise the first move that can be booked.
    const raise = plays.find((p) => p.kind === 'fundraiser');
    if (raise && s.stats.funds < 1500 && s.day % 3 === 0) {
      const n = tryPlay(s, raise);
      if (n) return n;
    }
    for (const p of plays) {
      if (p.kind === 'fundraiser' && s.day % 4 !== 0) continue;
      if (p.kind === 'ad' && (race.running?.length ?? 0) >= 2) continue;
      const n = tryPlay(s, p);
      if (n) return n;
    }
    return undefined;
  };
}
