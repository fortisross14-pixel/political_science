import { upgradeInitiatives } from '../world/model';
import { placeDef } from '../world/places';
import { actionDef } from '../data/actions';
import { slotOf } from '../engine/calendar';
import { syncApproval } from '../engine/core';
import { newGame } from '../engine/sim';
import { flatSkills, markScale, onOldScale, parOf, SKILL_IDS, SKILL_MAX } from '../engine/skills';
import type { GameState } from '../engine/types';

/** The single save of earlier versions; it is moved into a slot the first time the game opens. */
const OLD_KEY = 'political-science.save.v2';
const slotKey = (slot: number) => `political-science.slot.${slot}`;

/** Three careers can be kept side by side. */
export const SLOTS = [1, 2, 3] as const;

/** What a slot's key holds: the career, wrapped so the wrapper can change later without losing it. */
interface Payload {
  v: 1;
  savedAt: number;
  state: GameState;
}

/** Enough to show a slot on the home screen without loading the career. */
export interface SlotSummary {
  slot: number;
  /** The slot holds something that cannot be read. */
  broken?: boolean;
  name: string;
  seat: GameState['seat'];
  placeId: string;
  districtId: string;
  day: number;
  approval?: number;
  over?: string;
  elect?: string;
  savedAt: number;
}

export function saveSlot(slot: number, state: GameState) {
  try {
    const payload: Payload = { v: 1, savedAt: Date.now(), state };
    localStorage.setItem(slotKey(slot), JSON.stringify(payload));
  } catch {
    /* storage full or blocked: play on without saving */
  }
}

/** The raw career in a slot, or 'broken' when the slot holds something unreadable. One bad slot never touches the others. */
function readSlot(slot: number): Payload | 'broken' | undefined {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(slotKey(slot));
  } catch {
    return undefined;
  }
  if (!raw) return undefined;
  try {
    const p = JSON.parse(raw) as Payload;
    if (p?.v !== 1 || p.state?.version !== 2 || !p.state.player || !p.state.stats) return 'broken';
    return p;
  } catch {
    return 'broken';
  }
}

export function loadSlot(slot: number): GameState | undefined {
  const p = readSlot(slot);
  if (!p || p === 'broken') return undefined;
  try {
    return migrate(p.state);
  } catch {
    return undefined;
  }
}

export function clearSlot(slot: number) {
  try {
    localStorage.removeItem(slotKey(slot));
  } catch {
    /* nothing to clear */
  }
}

export function slotSummary(slot: number): SlotSummary | undefined {
  const p = readSlot(slot);
  if (!p) return undefined;
  if (p === 'broken') return { slot, broken: true, name: '', seat: 'council', placeId: '', districtId: '', day: 0, savedAt: 0 };
  const s = p.state;
  const approval = s.stats.approval;
  return {
    slot, name: s.player.name, seat: s.seat, placeId: s.placeId, districtId: s.player.districtId, day: s.day,
    approval: typeof approval === 'number' && Number.isFinite(approval) ? approval : undefined,
    over: s.gameOver, elect: s.career?.elect, savedAt: p.savedAt,
  };
}

/** A career saved by an earlier version, under the old single key, moves into the first free slot. Runs once. */
export function adoptOldSave() {
  try {
    const raw = localStorage.getItem(OLD_KEY);
    if (!raw) return;
    const free = SLOTS.find((i) => !localStorage.getItem(slotKey(i)));
    if (free === undefined) return;
    const s = JSON.parse(raw) as GameState;
    if (s?.version === 2 && s.player && s.stats) saveSlot(free, s);
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* an unreadable old save is left where it is */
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
    } else if (Array.isArray(f)) {
      if (Array.isArray(v)) {
        v.forEach((item, i) => {
          if (plain(item) && plain(f[i])) mend(item, f[i] as Record<string, unknown>);
        });
      } else if (v === undefined || v === null) saved[k] = structuredClone(f);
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
  // Saved before the calendar had times of day: one action at a time, counted in days.
  if (!Array.isArray(s.schedule)) {
    const legacy = s as unknown as { action?: Record<string, unknown>; queue?: Record<string, unknown>[] };
    s.schedule = [];
    let cursor = slotOf(s.day + 1, 0);
    for (const a of [legacy.action, ...(legacy.queue ?? [])]) {
      if (!a || typeof a.defId !== 'string') continue;
      try {
        const def = actionDef(a.defId);
        const { start, end, ...rest } = a as { start?: number; end?: number } & Record<string, unknown>;
        void end;
        let slot = Math.max(cursor, slotOf(typeof start === 'number' ? start : 0, 0));
        if (def.slots >= 3 && slot % 3) slot += 3 - (slot % 3);
        s.schedule.push({ ...rest, defId: def.id, slot, slots: def.slots });
        cursor = slot + def.slots;
      } catch {
        /* an activity that no longer exists is dropped */
      }
    }
    delete legacy.action;
    delete legacy.queue;
  }
  // Saved before interest groups, the monthly record, skills and staff.
  s.lobbies ??= {};
  s.offers ??= [];
  s.trail ??= [];
  s.staff ??= { hired: [], openings: [] };
  s.nextLobby ??= s.day + 20;
  // Saved while skills ran from 1 to 10: everything doubles, once. A career from before skills gets an ordinary sheet for its office.
  if (onOldScale(s.player)) {
    if (s.player.skills) for (const k of SKILL_IDS) s.player.skills[k] = Math.min(SKILL_MAX, (s.player.skills[k] ?? 5) * 2);
    else s.player.skills = flatSkills(parOf(s));
    for (const c of s.contacts ?? []) c.level = Math.min(SKILL_MAX, c.level * 2);
    markScale(s.player);
  }
  // Anything else a later version added, and any number that went bad along the way.
  try {
    const fresh = newGame({ name: s.player.name, party: s.player.party, placeId: s.placeId, districtId: s.player.districtId, seat: s.seat, seed: s.seed });
    const rec = (v: unknown) => v as Record<string, unknown>;
    // Programs that ran by district are now initiatives with levels.
    upgradeInitiatives(placeDef(s.placeId), s.city);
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
