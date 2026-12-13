// Balance guard: careful play must beat careless play, which must beat doing nothing.
import { expect, it } from 'vitest';
import { answerOpening, chooseDebate } from './engine/campaign';
import { castVotes, chooseEventOption, continueSim, newGame, reelectionChance, scheduleAction, wardView } from './engine/sim';
import type { GameState, Vote } from './engine/types';

type Mode = 'ward' | 'random' | 'idle';
const WARDS = ['mill', 'downtown', 'drum', 'ives', 'northside', 'thompson'];

function playTerm(mode: Mode, seed: number): GameState {
  let s = newGame('Bot', 'D', WARDS[seed % WARDS.length]!, seed);
  for (let stops = 0; s.day < s.term.electionDay - 1 && stops < 5000; stops++) {
    if (s.pending?.kind === 'meeting') {
      const v: Record<number, Vote> = {};
      for (const u of s.pending.billUids) {
        const b = s.bills.find((x) => x.uid === u)!;
        v[u] = mode === 'ward' ? (wardView(s, b.defId) >= 0 ? 'yes' : 'no') : u % 2 ? 'yes' : 'no';
      }
      s = castVotes(s, v);
    } else if (s.pending?.kind === 'event') s = chooseEventOption(s, mode === 'idle' ? 1 : 0);
    else if (s.pending?.kind === 'opening') s = answerOpening(s, false);
    else if (s.pending?.kind === 'debate') s = chooseDebate(s, 1);
    else if (s.pending) break;
    else {
      if (mode !== 'idle' && !s.action) s = scheduleAction(s, s.stats.energy < 40 ? 'rest' : s.day % 2 ? 'canvass' : 'office-hours');
      s = continueSim(s);
    }
  }
  return s;
}

it('rewards good play', () => {
  const avg = (mode: Mode) => {
    const runs = [1, 2, 3, 4, 5, 6].map((seed) => reelectionChance(playTerm(mode, seed)));
    return runs.reduce((a, b) => a + b, 0) / runs.length;
  };
  const [ward, random, idle] = [avg('ward'), avg('random'), avg('idle')];
  console.log({ ward, random, idle });
  expect(ward).toBeGreaterThan(random + 0.05);
  expect(random).toBeGreaterThan(idle + 0.1);
  expect(ward).toBeLessThan(0.99);
  expect(idle).toBeLessThan(0.65);
});
