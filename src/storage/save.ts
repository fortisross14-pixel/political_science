import type { GameState } from '../engine/types';

const KEY = 'political-science.save.v2';

export function saveGame(state: GameState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: play on without saving */
  }
}

export function loadGame(): GameState | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as GameState;
    if (s.version !== 2) return undefined;
    // Careers saved before appointees and legacy existed.
    s.career.record ??= [];
    s.career.target ??= '';
    for (const m of s.members) m.seats ??= 1;
    // Saved before the balance pass.
    s.eventLast ??= {};
    s.politics.decreeDays ??= [];
    s.politics.loans ??= 0;
    s.politics.emergencies ??= 0;
    return s;
  } catch {
    return undefined;
  }
}

export function clearSave() {
  localStorage.removeItem(KEY);
}
