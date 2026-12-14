// Coarse balance guards. The bands are wide on purpose: they catch a broken economy of
// choices (free lunches, landslides, strategies that always or never work), not small drift.
import { describe, expect, it } from 'vitest';
import { EVENTS } from '../data/events';
import { GROUP_IDS } from '../world/groups';
import { leversOf } from '../world/levers';
import { drivers, finances, outlook } from '../world/model';
import { nationPlace, PLACES, placeDef, statePlace, STATES } from '../world/places';
import { chamber, councilForecast, fiscalStress, support } from '../world/politics';
import type { PlaceDef } from '../world/types';
import { adoptOldSave, loadSlot } from '../storage/save';
import { BOTS, botRun, botStep, type Bot } from './bots';
import { decided, raceIntention } from './campaign';
import { dollars, fundsLabel, moneyScale } from './core';
import { officeScore } from './legacy';
import { changeError, chooseEventOption, continueSim, decree, decreePreview, newGame, TUNING } from './sim';
import type { GameState, Seat } from './types';

const ALL: PlaceDef[] = [...PLACES, ...STATES.map((s) => statePlace(s.id)), nationPlace()];
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const mk = (placeId: string, seat: Seat, seed: number, di = 0) => {
  const p = placeDef(placeId);
  return newGame({ name: 'Bot', party: seed % 2 ? 'D' : 'R', placeId, districtId: p.districts[(di + seed) % p.districts.length]!.id, seat, seed });
};

/** One executive term, to the end of the first own election. */
function term(placeId: string, bot: Bot, seed: number) {
  const { s, t } = botRun(mk(placeId, 'mayor', seed), bot, (st) => st.term.number >= 2);
  const sc = t.atElection ?? { approval: s.stats.approval, ...officeScore(s) };
  return {
    won: !s.gameOver,
    removed: /removed/i.test(s.gameOver ?? ''),
    approval: sc.approval,
    score: sc.score,
    censured: t.censured,
    fiscal: t.events['fiscal']?.length ?? 0,
    share: s.career.history[0]?.share ?? 0,
  };
}
const terms = (ids: string[], bot: Bot, seeds: number[]) => ids.flatMap((id) => seeds.map((seed) => term(id, bot, seed)));
const rate = (rs: { won: boolean }[]) => rs.filter((r) => r.won).length / rs.length;

describe('what people think of a change includes what it costs', () => {
  const moves = (p: PlaceDef) => {
    const s = mk(p.id, 'mayor', 1);
    const f0 = finances(p, s.city, drivers(s.city.settings));
    const rows: { label: string; people: number; yes: number; dB: number; gain: number }[] = [];
    for (const l of leversOf(p)) {
      const cur = s.city.settings[l.id]!;
      for (const to of new Set([cur - 1, cur + 1, 0, l.options.length - 1])) {
        if (to === cur || changeError(s, l.id, to)) continue;
        const sup = support(p, s.city, l.id, to);
        const out = outlook(p, s.city, l.id, to);
        const fc = councilForecast(s, { leverId: l.id, to, sponsor: 'player' }, sup);
        const gain = Object.entries(out.dT).reduce((a, [k, v]) => a + (k === 'trust' ? 0 : v), 0);
        rows.push({ label: `${p.id} ${l.id} ${cur}>${to}`, people: sup.people, yes: fc.expectedYes / chamber(s).total, dB: out.dBalance / f0.revenue, gain });
      }
    }
    return rows;
  };

  it('no opening move is loved or hated by nearly everyone, and nothing is popular, good and a saving at once', () => {
    for (const p of ALL) {
      const rows = moves(p);
      expect(rows.length).toBeGreaterThan(20);
      const top = rows.reduce((a, b) => (b.people > a.people ? b : a));
      const bottom = rows.reduce((a, b) => (b.people < a.people ? b : a));
      expect(top.people, top.label).toBeLessThan(0.8);
      expect(bottom.people, bottom.label).toBeGreaterThan(0.1);
      const free = rows.filter((r) => r.people > 0.6 && r.dB > 0.01 && r.gain > 0.3);
      expect(free.map((r) => r.label)).toEqual([]);
    }
  });

  it('a tax cut that opens a big hole is a hard sell, hardest with the lawmakers', () => {
    for (const p of ALL) {
      const holes = moves(p).filter((r) => r.dB < -0.15);
      for (const r of holes) expect(r.people, r.label).toBeLessThan(0.75);
    }
    const usa = moves(nationPlace()).find((r) => r.label.includes(' n-income ') && r.label.endsWith('>0'))!;
    expect(usa.dB).toBeLessThan(-0.1);
    expect(usa.people).toBeLessThan(0.62);
    expect(usa.yes).toBeLessThan(0.5);
  });

  it('a tax rise polls better in a place that is broke', () => {
    const p = placeDef('millhaven');
    const s = mk(p.id, 'mayor', 1);
    const to = s.city.settings.propertyTax! + 1;
    const flush = structuredClone(s.city);
    flush.reserve = 0.3 * finances(p, flush, drivers(flush.settings)).revenue;
    const broke = structuredClone(s.city);
    broke.reserve = 0;
    expect(fiscalStress(p, broke)).toBeGreaterThan(fiscalStress(p, flush));
    expect(support(p, broke, 'propertyTax', to).people).toBeGreaterThanOrEqual(support(p, flush, 'propertyTax', to).people);
    // And a cut polls worse there.
    expect(support(p, broke, 'propertyTax', to - 2).people).toBeLessThan(support(p, flush, 'propertyTax', to - 2).people);
  });
});

describe('approval and the vote', () => {
  it('an incumbent at 40% loses, at 60% wins without a landslide', () => {
    for (const id of ['maple-hollow', 'port-sterling', 'state-NY']) {
      // Averaged over 32 careers: who the challenger is, and where they are from, moves a single race by several points.
      // With 16, the hard city sat one standard error either side of 50% depending on the draw.
      const races = Array.from({ length: 32 }, (_, i) => i + 3).map((seed) => {
        let g = mk(id, 'mayor', seed);
        for (let i = 0; i < 30000 && !g.race && !g.gameOver; i++) g = botStep(g, BOTS.idle);
        expect(g.race, id).toBeDefined();
        return g;
      });
      const at = (approval: number) =>
        races.reduce((a, g) => {
          const t = structuredClone(g);
          for (const k of GROUP_IDS) t.politics.approval[k] = approval;
          return a + decided(raceIntention(t, t.race!))[0]!;
        }, 0) / races.length;
      // Loses, even where the state leans the incumbent's way.
      expect(at(40), id).toBeLessThan(0.5);
      // Ahead at 60%, though across a whole state not by much before the campaign: a serious opponent is in the race.
      // A hard city (Port Sterling) is as close as a whole state: ahead, narrowly.
      expect(at(60), id).toBeGreaterThan(id === 'maple-hollow' ? 0.52 : 0.5);
      expect(at(60), id).toBeLessThan(0.76);
      expect(at(60) - at(40), id).toBeGreaterThan(0.1);
      expect(at(60) - at(40), id).toBeLessThan(0.42);
    }
  }, 240_000);
});

describe('ways to govern', () => {
  const towns = PLACES.map((p) => p.id);
  const idle = terms(towns, BOTS.idle, [11, 18]);
  const sensible = terms(towns, BOTS.sensible, [11, 18]);

  it('doing nothing is a coin toss overall; steady, careful government is usually re-elected', () => {
    expect(rate(idle)).toBeGreaterThan(0.25);
    expect(rate(idle)).toBeLessThan(0.75);
    // Winnable, and never a sure thing.
    expect(rate(sensible)).toBeLessThan(0.97);
    expect(avg(idle.map((r) => r.approval))).toBeGreaterThan(44);
    expect(avg(idle.map((r) => r.approval))).toBeLessThan(64);
    expect(rate(sensible)).toBeGreaterThan(0.65);
    expect(rate(sensible)).toBeGreaterThanOrEqual(rate(idle));
    expect(avg(sensible.map((r) => r.approval))).toBeGreaterThan(avg(idle.map((r) => r.approval)) + 2);
  });

  it('ruling by decree ends in censure and usually removal; governing against the people ends early', () => {
    const where = ['maple-hollow', 'port-sterling', 'oberfield', 'state-OH'];
    const dec = terms(where, BOTS.decree, [11, 18]);
    expect(dec.filter((r) => r.censured).length).toBe(dec.length);
    expect(dec.filter((r) => r.removed).length).toBeGreaterThanOrEqual(dec.length - 2);
    const cruel = terms(where, BOTS.cruel, [11, 18]);
    expect(rate(cruel)).toBeLessThan(0.15);
    // History is not kind to either.
    expect(avg(dec.map((r) => r.score))).toBeLessThan(54);
    expect(avg(cruel.map((r) => r.score))).toBeLessThan(50);
  });

  it('giveaways at state scale end in fiscal emergencies, not re-election', () => {
    const pop = terms(['state-NY', 'state-GA'], BOTS.populist, [11, 18, 25]);
    expect(avg(pop.map((r) => r.fiscal))).toBeGreaterThanOrEqual(1);
    expect(rate(pop)).toBeLessThanOrEqual(0.5);
    expect(avg(pop.map((r) => r.score))).toBeLessThan(50);
  });

  it('higher office is harder: careful work usually wins it, doing nothing rarely does', () => {
    const states = ['state-NY', 'state-OH', 'state-GA'];
    const govIdle = terms(states, BOTS.idle, [3, 8]);
    const govCareful = terms(states, BOTS.sensible, [3, 8]);
    expect(rate(govCareful)).toBeGreaterThanOrEqual(0.5);
    expect(rate(govIdle)).toBeLessThanOrEqual(0.5);
    expect(rate(govCareful)).toBeGreaterThan(rate(govIdle));
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const presIdle = terms(['usa'], BOTS.idle, seeds);
    const presCareful = terms(['usa'], BOTS.sensible, seeds);
    expect(rate(presIdle)).toBeLessThanOrEqual(0.2);
    expect(rate(presCareful)).toBeGreaterThanOrEqual(0.4);
    // A careful president is favored, not safe: the country can swing on the night.
    expect(avg(presCareful.map((r) => r.share))).toBeLessThan(0.56);
    expect(avg(presCareful.map((r) => r.share))).toBeGreaterThan(0.49);
  });

  it('history grades an idle term about C and a careful one higher', () => {
    const i = avg(idle.map((r) => r.score));
    expect(i).toBeGreaterThan(46);
    expect(i).toBeLessThan(62);
    expect(avg(sensible.map((r) => r.score))).toBeGreaterThan(i + 2);
  });
});

describe('legislators', () => {
  it('voting with the district beats voting at random, which beats not showing up', () => {
    const run = (bot: Bot) => ['maple-hollow', 'millhaven', 'port-sterling', 'state-OH'].flatMap((id) => [5, 8, 11].map((seed, i) => {
      const { s } = botRun(mk(id, 'council', seed, i), bot, (st) => st.term.number >= 2);
      return { won: !s.gameOver, share: s.career.history.find((x) => x.office === 'council')?.share ?? 0 };
    }));
    const home = run(BOTS.legHome);
    const random = run(BOTS.legRandom);
    const idle = run(BOTS.legIdle);
    expect(rate(home)).toBeGreaterThan(0.7);
    expect(rate(idle)).toBeLessThan(0.7);
    expect(rate(home)).toBeGreaterThan(rate(idle));
    expect(avg(home.map((r) => r.share))).toBeGreaterThan(avg(random.map((r) => r.share)) + 0.04);
    expect(avg(random.map((r) => r.share))).toBeGreaterThan(avg(idle.map((r) => r.share)));
    // 36 careers of two terms each, and the council now weighs designed measures too: about a minute.
  }, 180_000);
});

describe('events', () => {
  it('do not repeat within the cooldown, and decisions come a few times a month', () => {
    const chain = new Set(EVENTS.filter((e) => e.chainOnly).map((e) => e.id));
    for (const [id, seat] of [['port-sterling', 'mayor'], ['maple-hollow', 'council'], ['state-GA', 'mayor'], ['usa', 'mayor']] as [string, Seat][]) {
      const { s, t } = botRun(mk(id, seat, 31), BOTS.idle, (st) => st.day >= 660);
      for (const [ev, days] of Object.entries(t.events)) {
        if (chain.has(ev)) continue;
        for (let i = 1; i < days.length; i++) expect(days[i]! - days[i - 1]!, `${id} ${ev}`).toBeGreaterThanOrEqual(TUNING.eventCooldown);
      }
      const perMonth = t.decisions / (Math.max(1, s.day) / 30);
      expect(perMonth, id).toBeGreaterThan(1);
      expect(perMonth, id).toBeLessThan(5);
    }
  });

  it('no event option is a free win: picking always the first, middle or last ends within a few points', () => {
    const at = (bot: Bot) => avg(['maple-hollow', 'port-sterling'].flatMap((id) => [31, 34, 37].map((seed) => botRun(mk(id, 'mayor', seed), bot, (st) => st.day >= 660).s.stats.approval)));
    const first = at({ ...BOTS.idle, ev: () => 0 });
    const mid = at(BOTS.idle);
    const last = at({ ...BOTS.idle, ev: (n) => n - 1 });
    expect(Math.abs(first - mid)).toBeLessThan(9);
    expect(Math.abs(last - mid)).toBeLessThan(9);
  });
});

describe('going around the council', () => {
  const pick = (s: GameState, n: number) => {
    const p = placeDef(s.placeId);
    const out: [string, number][] = [];
    for (const l of leversOf(p)) {
      if (l.purse || out.length >= n) continue;
      const cur = s.city.settings[l.id]!;
      const to = [cur + 1, cur - 1].filter((x) => !changeError(s, l.id, x)).sort((a, b) => support(p, s.city, l.id, b).people - support(p, s.city, l.id, a).people)[0];
      if (to !== undefined) out.push([l.id, to]);
    }
    return out;
  };

  it('a decree a year never draws a warning; four in a year draw a censure', () => {
    let s = mk('ashford-heights', 'mayor', 4);
    for (let y = 0; y < 3; y++) {
      while (s.pending && !s.gameOver) s = botStep(s, BOTS.idle);
      if (s.gameOver) break;
      s.stats.pc = 100;
      const [id, to] = pick(s, 1)[0]!;
      s = decree(s, id, to);
      const until = s.day + 365;
      s = botRun(s, BOTS.idle, (st) => st.day >= until || st.term.number >= 2).s;
      if (s.term.number >= 2) break;
    }
    expect(s.politics.decrees).toBeGreaterThanOrEqual(2);
    expect(s.politics.warned).toBe(false);

    let t = mk('ashford-heights', 'mayor', 4);
    for (const [id, to] of pick(t, 4)) {
      t.stats.pc = 100;
      t = decree(t, id, to);
    }
    expect(t.politics.decrees).toBe(4);
    expect(t.politics.anger).toBeGreaterThanOrEqual(TUNING.angerCensure);
  });

  it('a veto costs less with the council than any decree', () => {
    const s = mk('port-sterling', 'mayor', 4);
    const cheapest = Math.min(...pick(s, 6).map(([id, to]) => decreePreview(s, id, to).anger));
    expect(TUNING.vetoAnger).toBeLessThan(cheapest);
  });
});

describe('money', () => {
  it('campaign money is counted at the scale of the office', () => {
    expect(moneyScale(placeDef('maple-hollow'))).toBe(1);
    expect(moneyScale(statePlace('NY'))).toBe(200);
    expect(moneyScale(nationPlace())).toBe(20000);
    expect(dollars(2000)).toBe('$2,000');
    expect(fundsLabel(mk('maple-hollow', 'mayor', 1), 2000)).toBe('$2,000');
    expect(fundsLabel(mk('state-NY', 'mayor', 1), 2000)).toBe('$400K');
    expect(fundsLabel(mk('usa', 'mayor', 1), 2000)).toBe('$40M');
  });

  it('a fiscal emergency can be escaped, at a price', () => {
    for (const option of [0, 1]) {
      let s = mk('millhaven', 'mayor', 2);
      const p = placeDef(s.placeId);
      s.city.reserve = -0.02 * finances(p, s.city, drivers(s.city.settings)).revenue;
      for (let i = 0; i < 400 && !(s.pending?.kind === 'event' && s.pending.eventId === 'fiscal') && !s.gameOver; i++) s = botStep(s, BOTS.idle);
      expect(s.pending?.kind === 'event' && s.pending.eventId, `option ${option}`).toBe('fiscal');
      const debt = s.city.debt;
      s = chooseEventOption(s, option);
      expect(s.city.reserve).toBeGreaterThan(0);
      expect(s.city.debt).toBeGreaterThan(debt);
      expect(s.politics.emergencies).toBeGreaterThanOrEqual(1);
      const until = s.day + 200;
      s = botRun(s, BOTS.idle, (st) => st.day >= until).s;
      expect(s.gameOver ?? '').not.toMatch(/control board|bankrupt/i);
    }
  });

  it('left alone, a budget does not run away in either direction', () => {
    for (const id of ['maple-hollow', 'port-sterling', 'sugar-gap', 'state-OH']) {
      const s0 = mk(id, 'mayor', 11);
      const p = placeDef(id);
      const rev = finances(p, s0.city, drivers(s0.city.settings)).revenue;
      const s = botRun(s0, BOTS.idle, (st) => st.day >= 600).s;
      const perYear = (s.city.reserve - s0.city.reserve) / rev / (s.day / 365);
      expect(perYear, id).toBeGreaterThan(-0.09);
      expect(perYear, id).toBeLessThan(0.09);
    }
  });
});

describe('saves', () => {
  it('a save from before the balance pass still loads and plays', () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    const old = mk('port-sterling', 'mayor', 6) as unknown as { eventLast?: unknown; politics: Record<string, unknown> };
    delete old.eventLast;
    delete old.politics.decreeDays;
    delete old.politics.loans;
    delete old.politics.emergencies;
    // It was saved under the single key older versions used; opening the game moves it into the first slot.
    store.set('political-science.save.v2', JSON.stringify(old));
    adoptOldSave();
    expect([...store.keys()]).toEqual(['political-science.slot.1']);
    let s = loadSlot(1)!;
    expect(s.eventLast).toEqual({});
    expect(s.politics.decreeDays).toEqual([]);
    expect(s.politics.loans).toBe(0);
    expect(s.politics.emergencies).toBe(0);
    for (let i = 0; i < 40 && !s.gameOver; i++) s = s.pending ? botStep(s, BOTS.idle) : continueSim(s);
    expect(s.day).toBeGreaterThan(20);
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});
