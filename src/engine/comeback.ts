// F04: after an ordinary defeat, a next chapter rather than the end. Two years out of office (party
// work, teaching, some consulting), then a race closer to home. Removal, recall and misconduct still
// end a career. What you did, who you know, what you learned and what people remember all carry over;
// the office, its staff and its war chest do not.
import { isState, PLACES, placeDef, statePlace, tierOf } from '../world/places';
import { ageOn } from './skills';
import { dayOf, ymd } from './calendar';
import { chronicle, leavePlace } from './chronicle';
import { message, placeOf } from './core';
import { closeOffice, officeTitle } from './legacy';
import { newGame } from './sim';
import type { GameState } from './types';

export const COMEBACK = { years: 2, oldest: 78, keepFunds: 0.4 } as const;

export interface ComebackOption {
  placeId: string;
  districtId: string;
  title: string;
  line: string;
}

/** Why there is no comeback from this ending, if there is none. */
export function comebackError(s: GameState): string | undefined {
  if (!s.gameOver) return 'Your career is not over';
  if (s.lostBy !== 'election') return 'Removal from office ends a career; there is no way back from that';
  if (ageOn(s, s.day) + COMEBACK.years > COMEBACK.oldest) return 'Time to write the memoir';
  return undefined;
}

/** Where you could run again: your home town's council, and your state's legislature if you have held office at that level. */
export function comebackOptions(s: GameState): ComebackOption[] {
  if (comebackError(s)) return [];
  const here = placeOf(s);
  const local = PLACES.filter((p) => tierOf(p) === 'local');
  // Home: where the career started, if that was a town; else the town of the district you represent.
  const first = (s.chronicle ?? []).map((c) => placeDef(c.placeId)).find((p) => tierOf(p) === 'local');
  const viaDistrict = here.districts.find((d) => d.id === s.player.districtId)?.town;
  const home = first ?? (viaDistrict ? placeDef(viaDistrict) : local.find((p) => p.state === here.state) ?? local[0]!);
  const out: ComebackOption[] = [];
  const homeD = home.districts[0]!;
  out.push({ placeId: home.id, districtId: homeD.id, title: `${home.name} ${home.districts.length > 1 ? 'council' : 'board'}, ${homeD.name}`, line: 'Start again where people know you: a seat on the local council.' });
  const wasUp = (s.chronicle ?? []).some((c) => c.kind === 'office' && tierOf(placeDef(c.placeId)) !== 'local') || tierOf(here) !== 'local';
  const st = home.state ? statePlace(home.state) : undefined;
  if (wasUp && st && isState(st)) {
    const d = st.districts.find((x) => x.town === home.id) ?? st.districts[0]!;
    out.push({ placeId: st.id, districtId: d.id, title: `${st.name} legislature, ${d.name}`, line: 'A seat in the state legislature: a bigger stage, and a harder race to come back from.' });
  }
  return out;
}

/** Two years on, sworn into a seat again, with everything you carried. */
export function comeback(prev: GameState, option: ComebackOption): GameState {
  if (comebackError(prev)) return prev;
  const old = structuredClone(prev);
  closeOffice(old);
  leavePlace(old);
  const { y } = ymd(old.day);
  const start = dayOf(y + COMEBACK.years, 0, 1);
  const p = old.player;
  const s = newGame({
    name: p.name, party: p.party, placeId: option.placeId, districtId: option.districtId, seat: 'council',
    seed: (old.seed * 2654435761) % 2 ** 31, age: p.age, gender: p.gender, profile: p.profile, mode: old.mode, startDay: start,
  });
  // Age is kept as it was on the first day of the career; the calendar does the rest.
  // You, as you are: skills learned, integrity kept or lost, some of the money, all of the memory.
  s.player = { ...p, districtId: option.districtId };
  s.stats.integrity = old.stats.integrity;
  s.stats.funds = Math.round(old.stats.funds * COMEBACK.keepFunds);
  s.career.history = old.career.history;
  s.career.record = old.career.record;
  s.chronicle = old.chronicle;
  s.former = old.former;
  s.contacts = old.contacts;
  s.foes = old.foes;
  s.arcs = old.arcs;
  s.comebacks = (old.comebacks ?? 0) + 1;
  // The same save, continued: the screen that asked for this is not stale.
  s.rev = old.rev;
  // People who knew your name still do, a little.
  for (const d of Object.keys(s.opinion)) s.opinion[d]!.rec = Math.min(1, s.opinion[d]!.rec + 0.1);
  chronicle(s, 'comeback', `After ${COMEBACK.years} years out of office, ran again: ${option.title}`, 'good');
  message(s, {
    title: 'The comeback',
    line: `Two years after leaving office as ${officeTitle(prev).toLowerCase()}, you are back: ${option.title}.`,
    body: 'Party work, a class at the college, some consulting. The people who remember you are still here, and so is your record. The voters will judge both.',
    kind: 'info',
  });
  return s;
}
