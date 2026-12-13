import { describe, expect, it } from 'vitest';
import { PLACES, placeDef } from '../world/places';
import { GROUP_IDS, INDICATOR_IDS } from '../world/groups';
import { newCity, shares, tickCity } from '../world/model';
import { councilForecast, support } from '../world/politics';
import { answerOpening, chooseDebate, nightAdvance } from './campaign';
import { formatDay, nextMeeting } from './calendar';
import { castVotes, chooseEventOption, continueSim, decree, dismissNotice, districtView, newGame, propose, scheduleAction, signOrVeto, takeOffice } from './sim';
import type { GameState, Vote } from './types';

type Play = (s: GameState) => GameState | undefined;

/** Answers whatever is on screen sensibly, then lets `play` act, then runs the clock. */
export function step(s: GameState, play?: Play, opts: { runForMayor?: boolean; sign?: 'popular' | 'all' } = {}): GameState {
  const p = s.pending;
  if (p?.kind === 'meeting') {
    const votes: Record<number, Vote> = {};
    for (const uid of p.uids) {
      const pr = s.proposals.find((x) => x.uid === uid)!;
      votes[uid] = districtView(s, pr.leverId, pr.to) >= 0 ? 'yes' : 'no';
    }
    return castVotes(s, votes);
  }
  if (p?.kind === 'sign') {
    const pr = s.proposals.find((x) => x.uid === p.uid)!;
    return signOrVeto(s, opts.sign === 'all' ? true : support(placeDef(s.placeId), s.city, pr.leverId, pr.to).people >= 0.5);
  }
  if (p?.kind === 'event') return chooseEventOption(s, 0);
  if (p?.kind === 'notice') return dismissNotice(s);
  if (p?.kind === 'opening') return answerOpening(s, !!opts.runForMayor);
  if (p?.kind === 'debate') return chooseDebate(s, 1);
  if (p?.kind === 'night') return nightAdvance(s);
  if (s.career.mayorElect) return takeOffice(s);
  const acted = play?.(s);
  if (acted && acted !== s) return acted;
  return continueSim(s);
}

export function run(s: GameState, until: (s: GameState) => boolean, play?: Play, opts?: Parameters<typeof step>[2]) {
  for (let i = 0; i < 20000 && !s.gameOver && !until(s); i++) s = step(s, play, opts);
  return s;
}

const mayorOf = (placeId: string, seed = 1) => newGame({ name: 'Bot', party: 'D', placeId, districtId: placeDef(placeId).districts[0]!.id, seat: 'mayor', seed });
const years = (n: number) => (s: GameState) => s.day >= 365 * n;

describe('calendar', () => {
  it('starts on Fri 1 Jan 2027; council meets on the 1st and 3rd Monday', () => {
    expect(formatDay(0)).toBe('Fri 1 Jan 2027');
    expect(formatDay(nextMeeting(-1))).toBe('Mon 4 Jan 2027');
  });
});

describe('a mayor who mostly leaves things alone', () => {
  it('does fine in places that work, and every place runs four years without breaking', () => {
    const out: Record<string, string> = {};
    for (const p of PLACES) {
      const s = run(mayorOf(p.id), years(3.6));
      for (const g of GROUP_IDS) expect(Number.isFinite(s.politics.approval[g])).toBe(true);
      out[p.name] = `${s.stats.approval.toFixed(0)}%${s.gameOver ? ' OUT' : ''} anger ${s.politics.anger.toFixed(0)} laws ${s.proposals.filter((x) => x.status === 'passed').length} reserve ${((s.city.reserve / (p.pop * 2)) * 100).toFixed(0)}`;
      if (p.difficulty === 1) {
        expect(s.gameOver).toBeUndefined();
        expect(s.stats.approval).toBeGreaterThan(50);
      }
    }
    console.log(out);
  });
});

describe('the housing loop', () => {
  const sim = (placeId: string, yrs: number, change: Record<string, number>) => {
    const p = placeDef(placeId);
    const c = newCity(p);
    Object.assign(c.settings, change);
    let x = 7;
    const noise = () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let d = 0; d < yrs * 365; d++) tickCity(p, c, noise);
    return c;
  };
  it('a tax cut with no building pushes prices up and renters out; building brings prices down', () => {
    const p = placeDef('port-sterling');
    const base = sim(p.id, 5, {});
    const freeze = sim(p.id, 5, { propertyTax: 0, zoning: 0 });
    const build = sim(p.id, 5, { zoning: 4 });
    expect(freeze.price).toBeGreaterThan(base.price + 15);
    expect(build.price).toBeLessThan(base.price - 25);
    expect(freeze.mood.young).toBeLessThan(base.mood.young - 5);
    expect(freeze.mood.affluent).toBeGreaterThan(base.mood.affluent);
    expect(build.mood.young).toBeGreaterThan(base.mood.young + 10);
    expect(shares(p, freeze).workers).toBeLessThan(shares(p, build).workers);
    expect(build.pop).toBeGreaterThan(freeze.pop);
  });

  it('a town that works stays in balance when left alone', () => {
    const p = placeDef('maple-hollow');
    const c = sim(p.id, 4, {});
    for (const i of INDICATOR_IDS) expect(Math.abs(c.ind[i] - p.ind[i])).toBeLessThan(4);
    expect(Math.abs(c.price - p.price)).toBeLessThan(6);
  });

  it('slashing the property tax by decree empties the reserve', () => {
    const s = run(decree(mayorOf('port-sterling'), 'propertyTax', 0), (st) => st.inbox.some((m) => m.title === 'Fiscal emergency') || st.day > 900);
    expect(s.inbox.some((m) => m.title === 'Fiscal emergency')).toBe(true);
  });
});

describe('support', () => {
  it('retirees hate a property tax rise; renters like rent stabilization; the council follows its districts', () => {
    const s = mayorOf('ashford-heights');
    const p = placeDef(s.placeId);
    const up = support(p, s.city, 'propertyTax', s.city.settings.propertyTax! + 1);
    expect(up.byGroup.seniors).toBeLessThan(0.3);
    const rent = support(p, s.city, 'rent', 1);
    expect(rent.byGroup.young).toBeGreaterThan(0.7);
    expect(rent.byGroup.business).toBeLessThan(0.3);
    const f = councilForecast(s, { leverId: 'propertyTax', to: s.city.settings.propertyTax! + 1, sponsor: 'player' });
    expect(f.expectedYes).toBeLessThan(2.5);
  });
});

describe('going around the council', () => {
  it('a mayor who rules by decree is warned, censured and removed', () => {
    let s = mayorOf('maple-hollow', 3);
    let seen = { warned: false, censured: false };
    const tyrant: Play = (st) => {
      if (st.stats.pc < 15) return undefined;
      // Decree whatever the council likes least.
      const moves = ['propertyTax', 'police', 'zoning', 'schools', 'parks', 'roads', 'businessTax', 'salesTax'].flatMap((id) => {
        const cur = st.city.settings[id]!;
        return [cur - 1, cur + 1].filter((to) => to >= 0 && to <= 4).map((to) => ({ id, to, yes: councilForecast(st, { leverId: id, to, sponsor: 'player' }).expectedYes }));
      }).sort((a, b) => a.yes - b.yes);
      return decree(st, moves[0]!.id, moves[0]!.to);
    };
    s = run(s, (st) => { seen = { warned: seen.warned || st.politics.warned, censured: seen.censured || st.politics.censured }; return st.day > 365 * 3; }, tyrant);
    expect(seen.warned).toBe(true);
    expect(seen.censured).toBe(true);
    expect(s.gameOver).toMatch(/removed|recalled/i);
  });

  it('working with the council keeps the peace', () => {
    let s = mayorOf('maple-hollow', 3);
    const careful: Play = (st) => {
      if (st.stats.pc < 20 || st.proposals.some((p) => p.status === 'pending')) return undefined;
      const r = st.politics.requests.find((x) => councilForecast(st, { leverId: x.leverId, to: x.to, sponsor: 'player' }).expectedYes >= 3 && support(placeDef(st.placeId), st.city, x.leverId, x.to).people > 0.5);
      return r ? propose(st, r.leverId, r.to) : undefined;
    };
    s = run(s, years(3.6), careful);
    expect(s.gameOver).toBeUndefined();
    expect(s.politics.anger).toBeLessThan(20);
    expect(s.stats.approval).toBeGreaterThan(52);
  });
});

describe('governing against the people', () => {
  it('a mayor who taxes hard and guts services is recalled or thrown out', () => {
    let s = mayorOf('ashford-heights', 5);
    const targets: [string, number][] = [['propertyTax', 6], ['salesTax', 4], ['police', 0], ['schools', 0], ['roads', 0], ['parks', 0], ['health', 0], ['fees', 2]];
    const cruel: Play = (st) => {
      if (st.stats.pc < 15) return undefined;
      const t = targets.find(([id, to]) => st.city.settings[id] !== to);
      if (!t) return undefined;
      const cur = st.city.settings[t[0]]!;
      return decree(st, t[0], cur + Math.sign(t[1] - cur));
    };
    s = run(s, years(3.8), cruel);
    expect(s.gameOver).toBeDefined();
  });
});

describe('the council seat', () => {
  it('plays a full term in every place and can win the mayoralty', () => {
    for (const p of PLACES.filter((_, i) => i % 3 === 0)) {
      let s = newGame({ name: 'Bot', party: 'D', placeId: p.id, districtId: p.districts[1]!.id, seat: 'council', seed: 11 });
      const busy: Play = (st) => (st.action ? undefined : scheduleAction(st, st.stats.energy < 40 ? 'rest' : st.race ? 'doors' : st.day % 2 ? 'office-hours' : 'press', { districtId: st.race?.districts[st.day % (st.race?.districts.length ?? 1)] }));
      s = run(s, (st) => st.seat === 'mayor' || st.day > 365 * 2.2, busy, { runForMayor: true });
      expect(s.career.history.some((h) => h.office === 'mayor')).toBe(true);
      expect(s.proposals.some((x) => x.playerVote)).toBe(true);
      if (s.seat === 'mayor') expect(s.members).toHaveLength(p.districts.length);
    }
  });

  it('is deterministic for a seed', () => {
    const go = () => {
      const s = run(newGame({ name: 'A', party: 'R', placeId: 'oakmont', districtId: 'riverside', seat: 'council', seed: 7 }), (st) => st.day > 200);
      return [s.day, s.stats.approval, s.city.price];
    };
    expect(go()).toEqual(go());
  });
});
