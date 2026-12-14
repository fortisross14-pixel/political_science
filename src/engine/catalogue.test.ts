import { describe, expect, it } from 'vitest';
import { PLACES } from '../world/places';
import { areasOf, measuresOf } from '../world/levers';
import { metricsOf } from '../world/areas';
import { EXTRA_TOPICS, subOf } from '../world/topics';

describe('every part of every area has room to act', () => {
  const towns = [PLACES.find((x) => x.pop >= 100000)!, PLACES.find((x) => x.pop < 10000 && !x.level)!, PLACES.find((x) => x.pop < 5000 && !x.level)!];
  for (const p of towns)
    it(`${p.name}: at least five measures in each part, and none left over`, () => {
      const ms = measuresOf(p);
      for (const a of areasOf(p)) {
        const metrics = metricsOf(a.id, 'local');
        const ids = [...metrics.map((m) => m.id), ...(EXTRA_TOPICS[a.id] ?? []).map((t) => t.id)];
        for (const t of ids) expect(ms.filter((l) => l.area === a.id && subOf(l, metrics) === t).length, `${a.id} ${t}`).toBeGreaterThanOrEqual(5);
        expect(ms.filter((l) => l.area === a.id && subOf(l, metrics) === 'general').map((l) => l.id), a.id).toEqual([]);
      }
    });
});
