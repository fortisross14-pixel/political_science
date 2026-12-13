// Interest groups: who you can sit down with, and what they ask for when you do.
import { GROUPS, GROUP_IDS } from '../world/groups';
import { message, placeOf } from './core';
import type { Rng } from './rng';
import type { GameState } from './types';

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
    ...GROUP_IDS.map((g): MeetTarget => ({ id: `group:${g}`, kind: 'group', label: GROUPS[g].name, line: GROUPS[g].line })),
    ...place.districts.map((d): MeetTarget => ({ id: `district:${d.id}`, kind: 'district', label: d.name, line: 'Neighborhood leaders' })),
  ];
}

/**
 * The meeting happens: they make their case. Changes `state` in place, like the other
 * action results: it files a message, and may queue a decision.
 */
export function hearProposal(state: GameState, _rng: Rng, targetId: string): void {
  const who = meetTargets(state).find((t) => t.id === targetId);
  message(state, { title: `You met ${who?.label ?? 'them'}`, line: 'They had nothing to ask of you today.', kind: 'action' });
}
