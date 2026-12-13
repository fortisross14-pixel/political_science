// Bots that play the game, for the balance tests. The game itself never imports this.
import { answerOffer } from './lobby';
import { eventDef } from '../data/events';
import { leversOf } from '../world/levers';
import { drivers, finances, outlook } from '../world/model';
import { isNation, placeDef } from '../world/places';
import { chamber, councilForecast, possibleMoves, support } from '../world/politics';
import type { IndicatorId } from '../world/types';
import { answerOpening, chooseDebate, decided, districtIntention, evOf, nightAdvance } from './campaign';
import { officeScore } from './legacy';
import { actionError, castVotes, chooseEventOption, continueSim, decree, dismissNotice, districtView, propose, scheduleAction, signOrVeto, takeOffice } from './sim';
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
  if (p?.kind === 'offer') return answerOffer(s, false);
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
  const m = ratedMoves(s).filter((x) => x.dBalance < 0).sort((a, b) => b.people - a.people)[0];
  if (!m || m.people < 0.35) return undefined;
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
