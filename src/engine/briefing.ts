// F01: the morning briefing. What matters now, why, by when, and where to act on it. Built from
// the state as it stands, so it is never out of date and never stored.
import { activeArc, arcNames } from './arcs';
import { arcDef } from '../data/arcs';
import { eventDef } from '../data/events';
import { GROUP_IDS, GROUPS } from '../world/groups';
import { areasOf, leverDef } from '../world/levers';
import { driversOf, finances, shares } from '../world/model';
import { bodyName, cap, isNation, isState, placeDef } from '../world/places';
import { askLabel, changeLabel } from '../world/politics';
import { standing } from '../world/rivals';
import type { AreaId } from '../world/types';
import { formatDay, weekday } from './calendar';
import { canDeclare, filingDeadline, winChance } from './campaign';
import { placeOf } from './core';
import { prioritiesOf } from './insight';
import { lobbyName } from './lobby';
import { booked } from './schedule';
import { pendingProposals, reelectionChance, requestWho, TUNING } from './sim';
import type { GameState, Message } from './types';
import { pledgeOnTrack } from './pledges';

export type TabId = 'briefing' | 'inbox' | 'calendar' | 'hall' | 'people' | 'you' | 'team' | 'campaign' | 'legacy';
/** Where a line in the briefing (or a message) takes you. */
export interface Go {
  tab: TabId;
  hall?: 'city' | 'law' | 'lobbies' | 'world';
  area?: AreaId;
  leverId?: string;
  to?: number;
}

export interface BriefItem {
  id: string;
  /** Higher comes first. 90+ can end your career; 60+ has a date that matters soon. */
  urgency: number;
  title: string;
  why: string;
  /** The deadline, if it has one. */
  when?: number;
  go?: Go;
  tone?: 'bad' | 'good';
  /** The button's words. */
  act?: string;
}

export interface Briefing {
  priorities: BriefItem[];
  more: BriefItem[];
  works: { name: string; done: number }[];
  /** What happened lately that changed something. */
  recent: Message[];
  next: { day: number; label: string; odds: number };
}

/** The election-day line, the decisions waiting and what changed: everything the player needs before pressing Continue. */
export function briefing(state: GameState): Briefing {
  const place = placeOf(state);
  const exec = state.seat === 'mayor';
  const pol = state.politics;
  const city = state.city;
  const items: BriefItem[] = [];
  const body = bodyName(place);
  const days = (d: number) => {
    const n = d - state.day;
    return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
  };

  // What can end a career.
  if (pol.removalDay !== undefined) items.push({ id: 'removal', urgency: 100, tone: 'bad', when: pol.removalDay, title: `${isState(place) ? 'Impeachment' : 'Removal'} vote ${days(pol.removalDay)}`, why: `Two-thirds of ${body} removes you. Mend fences: coffee, deals, no more decrees.`, go: { tab: 'hall', hall: 'law' }, act: 'See the members' });
  if (pol.recallDay !== undefined) items.push({ id: 'recall', urgency: 98, tone: 'bad', when: pol.recallDay, title: `Recall vote ${days(pol.recallDay)}`, why: `Approval is ${state.stats.approval.toFixed(0)}%. Under 40 and you probably lose the job.`, go: { tab: 'people' }, act: 'See who is angry' });
  if (exec && pol.anger >= TUNING.angerWarn - 10 && pol.removalDay === undefined) {
    const next = pol.anger >= TUNING.angerCensure ? 'removal' : pol.anger >= TUNING.angerWarn ? 'censure' : 'a public warning';
    items.push({ id: 'anger', urgency: 62 + pol.anger / 5, tone: 'bad', title: `${cap(body)} is losing patience`, why: `Anger ${pol.anger.toFixed(0)} of 100; next comes ${next}. It cools by itself if you stop decreeing.`, go: { tab: 'hall', hall: 'law' }, act: 'See the members' });
  }

  // Money.
  if (exec && !isNation(place)) {
    const f = finances(place, city, driversOf(city));
    if (city.reserve < 0) items.push({ id: 'broke', urgency: 85, tone: 'bad', title: 'The treasury is empty', why: `Running ${fundsWord(f.balance)} a year. Raise a tax, cut a budget, or an emergency will do it for you.`, go: { tab: 'hall', hall: 'city' }, act: 'See the budget' });
    else if (f.balance < 0 && city.reserve < -f.balance * 1.5) items.push({ id: 'deficit', urgency: 55, tone: 'bad', title: 'The reserve is running out', why: `At ${fundsWord(f.balance)} a year it lasts about ${Math.max(1, Math.round((12 * city.reserve) / -f.balance))} months.`, go: { tab: 'hall', hall: 'city' }, act: 'See the budget' });
  }

  // The election.
  const race = state.race;
  if (race) {
    const odds = winChance(state, race);
    const left = race.electionDay - state.day;
    items.push({ id: 'race', urgency: left <= 30 ? 80 : 58, tone: odds < 0.45 ? 'bad' : undefined, when: race.electionDay, title: `Election Day ${days(race.electionDay)}`, why: `Your chance today: ${Math.round(odds * 100)}%. Rallies and ads are on the Calendar.`, go: { tab: 'campaign' }, act: 'Open the campaign' });
    if (race.debateDay && race.debateDay > state.day) items.push({ id: 'debate', urgency: 50, when: race.debateDay, title: `Debate ${days(race.debateDay)}`, why: 'Rest before it: tired candidates stumble.', go: { tab: 'calendar' }, act: 'Plan the week' });
  } else if (state.career.target && canDeclare(state)) {
    const office = placeDef(state.career.target).title.toLowerCase();
    const due = filingDeadline(state);
    items.push({ id: 'declare', urgency: due - state.day < 30 ? 75 : 52, when: due, title: `Decide whether to run for ${office}`, why: `Filing closes ${formatDay(due, false)}. You keep your job if you lose.`, go: { tab: 'calendar' }, act: 'Book "Run for higher office"' });
  }

  // Votes coming up.
  const mine = pendingProposals(state).filter((p) => p.sponsor === 'player');
  for (const p of mine.slice(0, 2)) items.push({ id: `vote-${p.uid}`, urgency: 48 + Math.max(0, 14 - (p.voteDay - state.day)), when: p.voteDay, title: `Your change goes to a vote ${days(p.voteDay)}`, why: `${changeLabel(p.leverId, p.from, p.to)}. Lobby the undecided before then.`, go: { tab: 'hall', hall: 'law' }, act: 'Count the votes' });
  if (!exec) {
    const all = pendingProposals(state).filter((p) => p.sponsor !== 'player');
    const others = all.filter((p) => p.voteDay === all[0]?.voteDay);
    if (others.length) items.push({ id: 'votes', urgency: 40, when: others[0]!.voteDay, title: `${others.length} vote${others.length > 1 ? 's' : ''} at the next meeting`, why: 'Your district judges every vote; colleagues remember whether you stood with them.', go: { tab: 'hall', hall: 'law' }, act: 'Read the agenda' });
  }

  // Asks and promises.
  for (const r of [...pol.requests].sort((a, b) => a.deadline - b.deadline).slice(0, 3)) {
    items.push({ id: `req-${r.id}`, urgency: 38 + Math.max(0, 20 - (r.deadline - state.day)), when: r.deadline, title: `${requestWho(state, r)} ask${r.group ? '' : 's'} for ${askLabel(r.leverId, r.from, r.to)}`, why: 'Ignored, they remember. You do not have to say yes.', go: { tab: 'hall', area: leverDef(r.leverId).area, leverId: r.leverId, to: r.to }, act: 'Look at it' });
  }
  for (const o of (state.offers ?? []).filter((x) => x.accepted)) {
    items.push({ id: `deal-${o.id}`, urgency: 60 + Math.max(0, 20 - (o.deadline - state.day)), when: o.deadline, title: `You promised ${lobbyName(place, o.lobbyId)} ${o.block ? 'to stop' : ''} ${changeLabel(o.leverId, o.from, o.to).toLowerCase()}`.replace(/\s+/g, ' '), why: `Deliver by ${formatDay(o.deadline, false)} or they make it known you did not.`, go: { tab: 'hall', area: leverDef(o.leverId).area, leverId: o.leverId, to: o.to }, act: 'Keep the promise' });
  }

  // Promises that are slipping, as the campaign draws near.
  for (const p of (state.pledges ?? []).filter((x) => !x.status && !pledgeOnTrack(state, x) && x.due - state.day < 400)) {
    items.push({ id: `pledge-${p.id}`, urgency: 44 + Math.max(0, (400 - (p.due - state.day)) / 20), tone: 'bad', when: p.due, title: `Off track: ${p.title.toLowerCase()}`, why: 'You promised it. Voters judge it when the campaign starts.', go: p.key && p.kind === 'area' ? { tab: 'hall', area: p.key as AreaId } : { tab: 'briefing' }, act: p.kind === 'area' ? 'Open the area' : 'See it' });
  }

  // People.
  const sh = shares(place, city);
  const cross = GROUP_IDS.filter((g) => sh[g] >= 0.1 && pol.approval[g] < 36).sort((a, b) => pol.approval[a] - pol.approval[b])[0];
  if (cross) items.push({ id: 'group', urgency: 46 + (36 - pol.approval[cross]), tone: 'bad', title: `${GROUPS[cross].name} are turning against you`, why: `${pol.approval[cross].toFixed(0)}% approve. They are ${Math.round(sh[cross] * 100)}% of ${place.name}.`, go: { tab: 'people' }, act: 'What they want' });

  // The place: the weakest of what people care about most.
  if (exec) {
    const st = standing(place, city, state.day);
    const prio = prioritiesOf(state, sh).slice(0, 4);
    const weak = prio.map((p) => ({ p, r: st?.area[p.area] })).filter((x) => x.r && x.r.of >= 4 && x.r.rank > x.r.of / 2).sort((a, b) => b.r!.rank / b.r!.of - a.r!.rank / a.r!.of)[0];
    if (weak) {
      const name = areasOf(place).find((a) => a.id === weak.p.area)?.name ?? weak.p.area;
      items.push({ id: `area-${weak.p.area}`, urgency: 34, title: `${name}: #${weak.r!.rank} of ${weak.r!.of}`, why: 'One of the things your people care about most, and you are behind.', go: { tab: 'hall', area: weak.p.area }, act: 'Open the area' });
    }
  }

  // You and your calendar.
  const week = booked(state).filter((a) => Math.floor(a.slot / 3) <= state.day + (7 - weekday(state.day)));
  // A story under way: when the next part lands, and what it is about.
  const arcId = activeArc(state);
  if (arcId) {
    const a = state.arcs![arcId]!;
    const due = state.chains.find((c) => c.from?.startsWith(`${a.stage}#`))?.day;
    const def = arcDef(arcId);
    if (def && due !== undefined) items.push({ id: `arc-${arcId}`, urgency: 42 + Math.max(0, 14 - (due - state.day)), when: due, title: `${def.name}: more ${days(due)}`, why: `${arcNames(state, eventDef(a.stage).headline)}. What comes next depends on how things stand then.`, go: { tab: 'inbox' }, act: 'Read the story so far' });
  }
  if (!week.length && state.stats.energy >= 40) items.push({ id: 'idle', urgency: 22, title: 'Nothing on your calendar this week', why: race ? 'Every week without campaigning is a week for the other side.' : 'Doing little can be right, but your name fades if you are never seen.', go: { tab: 'calendar' }, act: 'Plan the week' });
  if (state.stats.energy < 22) items.push({ id: 'tired', urgency: 36, tone: 'bad', title: 'You are worn out', why: `Energy ${state.stats.energy.toFixed(0)}. Keep some days free, or book time off.`, go: { tab: 'calendar' }, act: 'Book time off' });
  const vacant = state.team ? Object.values(state.team.posts).filter((a) => !a).length : 0;
  if (exec && vacant) items.push({ id: 'posts', urgency: 30, title: `${vacant} post${vacant > 1 ? 's' : ''} without anyone in charge`, why: 'An empty post runs worse than a mediocre appointee.', go: { tab: 'team' }, act: 'Appoint someone' });
  const apps = state.staff?.openings.filter((o) => o.candidates.length).length ?? 0;
  if (apps) items.push({ id: 'apps', urgency: 32, when: Math.min(...state.staff!.openings.filter((o) => o.candidates.length).map((o) => o.until)), title: 'Applications are waiting', why: 'The applicants move on when the posting lapses.', go: { tab: 'team' }, act: 'Read the résumés' });

  items.sort((a, b) => b.urgency - a.urgency || (a.when ?? 1e9) - (b.when ?? 1e9));
  const recent = state.inbox.filter((m) => state.day - m.day <= 14 && (m.impact?.length || m.kind === 'result')).slice(0, 4);
  const electionDay = race?.electionDay ?? state.term.electionDay;
  return {
    priorities: items.slice(0, 3),
    more: items.slice(3, 9),
    works: city.works.filter((w) => w.done > state.day).sort((a, b) => a.done - b.done).slice(0, 5).map((w) => ({ name: leverDef(w.leverId).name, done: w.done })),
    recent,
    next: { day: electionDay, label: race || exec ? 'Election Day' : 'Your seat is up', odds: race ? winChance(state, race) : reelectionChance(state) },
  };

  function fundsWord(balance: number) {
    const a = Math.abs(balance);
    const s = a >= 1e9 ? `$${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(1)}M` : `$${Math.round(a / 1e3)}K`;
    return `${balance < 0 ? 'a deficit of ' : 'a surplus of '}${s}`;
  }
}

/** Where an inbox message points, when it points anywhere. */
export function goOf(m: Message): Go | undefined {
  if (m.go) return m.go;
  if (m.kind === 'vote') return { tab: 'hall', hall: 'law' };
  if (m.kind === 'request') return { tab: 'hall', hall: 'law' };
  if (m.kind === 'action') return { tab: 'calendar' };
  return undefined;
}

