import { it } from 'vitest';
import { writeFileSync } from 'fs';
import { PLACES } from '../world/places';
import { leverDef, measuresOf } from '../world/levers';
import { forecastChange } from './impact';
import { newGame } from './sim';
import { changeId, defaultDesign, designNow, encodeDesign } from '../world/designs';
it('probe', () => {
  const out: string[] = [];
  for (const pid of ['millhaven', 'maple-hollow']) {
    const p = PLACES.find((x) => x.id === pid)!;
    for (const seat of ['mayor', 'council'] as const) {
      const s = newGame({ name: 'T', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat, seed: 3 });
      const xs: number[] = [];
      for (const l of measuresOf(p)) {
        let id = l.id, to = 1;
        if (l.design) { const now = designNow(l, s.city.settings, s.city.designs); const t = encodeDesign(l, defaultDesign(l)); if (t === now) continue; id = changeId(l.id, p.id, now, t); }
        else { const from = s.city.settings[l.id] ?? l.def; to = from + 1 < l.options.length ? from + 1 : from - 1; if (to < 0) continue; }
        try { leverDef(id); } catch { continue; }
        const f = forecastChange(s, id, to, seat === 'mayor' ? 0.9 : 0.8);
        xs.push(Math.max(...Object.values(f.byDistrict).map(Math.abs)));
      }
      xs.sort((a, b) => a - b);
      const q = (k: number) => xs[Math.floor(k * (xs.length - 1))]!.toFixed(2);
      out.push(`${pid} ${seat}: n=${xs.length} p10 ${q(0.1)} p25 ${q(0.25)} p50 ${q(0.5)} p75 ${q(0.75)} p90 ${q(0.9)} max ${q(1)}  share<0.3: ${(xs.filter((x) => x < 0.3).length / xs.length).toFixed(2)}`);
    }
  }
  writeFileSync('/tmp/claude-0/s/845175694113/scratchpad/probe.txt', out.join('\n'));
});
