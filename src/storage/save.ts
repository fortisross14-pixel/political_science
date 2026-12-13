import type { GameState } from '../engine/types';
import { CAMPAIGN, initWardOpinion } from '../engine/campaign';

const KEY = 'political-science.save.v1';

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
    if (s.version !== 1) return undefined;
    s.lastDone ??= {};
    s.deals ??= {};
    s.projects ??= [];
    if (!s.wardOpinion || !Object.keys(s.wardOpinion).length) initWardOpinion(s);
    s.career ??= { office: 'council', history: [], mayorRaceYear: CAMPAIGN.mayorYear };
    return s;
  } catch {
    return undefined;
  }
}

export function clearSave() {
  localStorage.removeItem(KEY);
}
