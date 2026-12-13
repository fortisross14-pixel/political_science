// Q06: measure, don't guess. Run with `npm run measure`. Prints the engine's day tick time,
// a full Continue, and the size and speed of saving a long career. Not part of `npm test`.
import { it } from 'vitest';
import { BOTS, botRun } from '../src/engine/bots';
import { continueSim, newGame, stepDay } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';
import { migrate } from '../src/storage/save';
import { NATION } from '../src/world/nation';
import { placeDef } from '../src/world/places';

const mk = (id: string, seed = 7): GameState => {
  const p = placeDef(id);
  return newGame({ name: 'Bench', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'mayor', seed });
};
const pct = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))]!;

it('measures', () => {
  const rows: string[] = [];
  for (const id of ['maple-hollow', 'port-sterling', 'state-NY', NATION.id]) {
    let s = botRun(mk(id), BOTS.sensible, (x) => x.day >= 30).s;
    const times: number[] = [];
    for (let i = 0; i < 300; i++) {
      if (s.pending || s.gameOver || s.career.elect) s = botRun(s, BOTS.sensible, (x) => !x.pending).s;
      const t = performance.now();
      s = stepDay(s);
      times.push(performance.now() - t);
    }
    const c0 = performance.now();
    continueSim({ ...mk(id), pending: undefined });
    const cont = performance.now() - c0;
    rows.push(`${id.padEnd(14)} day tick p50 ${pct(times, 0.5).toFixed(1)} ms · p95 ${pct(times, 0.95).toFixed(1)} ms · first Continue ${cont.toFixed(0)} ms`);
  }
  // A long career: eight years of a careful governor.
  const t0 = performance.now();
  const long = botRun(mk('state-OH', 3), BOTS.sensible, (x) => x.day >= 365 * 8 || !!x.gameOver).s;
  const ran = performance.now() - t0;
  const w0 = performance.now();
  const json = JSON.stringify({ v: 1, savedAt: 0, state: long });
  const w = performance.now() - w0;
  const r0 = performance.now();
  migrate((JSON.parse(json) as { state: GameState }).state);
  const r = performance.now() - r0;
  rows.push(`8-year governor (${long.day} days): simulated in ${(ran / 1000).toFixed(1)} s · save ${(json.length / 1024).toFixed(0)} KB · write ${w.toFixed(0)} ms · read+migrate ${r.toFixed(0)} ms · inbox ${long.inbox.length}`);
  process.stdout.write('\nMEASURE\n' + rows.join('\n') + '\n');
}, 600_000);
