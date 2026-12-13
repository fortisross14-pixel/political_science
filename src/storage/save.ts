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
/** The save before the latest one: if the latest cannot be read, this one can be. */
const backupKey = (slot: number) => `${slotKey(slot)}.bak`;

/** Three careers can be kept side by side. */
export const SLOTS = [1, 2, 3] as const;

/** The wrapper version this build writes, and the newest career version it understands. */
const PAYLOAD_V = 1;
const STATE_V = 2;

/** What a slot's key holds: the career, wrapped so the wrapper can change later without losing it. */
interface Payload {
  v: number;
  savedAt: number;
  state: GameState;
}

/** Enough to show a slot on the home screen without loading the career. */
export interface SlotSummary {
  slot: number;
  /** The slot holds something that cannot be read. */
  broken?: boolean;
  /** Saved by a newer version of the game: kept as it is, not played here. */
  newer?: boolean;
  /** Why it cannot be opened, in a line. */
  problem?: string;
  /** A backup that can be opened instead. */
  backup?: boolean;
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

export type SaveResult = { ok: true; savedAt: number; bytes: number } | { ok: false; error: 'quota' | 'blocked' | 'verify' | 'unknown'; message: string };
export type LoadResult =
  | { ok: true; state: GameState; fromBackup?: boolean }
  | { ok: false; reason: 'empty' | 'broken' | 'newer' | 'migrate'; message: string };

// ---------- storage ----------

/** The browser's storage, or a stand-in under test. Every access is guarded: a blocked storage throws. */
function store(): Storage | undefined {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage;
  } catch {
    return undefined;
  }
}

function getRaw(key: string): string | null {
  try {
    return store()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function errorOf(e: unknown): { error: 'quota' | 'blocked' | 'unknown'; message: string } {
  const name = (e as { name?: string })?.name ?? '';
  if (/quota/i.test(name) || /quota|exceeded|full/i.test(String((e as Error)?.message ?? ''))) return { error: 'quota', message: 'The browser has no room left for saves.' };
  if (/security|notallowed/i.test(name)) return { error: 'blocked', message: 'The browser does not allow this page to save.' };
  return { error: 'unknown', message: 'The career could not be saved.' };
}

/** Write a key and read it back. Nothing counts as saved until it is there to be read. */
function putRaw(key: string, value: string): SaveResult {
  const st = store();
  if (!st) return { ok: false, error: 'blocked', message: 'The browser does not allow this page to save.' };
  try {
    st.setItem(key, value);
  } catch (e) {
    return { ok: false, ...errorOf(e) };
  }
  if (getRaw(key) !== value) return { ok: false, error: 'verify', message: 'The save did not read back the same.' };
  return { ok: true, savedAt: Date.now(), bytes: value.length };
}

// ---------- reading ----------

type Parsed = { ok: true; p: Payload } | { ok: false; reason: 'broken' | 'newer'; message: string };

/** Read a payload, checking its shape and its version. Unknown later versions are refused, not "repaired". */
export function parsePayload(raw: string): Parsed {
  let p: Payload;
  try {
    p = JSON.parse(raw) as Payload;
  } catch {
    return { ok: false, reason: 'broken', message: 'The file is damaged: it is not a saved career.' };
  }
  if (!plain(p) || typeof p.v !== 'number' || !plain(p.state)) return { ok: false, reason: 'broken', message: 'The file is damaged: it is not a saved career.' };
  if (p.v > PAYLOAD_V || (typeof p.state.version === 'number' && p.state.version > STATE_V)) return { ok: false, reason: 'newer', message: 'Saved by a newer version of the game. It is kept as it is.' };
  const problems = checkState(p.state);
  if (problems.length) return { ok: false, reason: 'broken', message: `The file is damaged: ${problems[0]}.` };
  return { ok: true, p };
}

/** What is wrong with a saved career, if anything: the checks a career must pass before it is played. */
export function checkState(s: unknown): string[] {
  const out: string[] = [];
  if (!plain(s)) return ['no career in it'];
  const g = s as unknown as GameState;
  if (g.version !== STATE_V) out.push('unknown career version');
  if (!plain(g.player) || typeof g.player.name !== 'string') out.push('no player');
  if (!plain(g.stats)) out.push('no figures');
  if (!plain(g.city) || !plain(g.politics)) out.push('no place');
  if (typeof g.day !== 'number' || !Number.isInteger(g.day) || g.day < 0) out.push('the date is wrong');
  if (g.seat !== 'council' && g.seat !== 'mayor') out.push('unknown office');
  if (!Array.isArray(g.members) || !Array.isArray(g.inbox) || !Array.isArray(g.proposals)) out.push('lists are missing');
  if (out.length) return out;
  let place;
  try {
    place = placeDef(g.placeId);
  } catch {
    return [`unknown place ${String(g.placeId)}`];
  }
  if (!place.districts.some((d) => d.id === g.player.districtId) && !place.caucuses?.some((d) => d.id === g.player.districtId)) out.push('unknown district');
  return out;
}

/** The raw career in a slot, or why it cannot be read. One bad slot never touches the others. */
function readSlot(slot: number, key = slotKey(slot)): Parsed | undefined {
  const raw = getRaw(key);
  if (!raw) return undefined;
  return parsePayload(raw);
}

/** Open a slot: the latest save, or the backup when the latest cannot be read or brought up to date. */
export function openSlot(slot: number): LoadResult {
  const main = readSlot(slot);
  if (!main) return { ok: false, reason: 'empty', message: 'Nobody holds this file yet.' };
  if (main.ok) {
    try {
      return { ok: true, state: migrate(structuredClone(main.p.state)) };
    } catch {
      /* try the backup */
    }
  } else if (main.reason === 'newer') return { ok: false, reason: 'newer', message: main.message };
  const bak = readSlot(slot, backupKey(slot));
  if (bak?.ok) {
    try {
      return { ok: true, state: migrate(structuredClone(bak.p.state)), fromBackup: true };
    } catch {
      /* neither opens */
    }
  }
  return main.ok ? { ok: false, reason: 'migrate', message: 'This career could not be brought up to date. The file is kept as it is.' } : { ok: false, reason: 'broken', message: main.message };
}

export function loadSlot(slot: number): GameState | undefined {
  const r = openSlot(slot);
  return r.ok ? r.state : undefined;
}

// ---------- writing ----------

/**
 * Save a career. The save before it is kept as a backup. Reports whether it worked: a failed save
 * leaves the last good one where it was.
 */
export function saveSlot(slot: number, state: GameState): SaveResult {
  let json: string;
  try {
    json = JSON.stringify({ v: PAYLOAD_V, savedAt: Date.now(), state } satisfies Payload);
  } catch {
    return { ok: false, error: 'unknown', message: 'The career could not be written down.' };
  }
  const prev = getRaw(slotKey(slot));
  // Keep the last save that can be read as the backup. A backup that does not fit is dropped, never the career.
  if (prev && prev !== json && parsePayload(prev).ok && !putRaw(backupKey(slot), prev).ok) removeRaw(backupKey(slot));
  let r = putRaw(slotKey(slot), json);
  if (!r.ok && r.error === 'quota') {
    // Make room: the backup goes first.
    removeRaw(backupKey(slot));
    r = putRaw(slotKey(slot), json);
  }
  return r;
}

function removeRaw(key: string) {
  try {
    store()?.removeItem(key);
  } catch {
    /* nothing to remove */
  }
}

export function clearSlot(slot: number) {
  removeRaw(slotKey(slot));
  removeRaw(backupKey(slot));
}

/** Put the backup back in place of a latest save that cannot be read. */
export function restoreBackup(slot: number): SaveResult {
  const raw = getRaw(backupKey(slot));
  if (!raw || !parsePayload(raw).ok) return { ok: false, error: 'unknown', message: 'There is no backup to restore.' };
  return putRaw(slotKey(slot), raw);
}

export function slotSummary(slot: number): SlotSummary | undefined {
  const p = readSlot(slot);
  if (!p) return undefined;
  if (!p.ok) {
    const bak = readSlot(slot, backupKey(slot));
    return { slot, broken: p.reason === 'broken', newer: p.reason === 'newer', problem: p.message, backup: !!bak?.ok, name: '', seat: 'council', placeId: '', districtId: '', day: 0, savedAt: 0 };
  }
  const s = p.p.state;
  const approval = s.stats.approval;
  return {
    slot, name: s.player.name, seat: s.seat, placeId: s.placeId, districtId: s.player.districtId, day: s.day,
    approval: typeof approval === 'number' && Number.isFinite(approval) ? approval : undefined,
    over: s.gameOver, elect: s.career?.elect, savedAt: p.p.savedAt,
  };
}

// ---------- files ----------

/** The slot's file exactly as it is stored, broken or not, for keeping somewhere safe. */
export function exportSlot(slot: number): string | undefined {
  return getRaw(slotKey(slot)) ?? getRaw(backupKey(slot)) ?? undefined;
}

/** Load a career file into a slot. It must open here first; nothing is written if it does not. */
export function importSlot(slot: number, text: string): SaveResult | { ok: false; error: 'invalid'; message: string } {
  let raw = text.trim();
  // A bare career (not wrapped) is accepted too.
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    if (plain(j) && j.version === STATE_V && !('state' in j)) raw = JSON.stringify({ v: PAYLOAD_V, savedAt: Date.now(), state: j });
  } catch {
    /* parsePayload explains */
  }
  const p = parsePayload(raw);
  if (!p.ok) return { ok: false, error: 'invalid', message: p.message };
  try {
    migrate(structuredClone(p.p.state));
  } catch {
    return { ok: false, error: 'invalid', message: 'This career could not be brought up to date.' };
  }
  return saveSlot(slot, p.p.state);
}

/** A career saved by an earlier version, under the old single key, moves into the first free slot. Runs once. The old copy is removed only once the new one reads back. */
export function adoptOldSave() {
  const raw = getRaw(OLD_KEY);
  if (!raw) return;
  const free = SLOTS.find((i) => !getRaw(slotKey(i)));
  if (free === undefined) return;
  let s: GameState;
  try {
    s = JSON.parse(raw) as GameState;
  } catch {
    return; // an unreadable old save is left where it is
  }
  if (checkState(s).length) return;
  if (saveSlot(free, s).ok && loadSlot(free)) removeRaw(OLD_KEY);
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
