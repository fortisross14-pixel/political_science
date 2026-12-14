// Interest groups: who they are, what they want, what they pay for it, and how they remember.
import { GROUPS, GROUP_IDS } from '../world/groups';
import { leverDef } from '../world/levers';
import { districtShares, driversOf } from '../world/model';
import { askLabel, changeLabel, possibleMoves, support } from '../world/politics';
import { tierOf } from '../world/places';
import type { FundId, GroupId, PlaceDef } from '../world/types';
import { addRecord, finish, fundsLabel, gain, message, placeOf, push } from './core';
import { formatDay } from './calendar';
import type { Rng } from './rng';
import { dealMult, skill } from './skills';
import type { GameState, Impact, Request } from './types';

type Tier = 'local' | 'state' | 'nation';

export interface LobbyDef {
  id: string;
  /** Its name in a town, a state, and Washington. Missing: it does not exist at that level. */
  names: Partial<Record<Tier, string>>;
  kind: 'union' | 'business' | 'civic' | 'donor';
  line: string;
  /** Whose view of a change it shares, by weight. */
  voice: Partial<Record<GroupId, number>>;
  /** Budgets it wants to grow. */
  funds?: Partial<Record<FundId, number>>;
  /** How deep its pockets are, 0..1.5. */
  purse: number;
}

export const LOBBIES: LobbyDef[] = [
  { id: 'police', names: { local: 'Police Benevolent Association', state: 'State Troopers Association', nation: 'National Police Federation' }, kind: 'union', line: 'Officers, their pay and their numbers.', voice: { seniors: 0.5, middle: 0.5 }, funds: { police: 1 }, purse: 0.8 },
  { id: 'fire', names: { local: 'Firefighters Local' }, kind: 'union', line: 'Firehouses, crews and response times.', voice: { seniors: 0.6, workers: 0.4 }, funds: { fire: 1 }, purse: 0.5 },
  { id: 'teachers', names: { local: 'Teachers Federation', state: 'State Education Association', nation: 'National Teachers Union' }, kind: 'union', line: 'Classrooms, contracts and school budgets.', voice: { middle: 0.5, young: 0.5 }, funds: { schools: 1 }, purse: 0.9 },
  { id: 'transitWorkers', names: { local: 'Transit Workers Union' }, kind: 'union', line: 'Drivers, mechanics and the people who clean the stations.', voice: { workers: 1 }, funds: { transit: 1 }, purse: 0.5 },
  { id: 'cityWorkers', names: { local: 'Municipal Employees Union', state: 'Public Employees Federation', nation: 'Federal Workers Alliance' }, kind: 'union', line: 'Everyone on the public payroll.', voice: { workers: 0.7, middle: 0.3 }, funds: { roads: 0.4, parks: 0.3, social: 0.3 }, purse: 0.7 },
  { id: 'chamber', names: { local: 'Chamber of Commerce', state: 'State Business Council', nation: 'National Chamber of Commerce' }, kind: 'business', line: 'Employers who want low taxes and quick permits.', voice: { business: 1 }, funds: { econ: 0.6 }, purse: 1.3 },
  { id: 'builders', names: { local: 'Home Builders Association', state: 'State Builders and Realtors', nation: 'National Home Builders' }, kind: 'business', line: 'Developers. They want to build, and fewer conditions on it.', voice: { business: 0.6, young: 0.4 }, purse: 1.2 },
  { id: 'landlords', names: { local: 'Property Owners Association' }, kind: 'business', line: 'Landlords. Rent rules are their one subject.', voice: { business: 0.5, affluent: 0.5 }, purse: 1.0 },
  { id: 'tenants', names: { local: 'Tenants Union', state: 'State Tenants Coalition' }, kind: 'civic', line: 'Renters who want to be able to stay.', voice: { workers: 0.5, young: 0.5 }, funds: { housing: 0.6 }, purse: 0.25 },
  { id: 'hospital', names: { local: 'Mercy Health System', state: 'State Hospital Association', nation: 'American Health Insurers' }, kind: 'business', line: 'A private health company with contracts to protect.', voice: { affluent: 0.5, seniors: 0.5 }, funds: { health: 0.7 }, purse: 1.4 },
  { id: 'greens', names: { local: 'Clean River Alliance', state: 'State Conservation League', nation: 'National Climate Coalition' }, kind: 'civic', line: 'Clean water, clean air, fewer cars.', voice: { young: 0.6, affluent: 0.4 }, funds: { parks: 0.5, transit: 0.3 }, purse: 0.5 },
  { id: 'neighbors', names: { local: 'Homeowners League' }, kind: 'civic', line: 'Owners who like the neighborhood exactly as it is.', voice: { affluent: 0.5, seniors: 0.5 }, purse: 0.6 },
  { id: 'parents', names: { local: 'Parents Council', state: 'State PTA' }, kind: 'civic', line: 'School parents. Loud, organized, and they vote.', voice: { middle: 0.7, affluent: 0.3 }, funds: { schools: 0.8, parks: 0.2 }, purse: 0.3 },
  { id: 'riders', names: { local: 'Transit Riders Alliance' }, kind: 'civic', line: 'People who depend on the bus.', voice: { workers: 0.5, young: 0.5 }, funds: { transit: 0.8 }, purse: 0.15 },
  { id: 'arts', names: { local: 'Arts and Culture Council' }, kind: 'civic', line: 'Museums, theaters, festivals.', voice: { young: 0.5, affluent: 0.5 }, funds: { culture: 1 }, purse: 0.3 },
  { id: 'charities', names: { local: 'Interfaith Charities', state: 'State Nonprofit Network' }, kind: 'civic', line: 'Food banks, shelters and the people who run them.', voice: { workers: 0.6, seniors: 0.4 }, funds: { social: 0.8, housing: 0.3 }, purse: 0.2 },
  { id: 'seniorsCouncil', names: { local: 'Council on Aging', state: 'State Retirees Association', nation: 'American Retirees Association' }, kind: 'civic', line: 'Retired people. The most reliable voters there are.', voice: { seniors: 1 }, funds: { health: 0.4, social: 0.3 }, purse: 0.6 },
  { id: 'hospitality', names: { local: 'Restaurant and Hotel Association' }, kind: 'business', line: 'Bars, restaurants and hotels.', voice: { business: 0.7, young: 0.3 }, funds: { culture: 0.3 }, purse: 0.8 },
  { id: 'labor', names: { state: 'State Labor Federation', nation: 'National Labor Federation' }, kind: 'union', line: 'Organized labor, all of it at one table.', voice: { workers: 1 }, funds: { social: 0.5 }, purse: 1.0 },
  { id: 'farm', names: { state: 'Farm Bureau', nation: 'National Farm Bureau' }, kind: 'business', line: 'Growers, ranchers and the towns around them.', voice: { business: 0.5, seniors: 0.5 }, purse: 0.8 },
  { id: 'defense', names: { nation: 'Defense Contractors Association' }, kind: 'business', line: 'The companies that build what the Pentagon buys.', voice: { business: 0.7, seniors: 0.3 }, funds: { police: 0.6 }, purse: 1.5 },
  { id: 'patron', names: { local: 'A wealthy resident', state: 'A billionaire donor', nation: 'A billionaire donor' }, kind: 'donor', line: 'One person, a great deal of money, and strong opinions.', voice: { affluent: 1 }, purse: 1.5 },
];

export const lobbyDef = (id: string) => LOBBIES.find((l) => l.id === id)!;
export const lobbiesOf = (place: PlaceDef): LobbyDef[] => LOBBIES.filter((l) => l.names[tierOf(place)]);
export const lobbyName = (place: PlaceDef, id: string): string => lobbyDef(id)?.names[tierOf(place)] ?? id;

export interface LobbyState {
  /** What they think of you, -100..100. */
  rel: number;
}

export interface Offer {
  id: number;
  lobbyId: string;
  leverId: string;
  from: number;
  to: number;
  /** They want this change stopped, not made. */
  block?: boolean;
  funds: number;
  pc: number;
  day: number;
  deadline: number;
  accepted: boolean;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function lobbyState(state: GameState, id: string): LobbyState {
  state.lobbies ??= {};
  return (state.lobbies[id] ??= { rel: 0 });
}

/** How much a lobby wants a change: about -4 (hates it) to +4 (would pay for it). */
export function lobbyWant(state: GameState, lobbyId: string, leverId: string, to: number, sup = support(placeOf(state), state.city, leverId, to)): number {
  const L = lobbyDef(lobbyId);
  const l = leverDef(leverId);
  const a = l.options[state.city.settings[leverId] ?? l.def]!;
  const b = l.options[to]!;
  let want = 1.6 * ((b.stake?.[lobbyId] ?? 0) - (a.stake?.[lobbyId] ?? 0));
  let voice = 0;
  for (const [g, w] of Object.entries(L.voice)) voice += w * clamp(sup.views[g as GroupId], -6, 6);
  want += 0.45 * voice;
  if (l.fund && L.funds?.[l.fund] && a.fund !== undefined && b.fund !== undefined) want += 14 * L.funds[l.fund]! * (b.fund - a.fund);
  return want;
}

/** The changes a lobby would most like to see, best first. */
export function lobbyWishes(state: GameState, lobbyId: string, n = 3) {
  const place = placeOf(state);
  return possibleMoves(state)
    .map((mv) => ({ ...mv, want: lobbyWant(state, lobbyId, mv.leverId, mv.to, support(place, state.city, mv.leverId, mv.to)) }))
    .filter((x) => x.want > 1)
    .sort((x, y) => y.want - x.want)
    .slice(0, n);
}

/** How content a lobby is with the place as it is run, 0..100. */
export function lobbyContent(state: GameState, lobbyId: string): number {
  const stake = driversOf(state.city).stake[lobbyId] ?? 0;
  return clamp(50 + 9 * stake + 0.3 * lobbyState(state, lobbyId).rel, 2, 98);
}

/** What they want, as a phrase: "more police funding", or "no change to …" when they want something stopped. */
const offerWords = (_state: GameState, o: Offer) =>
  o.block ? `“${changeLabel(o.leverId, o.from, o.to)}” stopped` : askLabel(o.leverId, o.from, o.to);

export const offerLabel = offerWords;

/** A lobby works out what to ask for. `lobbyId` forces who; otherwise the keenest one with money speaks. */
export function draftOffer(state: GameState, rng: Rng, lobbyId?: string): Offer | undefined {
  const place = placeOf(state);
  const open = new Set((state.offers ?? []).map((o) => o.lobbyId));
  const who = (lobbyId ? [lobbyDef(lobbyId)] : lobbiesOf(place)).filter((L) => L && !open.has(L.id) && lobbyState(state, L.id).rel > -50);
  if (!who.length) return undefined;
  const taken = new Set((state.offers ?? []).map((o) => o.leverId));
  const moves = possibleMoves(state).filter((mv) => !taken.has(mv.leverId)).map((mv) => ({ ...mv, sup: support(place, state.city, mv.leverId, mv.to) }));
  const pendings = state.proposals.filter((p) => p.status === 'pending' && p.sponsor !== 'player' && !taken.has(p.leverId));
  const ideas: { L: LobbyDef; leverId: string; to: number; want: number; block?: boolean }[] = [];
  for (const L of who) {
    let best: (typeof ideas)[number] | undefined;
    for (const mv of moves) {
      const want = lobbyWant(state, L.id, mv.leverId, mv.to, mv.sup) + 0.6 * (rng.next() - 0.5);
      if (want > 1.6 && (!best || want > best.want)) best = { L, leverId: mv.leverId, to: mv.to, want };
    }
    for (const p of pendings) {
      const want = -lobbyWant(state, L.id, p.leverId, p.to) + 0.4;
      if (want > 1.6 && (!best || want > best.want)) best = { L, leverId: p.leverId, to: p.to, want, block: true };
    }
    if (best) ideas.push(best);
  }
  if (!ideas.length) return undefined;
  // The ones with the most at stake, and the deepest pockets, come first.
  ideas.sort((x, y) => y.want * (0.5 + y.L.purse) - x.want * (0.5 + x.L.purse));
  const c = ideas[Math.min(ideas.length - 1, Math.floor(rng.next() * Math.min(3, ideas.length)))]!;
  const size = clamp(c.want / 3, 0.5, 1.6) * dealMult(state);
  const funds = Math.round(((400 + 1000 * c.L.purse) * size) / 50) * 50;
  const pc = Math.round(clamp((c.L.kind === 'union' || c.L.kind === 'civic' ? 8 : 4) * size, 2, 14));
  const from = state.city.settings[c.leverId] ?? leverDef(c.leverId).def;
  const months = c.block ? 3 : leverDef(c.leverId).purse ? 7 : 6;
  return { id: state.nextUid++, lobbyId: c.L.id, leverId: c.leverId, from, to: c.to, block: c.block, funds, pc, day: state.day, deadline: state.day + months * 30, accepted: false };
}

/** A lobby comes to you with an offer. Returns false when no one has anything to ask. */
export function approach(state: GameState, rng: Rng, lobbyId?: string): Offer | undefined {
  const o = draftOffer(state, rng, lobbyId);
  if (!o) return undefined;
  (state.offers ??= []).push(o);
  push(state, { kind: 'offer', offerId: o.id });
  return o;
}

/** What the offer on the table says, for the memo. */
export function offerText(state: GameState, o: Offer) {
  const place = placeOf(state);
  const L = lobbyDef(o.lobbyId);
  const name = lobbyName(place, o.lobbyId);
  const sup = support(place, state.city, o.leverId, o.to);
  return {
    name, line: L.line,
    ask: offerWords(state, o),
    change: changeLabel(o.leverId, o.from, o.to),
    funds: fundsLabel(state, o.funds),
    pc: o.pc,
    by: formatDay(o.deadline, false),
    people: Math.round(sup.people * 100),
    rel: Math.round(lobbyState(state, o.lobbyId).rel),
  };
}

/** Take the money and the promise, or send them away. */
export function answerOffer(prev: GameState, accept: boolean): GameState {
  if (prev.pending?.kind !== 'offer') return prev;
  const state = structuredClone(prev);
  const id = (state.pending as { offerId: number }).offerId;
  const o = (state.offers ?? []).find((x) => x.id === id);
  finish(state);
  if (!o) return state;
  const place = placeOf(state);
  const name = lobbyName(place, o.lobbyId);
  const L = lobbyState(state, o.lobbyId);
  if (accept) {
    o.accepted = true;
    const before = { funds: state.stats.funds, pc: state.stats.pc };
    gain(state, { funds: o.funds, pc: o.pc });
    message(state, {
      title: `Deal with ${name}`,
      line: `You took ${fundsLabel(state, o.funds)} and their backing. They expect ${offerWords(state, o)} by ${formatDay(o.deadline, false)}.`,
      body: 'How you get there is your business: they will only ever see the result. Whatever you do not spend on it is yours to keep.',
      kind: 'request',
      impact: [
        { label: 'War chest', before: fundsLabel(state, before.funds), after: fundsLabel(state, state.stats.funds), tone: 'up' },
        { label: 'Political capital', before: `${Math.round(before.pc)}`, after: `${Math.round(state.stats.pc)}`, tone: 'up' },
      ],
    });
  } else {
    state.offers = state.offers!.filter((x) => x.id !== id);
    L.rel = clamp(L.rel - 2, -100, 100);
    message(state, { title: `You turned down ${name}`, line: 'They took it politely. They will ask someone else.', kind: 'request' });
  }
  return state;
}

function settle(state: GameState, o: Offer, kept: boolean) {
  const place = placeOf(state);
  const name = lobbyName(place, o.lobbyId);
  const L = lobbyState(state, o.lobbyId);
  const before = L.rel;
  state.offers = (state.offers ?? []).filter((x) => x.id !== o.id);
  if (kept) {
    L.rel = clamp(L.rel + 22, -100, 100);
    message(state, {
      title: `${name}: you delivered`,
      line: `They got what they paid for: ${offerWords(state, o)}. They will remember it in November.`,
      kind: 'request',
      impact: [{ label: `Standing with ${name}`, before: relWord(before), after: relWord(L.rel), tone: 'up' }],
    });
  } else {
    L.rel = clamp(L.rel - 30, -100, 100);
    const i0 = state.stats.integrity;
    gain(state, { integrity: -5 });
    message(state, {
      title: `${name}: you did not deliver`,
      line: o.block ? `You took their money to stop “${changeLabel(o.leverId, o.from, o.to)}”, and it went through. They are telling everyone.` : `You took their money for ${offerWords(state, o)}, and it did not happen. They are telling everyone.`,
      kind: 'request',
      impact: [
        { label: `Standing with ${name}`, before: relWord(before), after: relWord(L.rel), tone: 'down' },
        { label: 'Integrity', before: `${Math.round(i0)}`, after: `${Math.round(state.stats.integrity)}`, tone: 'down' },
      ],
    });
  }
}

export function relWord(rel: number): string {
  return rel >= 60 ? 'Ally' : rel >= 30 ? 'Friendly' : rel >= 10 ? 'Warm' : rel > -10 ? 'Neutral' : rel > -30 ? 'Cool' : rel > -60 ? 'Hostile' : 'Enemy';
}

/** A change came into force: lobbies notice, and deals that hinged on it are settled. `mine`: you made it happen. */
export function lobbiesOnChange(state: GameState, leverId: string, _from: number, to: number, wants: Record<string, number>, mine: boolean) {
  for (const L of lobbiesOf(placeOf(state))) {
    const w = wants[L.id] ?? 0;
    if (Math.abs(w) < 0.8) continue;
    const st = lobbyState(state, L.id);
    st.rel = clamp(st.rel + clamp(w * (mine ? 3 : 1), -12, 12), -100, 100);
  }
  for (const o of [...(state.offers ?? [])]) {
    if (!o.accepted || o.leverId !== leverId) continue;
    const toward = Math.sign(to - o.from) === Math.sign(o.to - o.from) && Math.abs(to - o.from) >= Math.abs(o.to - o.from);
    if (toward) settle(state, o, !o.block);
  }
}

/** What every lobby thinks of a change, worked out before it is made. */
export function wantsOf(state: GameState, leverId: string, to: number, sup = support(placeOf(state), state.city, leverId, to)): Record<string, number> {
  const out: Record<string, number> = {};
  for (const L of lobbiesOf(placeOf(state))) out[L.id] = lobbyWant(state, L.id, leverId, to, sup);
  return out;
}

/** Once a day: deadlines pass, and unanswered or stale offers are cleared away. */
export function lobbyDay(state: GameState) {
  for (const o of [...(state.offers ?? [])]) {
    if (o.deadline > state.day) continue;
    if (!o.accepted) state.offers = state.offers!.filter((x) => x.id !== o.id);
    else settle(state, o, !!o.block);
  }
}

/** Who stands with you, and against you, as a race opens. */
export function endorsements(state: GameState): { id: string; name: string; rel: number; funds: number; groups: Partial<Record<GroupId, number>> }[] {
  const place = placeOf(state);
  return lobbiesOf(place)
    .map((L) => ({ L, rel: lobbyState(state, L.id).rel }))
    .filter((x) => Math.abs(x.rel) >= 35)
    .map(({ L, rel }) => {
      const k = Math.sign(rel) * (Math.abs(rel) >= 60 ? 1 : 0.6);
      const groups: Partial<Record<GroupId, number>> = {};
      for (const [g, w] of Object.entries(L.voice)) groups[g as GroupId] = 0.05 * w * k;
      return { id: L.id, name: lobbyName(place, L.id), rel, funds: Math.round((900 * L.purse * Math.max(0, k)) / 50) * 50, groups };
    });
}

// ---------- meetings ----------

/** Someone you can book a meeting with on the calendar. */
export interface MeetTarget {
  id: string;
  kind: 'group' | 'district' | 'lobby';
  label: string;
  line: string;
}

/** Everyone who will take a meeting right now. */
export function meetTargets(state: GameState): MeetTarget[] {
  const place = placeOf(state);
  return [
    ...lobbiesOf(place).map((L): MeetTarget => ({ id: `lobby:${L.id}`, kind: 'lobby', label: lobbyName(place, L.id), line: L.line })),
    ...GROUP_IDS.map((g): MeetTarget => ({ id: `group:${g}`, kind: 'group', label: GROUPS[g].name, line: GROUPS[g].line })),
    ...place.districts.map((d): MeetTarget => ({ id: `district:${d.id}`, kind: 'district', label: d.name, line: 'Neighborhood leaders' })),
  ];
}

/** What the people across the table most want that you could do: a request with goodwill attached. */
function hearRequest(state: GameState, rng: Rng, weights: Record<GroupId, number>, who: string, group?: GroupId): Request | undefined {
  const place = placeOf(state);
  const taken = new Set(state.politics.requests.map((r) => r.leverId));
  const scored = possibleMoves(state).filter((mv) => !taken.has(mv.leverId)).map((mv) => {
    const sup = support(place, state.city, mv.leverId, mv.to);
    return { ...mv, score: GROUP_IDS.reduce((s, g) => s + weights[g] * sup.views[g], 0) };
  }).filter((x) => x.score > 0.6).sort((a, b) => b.score - a.score);
  if (!scored.length) return undefined;
  const c = scored[Math.floor(rng.next() * Math.min(3, scored.length))]!;
  const from = state.city.settings[c.leverId] ?? leverDef(c.leverId).def;
  const req: Request = { id: state.nextUid++, group, who, leverId: c.leverId, from, to: c.to, day: state.day, deadline: state.day + 150 };
  state.politics.requests.push(req);
  return req;
}

/**
 * The meeting happens: they make their case. Changes `state` in place, like the other
 * action results: it files a message, and may queue a decision.
 */
export function hearProposal(state: GameState, rng: Rng, targetId: string): void {
  const place = placeOf(state);
  const [kind, id] = targetId.split(':') as [string, string];
  if (kind === 'lobby') {
    const name = lobbyName(place, id);
    const st = lobbyState(state, id);
    const before = st.rel;
    st.rel = clamp(st.rel + 2 + 0.4 * (skill(state, 'negotiation') - 5), -100, 100);
    const o = approach(state, rng, id);
    message(state, {
      title: `You met ${name}`,
      line: o ? 'They came with an offer. It is on your desk.' : 'A friendly hour. They have nothing to ask of you right now.',
      kind: 'action',
      impact: [{ label: `Standing with ${name}`, before: relWord(before), after: `${relWord(st.rel)} (${st.rel >= before ? '+' : ''}${Math.round(st.rel - before)})`, tone: st.rel > before ? 'up' : 'flat' }],
    });
    return;
  }
  const group = kind === 'group' ? (id as GroupId) : undefined;
  const district = kind === 'district' ? place.districts.find((d) => d.id === id) : undefined;
  const label = group ? GROUPS[group].name : (district?.name ?? 'them');
  const weights = group
    ? (Object.fromEntries(GROUP_IDS.map((g) => [g, g === group ? 1 : 0])) as Record<GroupId, number>)
    : districtShares(place, state.city, district?.id ?? state.player.districtId);
  const a0 = group ? state.politics.approval[group] : undefined;
  if (group) addRecord(state, { [group]: 0.6 });
  else addRecord(state, Object.fromEntries(GROUP_IDS.map((g) => [g, 0.5 * weights[g]])));
  const req = hearRequest(state, rng, weights, group ? '' : `Neighbors from ${label}`, group);
  if (req && !group) req.who = `Neighbors from ${label}`;
  if (req && group) delete req.who;
  const impact: Impact[] = [];
  if (group && a0 !== undefined) impact.push({ label: `Approval among ${label.toLowerCase()}`, before: `${Math.round(a0)}%`, after: `${Math.round(state.politics.approval[group])}%`, tone: 'up' });
  if (req) impact.push({ label: 'New request', after: changeLabel(req.leverId, req.from, req.to), tone: 'flat' });
  message(state, {
    title: `You met ${group ? label.toLowerCase() : `neighbors from ${label}`}`,
    line: req ? `They asked for ${askLabel(req.leverId, req.from, req.to)}. Deliver it in the next five months and they will remember.` : 'They were glad to be heard, and had nothing new to ask.',
    kind: 'action', impact,
  });
}

/** What every lobby wants most (two each), working out each possible change only once. */
export function allWishes(state: GameState): Record<string, { leverId: string; to: number; want: number }[]> {
  const place = placeOf(state);
  const moves = possibleMoves(state).map((mv) => ({ ...mv, sup: support(place, state.city, mv.leverId, mv.to) }));
  const out: Record<string, { leverId: string; to: number; want: number }[]> = {};
  for (const L of lobbiesOf(place)) {
    out[L.id] = moves
      .map((mv) => ({ leverId: mv.leverId, to: mv.to, want: lobbyWant(state, L.id, mv.leverId, mv.to, mv.sup) }))
      .filter((x) => x.want > 1.2)
      .sort((x, y) => y.want - x.want)
      .slice(0, 2);
  }
  return out;
}
