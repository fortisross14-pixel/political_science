// State and federal catalogues: every part of every area has room to act, nothing is left over,
// every key a measure uses is one the model knows, and every design compiles at its level.
import { describe, expect, it } from 'vitest';
import { nationPlace, statePlace, STATES } from '../world/places';
import { areasOf, measuresOf } from '../world/levers';
import { metricsOf } from '../world/areas';
import { subOf } from '../world/topics';
import { compileDesign, defaultDesign } from '../world/designs';
import { GROUP_IDS, INDICATOR_IDS } from '../world/groups';
import { LOBBIES } from './lobby';
import { macrosFor } from '../world/macro';
import type { Option, PlaceDef } from '../world/types';

const places: PlaceDef[] = [statePlace(STATES[0]!.id), statePlace(STATES[STATES.length - 1]!.id), nationPlace()];

function keysOk(p: PlaceDef, o: Option, where: string) {
  const lvl = p.level as 'state' | 'nation';
  const metricIds = new Set(areasOf(p).flatMap((a) => metricsOf(a.id, lvl).map((m) => m.id)));
  const macroIds = new Set(macrosFor(lvl).map((m) => `x.${m.id}`));
  for (const k of Object.keys(o.m ?? {})) expect(metricIds.has(k) || macroIds.has(k), `${where}: m key ${k}`).toBe(true);
  for (const k of Object.keys(o.ind ?? {})) expect(INDICATOR_IDS as string[], `${where}: ind ${k}`).toContain(k);
  for (const k of Object.keys(o.appeal ?? {})) expect([...GROUP_IDS, 'owners', 'renters'], `${where}: appeal ${k}`).toContain(k);
  for (const k of Object.keys(o.stake ?? {})) expect(LOBBIES.map((x) => x.id), `${where}: stake ${k}`).toContain(k);
}

describe('state and federal catalogues', () => {
  for (const p of places)
    it(`${p.name}: at least five measures in each part, none left over, keys valid, designs compile`, () => {
      const lvl = p.level as 'state' | 'nation';
      const ms = measuresOf(p);
      const ids = new Set<string>();
      for (const l of ms) {
        expect(ids.has(l.id), `duplicate id ${l.id}`).toBe(false);
        ids.add(l.id);
        l.options.forEach((o, i) => keysOk(p, o, `${l.id}[${i}]`));
        if (l.design) {
          const c = compileDesign(l, defaultDesign(l), p).o;
          keysOk(p, c, `${l.id} design`);
          expect(Number.isFinite(c.cost ?? 0) && Number.isFinite(c.rev ?? 0), l.id).toBe(true);
        }
      }
      for (const a of areasOf(p)) {
        const metrics = metricsOf(a.id, lvl);
        for (const m of metrics) expect(ms.filter((l) => l.area === a.id && subOf(l, metrics) === m.id).length, `${a.id} ${m.id}`).toBeGreaterThanOrEqual(5);
        expect(ms.filter((l) => l.area === a.id && subOf(l, metrics) === 'general').map((l) => l.id), a.id).toEqual([]);
      }
    });
});
