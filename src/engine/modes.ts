// B01: difficulty, chosen when a career starts. Every difference is a number shown to the player;
// Standard is the game as it was tuned and tested.
import type { GameState } from './types';

export type Mode = 'relaxed' | 'standard' | 'expert';

export interface ModeDef {
  id: Mode;
  name: string;
  note: string;
  /** Daily recovery of energy and political capital. */
  energy: number;
  capital: number;
  /** How often something unexpected lands on your desk. */
  events: number;
  /** How much money opponents raise in a campaign. */
  rivals: number;
  /** What a budget emergency costs you with everyone. */
  blame: number;
}

export const MODES: ModeDef[] = [
  { id: 'relaxed', name: 'Relaxed', note: 'More time to learn: you recover faster, surprises are rarer, opponents are poorer.', energy: 1.3, capital: 1.3, events: 0.7, rivals: 0.8, blame: 0.5 },
  { id: 'standard', name: 'Standard', note: 'The game as it was balanced.', energy: 1, capital: 1, events: 1, rivals: 1, blame: 1 },
  { id: 'expert', name: 'Expert', note: 'Slower recovery, more surprises, better-funded opponents.', energy: 0.85, capital: 0.85, events: 1.25, rivals: 1.2, blame: 1.5 },
];

export const modeOf = (s: Pick<GameState, 'mode'>): ModeDef => MODES.find((m) => m.id === s.mode) ?? MODES[1]!;

/** The differences from Standard, in words: '×1.3 energy recovery' and so on. */
export function modeTerms(m: ModeDef): string[] {
  if (m.id === 'standard') return [];
  const pct = (v: number) => `${v > 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 100)}%`;
  return [
    `${pct(m.energy)} energy recovery`,
    `${pct(m.capital)} capital recovery`,
    `${pct(m.events)} surprises`,
    `${pct(m.rivals)} opponents’ money`,
    `${pct(m.blame)} blame for budget emergencies`,
  ];
}
