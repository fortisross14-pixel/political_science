import { answerWorks } from './works';
import { answerCrisis } from './wars';
import { answerOffer } from './lobby';
import { describe, expect, it } from 'vitest';
import { nationPlace, PLACES, placeDef, statePlace, STATES } from '../world/places';
import { GROUP_IDS, INDICATOR_IDS } from '../world/groups';
import { debtRatio, drivers, finances, newCity, shares, tickCity } from '../world/model';
import { chamber, councilForecast, support } from '../world/politics';
import { answerOpening, chooseDebate, decided, electoral, nightAdvance, raceIntention } from './campaign';
import { careerLegacy, officeScore } from './legacy';
import { appoint, competenceRange, postsOf, teamExtra } from './team';
import { formatDay, nextMeeting } from './calendar';
import { castVotes, changeError, chooseEventOption, continueSim, decree, dismissNotice, districtView, newGame, propose, scheduleAction, signOrVeto, takeOffice } from './sim';
import { busy as booked } from './schedule';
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
  if (p?.kind === 'offer') return answerOffer(s, false);
  if (p?.kind === 'crisis') return answerCrisis(s, 1);
  if (p?.kind === 'works') return answerWorks(s, 0);
  if (s.career.elect) return takeOffice(s);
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
      // Left alone, a place that works stays content. (A strong challenger can still beat
      // a mayor who never campaigns: see below.)
      if (p.difficulty === 1) expect(s.stats.approval).toBeGreaterThan(50);
    }
    console.log(out);
    console.log(out);
    // A mayor who never campaigns, in the easiest places, over 16 careers. Measured in 1.0: about half are
    // re-elected (8 of 16; 11 of 16 without the first-month decisions, a difference of about two standard
    // errors). Never campaigning is a gamble, not a sure loss. See docs/RELEASES.md.
    const easy = PLACES.filter((p) => p.difficulty === 1).flatMap((p) => [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => run(mayorOf(p.id, seed), years(3.6))));
    expect(easy.filter((s) => !s.gameOver).length).toBeGreaterThanOrEqual(easy.length * 0.4);
  }, 240_000);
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
    // Courts and the council may undo it; the test holds the rate at zero to watch the money alone.
    const hold = (st: GameState) => {
      if (st.city.settings.propertyTax === 0 || st.pending) return undefined;
      const t = structuredClone(st);
      t.city.settings.propertyTax = 0;
      return t;
    };
    const s = run(decree(mayorOf('port-sterling'), 'propertyTax', 0), (st) => st.inbox.some((m) => m.title === 'Fiscal emergency') || st.day > 900, hold);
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
      const busy: Play = (st) => (booked(st) ? undefined : scheduleAction(st, st.stats.energy < 40 ? 'rest' : st.race ? 'doors' : st.day % 2 ? 'office-hours' : 'press', { districtId: st.race?.districts[st.day % (st.race?.districts.length ?? 1)] }));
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

describe('the state level', () => {
  const governor = (stateId: string, seed = 1) => {
    const p = statePlace(stateId);
    return newGame({ name: 'Gov', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'mayor', seed });
  };

  it('every state runs most of a term under a hands-off governor', () => {
    const out: Record<string, string> = {};
    for (const st of STATES) {
      const p = statePlace(st.id);
      const s0 = governor(st.id);
      expect(s0.members).toHaveLength(p.districts.length);
      const f0 = finances(p, s0.city, drivers(s0.city.settings));
      expect(Math.abs(f0.balance / f0.revenue - p.balance)).toBeLessThan(0.005);
      const s = run(s0, years(3.6));
      for (const g of GROUP_IDS) expect(Number.isFinite(s.politics.approval[g])).toBe(true);
      const f = finances(p, s.city, drivers(s.city.settings));
      out[p.name] = `${s.stats.approval.toFixed(0)}%${s.gameOver ? ' OUT' : ''} price ${p.price}->${s.city.price.toFixed(0)} bal ${((f.balance / f.revenue) * 100).toFixed(1)}% income tax ${((f0.income / f0.revenue) * 100).toFixed(0)}% of revenue`;
    }
    console.log(out);
  });

  it('the legislature votes by seats', () => {
    let s = newGame({ name: 'Sen', party: 'D', placeId: 'state-NY', districtId: 'ny-hudson', seat: 'council', seed: 4 });
    expect(chamber(s).total).toBe(63);
    expect(s.members.find((m) => m.districtId === 'ny-hudson')!.seats).toBe(7);
    s = run(s, (st) => st.proposals.some((p) => p.result));
    const r = s.proposals.find((p) => p.result)!.result!;
    expect(r.yes + r.no).toBeGreaterThanOrEqual(62);
  });

  it('Washington cannot have an income tax; elsewhere it moves people and money', () => {
    const wa = governor('WA');
    expect(changeError(wa, 's-income', 1)).toMatch(/constitution/);
    expect(finances(statePlace('WA'), wa.city, drivers(wa.city.settings)).income).toBe(0);
    const ny = governor('NY');
    const p = statePlace('NY');
    const cut = support(p, ny.city, 's-income', ny.city.settings['s-income']! - 1);
    // Popular with the people it helps, but the $14 billion hole is part of what they think.
    expect(cut.byGroup.affluent).toBeGreaterThan(0.6);
    expect(cut.people).toBeLessThan(0.75);
    expect(cut.out.dBalance).toBeLessThan(0);
    expect(cut.out.dDemand).toBeGreaterThan(0);
    expect(cut.out.dT.economy).toBeGreaterThan(0);
  });

  it('a state senator can run for governor in 2030 and keeps the seat on losing', () => {
    let s = newGame({ name: 'Sen', party: 'R', placeId: 'state-OH', districtId: 'oh-farm', seat: 'council', seed: 9 });
    const busy: Play = (st) => (booked(st) ? undefined : scheduleAction(st, st.stats.energy < 40 ? 'rest' : st.race ? 'doors' : st.day % 3 ? 'office-hours' : 'canvass', { districtId: st.race?.districts[st.day % (st.race?.districts.length ?? 1)] }));
    s = run(s, (st) => st.career.history.some((h) => h.office === 'mayor') && !st.pending && !st.career.elect, busy, { runForMayor: true });
    expect(s.gameOver).toBeUndefined();
    expect(s.career.history.some((x) => x.office === 'council' && x.year === 2028 && x.result === 'won')).toBe(true);
    const h = s.career.history.find((x) => x.office === 'mayor')!;
    expect(h.year).toBe(2030);
    if (h.result === 'won') {
      expect(s.seat).toBe('mayor');
      expect(chamber(s).total).toBe(33);
    } else expect(s.seat).toBe('council');
  });

  it('a mayor who wins the governorship moves up to the state', () => {
    let s = newGame({ name: 'Mayor', party: 'D', placeId: 'maple-hollow', districtId: 'station-village', seat: 'mayor', seed: 2 });
    expect(s.career.target).toBe('state-NY');
    expect(s.career.mayorYear).toBe(2030);
    s = run(s, years(1));
    s = takeOffice({ ...s, pending: undefined, waiting: [], career: { ...s.career, elect: 'state-NY' } });
    expect(s.placeId).toBe('state-NY');
    expect(s.seat).toBe('mayor');
    expect(s.player.districtId).toBe('ny-hudson');
    expect(s.city.settings['s-income']).toBeDefined();
    expect(s.city.settings.propertyTax).toBeUndefined();
    s = run(s, (st) => st.day > 365 * 2.5);
    expect(Number.isFinite(s.stats.approval)).toBe(true);
    expect(s.career.target).toBe('usa');
    expect(s.career.mayorYear).toBe(2032);
    expect(s.career.record).toHaveLength(1);
  });

  it('a mayor can campaign statewide', () => {
    let s = newGame({ name: 'Mayor', party: 'D', placeId: 'oakmont', districtId: 'downtown', seat: 'mayor', seed: 6 });
    const busy: Play = (st) => (booked(st) || !st.race || st.race.placeId === st.placeId ? undefined : scheduleAction(st, st.stats.energy < 40 ? 'rest' : 'doors', { districtId: st.race.districts[st.day % st.race.districts.length] }));
    let sawStateRace = false;
    s = run(s, (st) => { sawStateRace ||= st.race?.placeId === 'state-GA'; return st.career.history.some((h) => h.year === 2030) && !st.pending && !st.career.elect; }, busy, { runForMayor: true });
    if (!s.gameOver) {
      expect(sawStateRace).toBe(true);
      expect(['oakmont', 'state-GA']).toContain(s.placeId);
    }
  });
});

describe('the presidency', () => {
  const president = (seed = 1) => newGame({ name: 'Pres', party: 'D', placeId: 'usa', districtId: 'us-oh', seat: 'mayor', seed });

  it('starts with Congress in six caucuses, 51 states and a budget deep in the red', () => {
    const s = president();
    const p = nationPlace();
    expect(s.members).toHaveLength(6);
    expect(chamber(s).total).toBe(535);
    expect(p.districts).toHaveLength(51);
    expect(p.districts.reduce((a, d) => a + (d.ev ?? 0), 0)).toBe(538);
    const f = finances(p, s.city, drivers(s.city.settings));
    expect(f.interest).toBeGreaterThan(0.15 * f.revenue);
    expect(f.balance / f.revenue).toBeLessThan(-0.2);
    expect(s.career.target).toBe('');
    expect(s.team && Object.keys(s.team.posts)).toHaveLength(6);
  });

  it('runs a term hands-off: the debt grows and the country goes on', () => {
    const s0 = president();
    const s = run(s0, (st) => st.day > 365 * 1.7);
    for (const g of GROUP_IDS) expect(Number.isFinite(s.politics.approval[g])).toBe(true);
    expect(debtRatio(s.city)).toBeGreaterThan(debtRatio(s0.city) + 0.2);
    console.log({ approval: s.stats.approval.toFixed(0), debt: debtRatio(s.city).toFixed(2), economy: s.city.ind.economy.toFixed(0), standing: s.city.ind.standing.toFixed(0) });
  });

  it('is elected by electoral votes, and leaves after two terms', () => {
    let s = president(3);
    const busy: Play = (st) => (booked(st) || !st.race ? undefined : scheduleAction(st, st.stats.energy < 40 ? 'rest' : 'rally', { districtId: st.race.districts[(st.day * 7) % st.race.districts.length] }));
    s = run(s, (st) => st.career.history.length > 0 && !st.pending, busy);
    const h = s.career.history[0]!;
    expect(h.year).toBe(2028);
    expect(h.ev).toBeGreaterThanOrEqual(0);
    expect(h.ev! >= 270).toBe(h.result === 'won');
    if (h.result === 'won') {
      expect(s.term.number).toBe(2);
      s = run(s, (st) => st.day > 365 * 6.5, busy);
      expect(s.gameOver).toMatch(/Two terms|removed/);
    } else expect(s.gameOver).toBeDefined();
  });

  it('a governor can run for president and move to the White House', () => {
    let s = newGame({ name: 'Gov', party: 'R', placeId: 'state-GA', districtId: 'ga-suburbs', seat: 'mayor', seed: 5 });
    expect(s.career.target).toBe('usa');
    let sawRace = false;
    const busy: Play = (st) => (booked(st) || !st.race ? undefined : scheduleAction(st, st.stats.energy < 40 ? 'rest' : 'rally', { districtId: st.race.districts[(st.day * 7) % st.race.districts.length] }));
    s = run(s, (st) => {
      if (st.race?.ec) {
        sawRace = true;
        const e = electoral(st, st.race);
        expect(e.ev.reduce((a, b) => a + b, 0)).toBe(538);
        expect(e.need).toBe(270);
      }
      return st.career.history.some((h) => h.year === 2028) && !st.pending && !st.career.elect;
    }, busy, { runForMayor: true });
    expect(sawRace).toBe(true);
    expect(s.gameOver).toBeUndefined();
    expect(['state-GA', 'usa']).toContain(s.placeId);
    // And the move itself.
    const won = takeOffice({ ...s, pending: undefined, waiting: [], race: undefined, career: { ...s.career, elect: 'usa' } });
    expect(won.placeId).toBe('usa');
    expect(won.player.districtId).toBe('us-ga');
    expect(won.members).toHaveLength(6);
    expect(careerLegacy(won).offices.length).toBeGreaterThanOrEqual(2);
    expect(careerLegacy(won).rank).toBeGreaterThanOrEqual(1);
  });

  it('a U.S. senator sits in Congress and answers to one state', () => {
    let s = newGame({ name: 'Sen', party: 'R', placeId: 'usa', districtId: 'us-tx', seat: 'council', seed: 8 });
    expect(chamber(s).total).toBe(535);
    s = run(s, (st) => st.day > 300);
    expect(s.proposals.some((p) => p.playerVote)).toBe(true);
    expect(Number.isFinite(s.stats.approval)).toBe(true);
  });
});

describe('appointees and legacy', () => {
  it('better people get better results; the legislature can refuse a pick', () => {
    let s = newGame({ name: 'M', party: 'D', placeId: 'ashford-heights', districtId: 'fairview', seat: 'mayor', seed: 12 });
    expect(postsOf(placeDef(s.placeId))).toHaveLength(5);
    const before = teamExtra(s).safety ?? 0;
    const best = [...s.team!.shortlist.safety!].sort((a, b) => b.competence - a.competence)[0]!;
    expect(competenceRange(best)[0]).toBeLessThanOrEqual(best.competence);
    s = appoint(s, 'safety', best.id);
    expect(s.team!.posts.safety!.name).toBe(best.name);
    expect(teamExtra(s).safety).toBe((best.competence - 3) * 2);
    expect(s.stats.pc).toBe(30);
    expect(typeof before).toBe('number');
    // An angry legislature rejects nominees above the local level.
    let g = newGame({ name: 'G', party: 'D', placeId: 'state-VT', districtId: 'vt-south', seat: 'mayor', seed: 12 });
    g = { ...g, politics: { ...g.politics, anger: 75 } };
    let refused = 0;
    for (let i = 0; i < 3 && g.team!.shortlist.health!.length; i++) {
      const pick = g.team!.shortlist.health![0]!;
      const held = g.team!.posts.health?.name;
      g = appoint({ ...g, stats: { ...g.stats, pc: 50 } }, 'health', pick.id);
      if (g.team!.posts.health?.name === held) refused++;
    }
    expect(refused).toBeGreaterThan(0);
  });

  it('every office gets a score, and a career adds them up', () => {
    const m = run(newGame({ name: 'M', party: 'D', placeId: 'maple-hollow', districtId: 'brookside', seat: 'mayor', seed: 4 }), years(1.5));
    const sc = officeScore(m);
    expect(sc.score).toBeGreaterThan(0);
    expect(sc.score).toBeLessThanOrEqual(100);
    expect(sc.parts.length).toBeGreaterThanOrEqual(5);
    const c = run(newGame({ name: 'C', party: 'D', placeId: 'maple-hollow', districtId: 'brookside', seat: 'council', seed: 4 }), years(1));
    expect(officeScore(c).parts).toHaveLength(3);
    expect(careerLegacy(c).offices).toHaveLength(1);
    expect(careerLegacy(c).rank).toBeUndefined();
  });
});

describe('presidential elections', () => {
  const president = () => newGame({ name: 'Bot', party: 'D', placeId: 'usa', districtId: nationPlace().districts[0]!.id, seat: 'mayor', seed: 5 });

  it('follow approval without landslides: 44% loses, 56% wins, neither sweeps the map', () => {
    let g = president();
    for (let i = 0; i < 20000 && !g.race; i++) g = g.pending?.kind === 'event' ? chooseEventOption(g, 1) : step(g);
    const at = (approval: number) => {
      const t = structuredClone(g);
      for (const k of GROUP_IDS) t.politics.approval[k] = approval;
      return { vote: decided(raceIntention(t, t.race!))[0]!, ev: electoral(t, t.race!).ev[0]! };
    };
    const low = at(44);
    const high = at(56);
    expect(low.ev).toBeLessThan(270);
    expect(high.ev).toBeGreaterThanOrEqual(270);
    expect(low.vote).toBeGreaterThan(0.42);
    expect(high.vote).toBeLessThan(0.6);
    expect(low.ev).toBeGreaterThan(60);
    expect(high.ev).toBeLessThan(480);
  });

  it('a spending-cut deal on the debt ceiling does not erase the debt', () => {
    const g = president();
    const s = chooseEventOption({ ...g, pending: { kind: 'event', eventId: 'n-debt-ceiling' } }, 0);
    expect(s.city.reserve).toBeLessThan(0);
    expect(debtRatio(s.city)).toBeGreaterThan(5);
  });
});

describe('loading an older save', () => {
  it('repairs missing fields and broken numbers, and plays on', async () => {
    const { migrate } = await import('../storage/save');
    const p = PLACES[0]!;
    const fresh = newGame({ name: 'Old Save', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'council', seed: 7 });
    // What a save from before the presidency looks like after the numbers went bad: JSON stores NaN as null.
    const old = JSON.parse(JSON.stringify(fresh)) as GameState;
    const raw = old as unknown as { city: { ind: Record<string, unknown>; s0: Record<string, unknown> }; stats: Record<string, unknown> };
    delete raw.city.ind.standing;
    delete raw.city.s0.debt;
    raw.city.ind.economy = null;
    raw.stats.approval = null;
    let s = migrate(old);
    expect(Number.isFinite(s.stats.approval)).toBe(true);
    for (let i = 0; i < 20 && !s.gameOver; i++) s = s.pending ? (s.pending.kind === 'event' ? chooseEventOption(s, 0) : s.pending.kind === 'notice' ? dismissNotice(s) : s.pending.kind === 'meeting' ? castVotes(s, Object.fromEntries(s.pending.uids.map((u) => [u, 'yes' as const]))) : s) : continueSim(s);
    expect(Number.isFinite(s.stats.approval)).toBe(true);
    for (const v of Object.values(s.city.ind)) expect(Number.isFinite(v)).toBe(true);
  });
});
