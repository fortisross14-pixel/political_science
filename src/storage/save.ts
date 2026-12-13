import { syncApproval } from '../engine/core';
import { newGame } from '../engine/sim';
import type { GameState } from '../engine/types';

const KEY = 'political-science.save.v2';

export function saveGame(state: GameState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: play on without saving */
  }
}

const plain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Fill what a saved career lacks from a freshly made one: numbers that are missing or broken
 * (a number that went bad is stored as null), and whole fields added by later versions.
 * What the save holds is never overwritten.
 */
export function mend(saved: Record<string, unknown>, fresh: Record<string, unknown>) {
  for (const [k, f] of Object.entries(fresh)) {
    const v = saved[k];
    if (typeof f === 'number') {
      if (typeof v !== 'number' || !Number.isFinite(v)) saved[k] = f;
    } else if (plain(f)) {
      if (plain(v)) mend(v, f);
      else if (v === undefined || v === null) saved[k] = structuredClone(f);
    } else if (Array.isArray(f) && Array.isArray(v)) {
      v.forEach((item, i) => {
        if (plain(item) && plain(f[i])) mend(item, f[i] as Record<string, unknown>);
      });
    }
  }
}

/** Bring a career saved by any earlier version up to date. */
export function migrate(s: GameState): GameState {
  // Careers saved before appointees and legacy existed.
  s.career.record ??= [];
  s.career.target ??= '';
  for (const m of s.members) m.seats ??= 1;
  // Saved before the balance pass.
  s.eventLast ??= {};
  s.politics.decreeDays ??= [];
  s.politics.loans ??= 0;
  s.politics.emergencies ??= 0;
  // Anything else a later version added, and any number that went bad along the way.
  try {
    const fresh = newGame({ name: s.player.name, party: s.player.party, placeId: s.placeId, districtId: s.player.districtId, seat: s.seat, seed: s.seed });
    const rec = (v: unknown) => v as Record<string, unknown>;
    mend(rec(s.city), rec(fresh.city));
    mend(rec(s.stats), rec(fresh.stats));
    mend(rec(s.opinion), rec(fresh.opinion));
    mend(rec(s.politics), rec(fresh.politics));
    for (const m of s.members) mend(rec(m), { rel: 0, econ: 0, soc: 0 });
  } catch {
    /* a career this cannot rebuild a reference for is loaded as it is */
  }
  syncApproval(s);
  return s;
}

export function loadGame(): GameState | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as GameState;
    if (s.version !== 2) return undefined;
    return migrate(s);
  } catch {
    return undefined;
  }
}

export function clearSave() {
  localStorage.removeItem(KEY);
}
