// Q01: a career is never silently lost. Saves report failure, keep a backup, and refuse what they cannot read.
import { describe, expect, it } from 'vitest';
import { newGame, continueSim } from '../engine/sim';
import type { GameState } from '../engine/types';
import { NATION } from '../world/nation';
import { PLACES, placeDef } from '../world/places';
import { STATE_PLACES } from '../world/statehouses';
import { adoptOldSave, checkState, clearSlot, exportSlot, importSlot, loadSlot, openSlot, restoreBackup, saveSlot, slotSummary } from './save';

const mk = (seat: GameState['seat'] = 'council', seed = 3, place = PLACES[0]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat, seed });
};

/** A stand-in for the browser's storage that can be made to fail. */
function withStore(fn: (store: Map<string, string>, ctl: { full: boolean; blocked: boolean; lie: boolean }) => void) {
  const store = new Map<string, string>();
  const ctl = { full: false, blocked: false, lie: false, limit: Infinity };
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => {
      if (ctl.blocked) throw Object.assign(new Error('denied'), { name: 'SecurityError' });
      return store.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (ctl.blocked) throw Object.assign(new Error('denied'), { name: 'SecurityError' });
      if (ctl.full) throw Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
      // A storage that says yes and keeps something else.
      store.set(k, ctl.lie ? v.slice(0, 10) : v);
    },
    removeItem: (k: string) => void store.delete(k),
  };
  try {
    fn(store, ctl);
  } finally {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
}

describe('saving (Q01)', () => {
  it('reports success, with the size', () => {
    withStore(() => {
      const r = saveSlot(1, mk());
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.bytes).toBeGreaterThan(1000);
    });
  });

  it('a full storage is reported, and the last good save stays', () => {
    withStore((store, ctl) => {
      const a = mk();
      expect(saveSlot(1, a).ok).toBe(true);
      const before = store.get('political-science.slot.1');
      ctl.full = true;
      const r = saveSlot(1, continueSim(a));
      expect(r).toMatchObject({ ok: false, error: 'quota' });
      expect(store.get('political-science.slot.1')).toBe(before);
      expect(loadSlot(1)!.day).toBe(a.day);
    });
  });

  it('a blocked storage is reported, not ignored', () => {
    withStore((_, ctl) => {
      ctl.blocked = true;
      expect(saveSlot(1, mk())).toMatchObject({ ok: false, error: 'blocked' });
    });
  });

  it('a save that does not read back is not counted as saved', () => {
    withStore((_, ctl) => {
      ctl.lie = true;
      expect(saveSlot(1, mk())).toMatchObject({ ok: false, error: 'verify' });
    });
  });

  it('the save before the latest is kept, and opens when the latest is damaged', () => {
    withStore((store) => {
      const a = mk('council', 4);
      const b = continueSim(a);
      saveSlot(2, a);
      saveSlot(2, b);
      expect(loadSlot(2)!.day).toBe(b.day);
      store.set('political-science.slot.2', '{"v":1,"state":{"version":2}}');
      const r = openSlot(2);
      expect(r).toMatchObject({ ok: true, fromBackup: true });
      if (r.ok) expect(r.state.day).toBe(a.day);
      expect(slotSummary(2)).toMatchObject({ broken: true, backup: true });
      expect(restoreBackup(2).ok).toBe(true);
      expect(slotSummary(2)).toMatchObject({ day: a.day, name: 'Test' });
    });
  });

  it('a career from a newer version is kept as it is, not repaired', () => {
    withStore((store) => {
      const s = mk() as unknown as { version: number };
      s.version = 3;
      const raw = JSON.stringify({ v: 1, savedAt: 1, state: s });
      store.set('political-science.slot.1', raw);
      expect(openSlot(1)).toMatchObject({ ok: false, reason: 'newer' });
      expect(slotSummary(1)).toMatchObject({ newer: true });
      store.set('political-science.slot.3', JSON.stringify({ v: 9, savedAt: 1, state: mk() }));
      expect(openSlot(3)).toMatchObject({ ok: false, reason: 'newer' });
      // Nothing was rewritten.
      expect(store.get('political-science.slot.1')).toBe(raw);
    });
  });

  it('a career with an unknown place or broken date is refused', () => {
    const s = mk();
    expect(checkState(s)).toEqual([]);
    expect(checkState({ ...s, placeId: 'atlantis' })[0]).toMatch(/unknown place/);
    expect(checkState({ ...s, day: -3 })).toContain('the date is wrong');
    expect(checkState({ ...s, seat: 'king' })).toContain('unknown office');
    expect(checkState({ ...s, player: { ...s.player, districtId: 'nowhere' } })).toContain('unknown district');
  });

  it('every place and office starts as a career that passes the checks', () => {
    for (const p of [...PLACES, ...STATE_PLACES, NATION]) {
      for (const seat of ['council', 'mayor'] as const) {
        const s = newGame({ name: 'T', party: 'R', placeId: p.id, districtId: p.districts[0]!.id, seat, seed: 2 });
        expect(checkState(s), `${p.id} ${seat}`).toEqual([]);
      }
    }
  });

  it('three slots stay apart, and clearing one takes its backup too', () => {
    withStore((store) => {
      saveSlot(1, mk('council', 1));
      saveSlot(1, mk('council', 2));
      saveSlot(3, mk('mayor', 3, PLACES[2]!.id));
      clearSlot(1);
      expect([...store.keys()]).toEqual(['political-science.slot.3']);
      expect(loadSlot(3)!.placeId).toBe(PLACES[2]!.id);
    });
  });

  it('export and import carry a career between slots; a bad file writes nothing', () => {
    withStore((store) => {
      const a = continueSim(mk('mayor', 5, PLACES[3]!.id));
      saveSlot(1, a);
      const file = exportSlot(1)!;
      expect(importSlot(2, file).ok).toBe(true);
      expect(loadSlot(2)!.day).toBe(a.day);
      // A bare career, as older exports might be.
      expect(importSlot(3, JSON.stringify(a)).ok).toBe(true);
      const before = [...store.entries()];
      expect(importSlot(3, 'hello')).toMatchObject({ ok: false, error: 'invalid' });
      expect(importSlot(3, JSON.stringify({ v: 1, state: { ...a, placeId: 'atlantis' } }))).toMatchObject({ ok: false });
      expect([...store.entries()]).toEqual(before);
    });
  });

  it('the old single save is removed only after it is safely in a slot', () => {
    withStore((store, ctl) => {
      store.set('political-science.save.v2', JSON.stringify(mk('mayor', 4)));
      ctl.full = true;
      adoptOldSave();
      expect(store.has('political-science.save.v2')).toBe(true);
      ctl.full = false;
      adoptOldSave();
      expect(store.has('political-science.save.v2')).toBe(false);
      expect(loadSlot(1)!.seat).toBe('mayor');
    });
  });

  it('a damaged old save is left where it is', () => {
    withStore((store) => {
      store.set('political-science.save.v2', '{oops');
      adoptOldSave();
      expect(store.get('political-science.save.v2')).toBe('{oops');
      expect(slotSummary(1)).toBeUndefined();
    });
  });
});
