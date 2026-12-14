// Which careers you may start: at first a seat on the council of a small town in New York, Vermont
// or Ohio. Winning a race for the top job opens more: that office itself, and the legislature of
// that level anywhere. Kept on this device across careers.
import { placeDef, PLACES, STATES, tierOf } from '../world/places';
import type { PlaceDef } from '../world/types';
import type { GameState, Seat } from './types';

/** The small towns every new player may start in, on the council. */
export const STARTER_TOWNS = ['maple-hollow', 'pine-notch', 'granite-falls', 'sugar-gap', 'oberfield'];
export const STARTER_STATES = [...new Set(STARTER_TOWNS.map((id) => PLACES.find((p) => p.id === id)!.state))];

/** Keys: `exec:<placeId>` to start in that top job; `leg:<tier>` to start in any legislature of that tier. */
export type Unlocks = string[];

const execKey = (p: PlaceDef) => `exec:${tierOf(p) === 'nation' ? 'US' : p.id}`;
const LEVEL_NAME = { local: 'a city council', state: 'a state legislature', nation: 'Congress' } as const;

/** May a new career start here, in this seat? If not, what would open it. */
export function startLock(unlocks: Unlocks, place: PlaceDef, seat: Seat): string | undefined {
  if (unlocks.includes('*')) return undefined;
  const tier = tierOf(place);
  if (seat === 'mayor') {
    if (unlocks.includes(execKey(place))) return undefined;
    return tier === 'local' ? `Win a race for ${place.title.toLowerCase()} of ${place.name} to start here` : tier === 'state' ? `Win the governor’s race in ${place.name} to start here` : 'Win the presidency to start here';
  }
  if (tier === 'local' && STARTER_TOWNS.includes(place.id)) return undefined;
  if (unlocks.includes(`leg:${tier}`)) return undefined;
  return tier === 'local' ? 'Win the top job of any town to open every council' : tier === 'state' ? 'Win a governor’s race to open every legislature' : 'Win the presidency to open Congress';
}

/** Is anything at all open in this state (or the nation, for 'US')? */
export function stateOpen(unlocks: Unlocks, stateId: string): boolean {
  if (unlocks.includes('*')) return true;
  if (stateId === 'US') return unlocks.some((k) => k === 'exec:US' || k === 'leg:nation');
  if (STARTER_STATES.includes(stateId) || unlocks.includes('leg:local')) return true;
  const st = STATES.find((s) => s.id === stateId);
  return !!st && unlocks.some((k) => k.startsWith('exec:') && (k.slice(5) === stateId || PLACES.find((p) => p.id === k.slice(5))?.state === stateId));
}

/** What winning a race for the top job here opens, and a line saying so. Nothing new: undefined. */
export function earnUnlocks(state: GameState, placeId: string): { keys: string[]; line: string } | undefined {
  const place = placeDef(placeId);
  const tier = tierOf(place);
  const keys = [execKey(place), `leg:${tier}`];
  const have = state.unlocked ?? [];
  const fresh = keys.filter((k) => !have.includes(k));
  if (!fresh.length) return undefined;
  state.unlocked = [...have, ...fresh];
  const top = tier === 'local' ? `${place.title.toLowerCase()} of ${place.name}` : tier === 'state' ? `governor of ${place.name}` : 'president';
  return { keys: fresh, line: `New careers can now start as ${top}, or in ${LEVEL_NAME[tier]} anywhere${tier === 'local' ? ', in every state' : ''}.` };
}
