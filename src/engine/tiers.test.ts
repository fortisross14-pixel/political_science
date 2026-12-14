// What only a state does and what only the nation does: their own measures, finer scores,
// headline numbers, rankings, and (for a president) wars.
import { answerWorks } from './works';
import { describe, expect, it } from 'vitest';
import { leverDef, leversOf, measuresOf, NATION_ALL, STATE_ALL } from '../world/levers';
import { creditFactor, creditGrade, macroRanks, macrosFor } from '../world/macro';
import { bondRate, BOND_RATE, driversOf, finances, outlook } from '../world/model';
import { nationPlace, placeDef, statePlace } from '../world/places';
import { rivalsOf, standing } from '../world/rivals';
import { answerOpening, chooseDebate, nightAdvance } from './campaign';
import { push } from './core';
import { officeScore } from './legacy';
import { answerOffer } from './lobby';
import { numberRows, numbersScore } from './numbers';
import { castVotes, chooseEventOption, decree, dismissNotice, newGame, signOrVeto, stepDay } from './sim';
import type { GameState, Seat } from './types';
import { answerCrisis, authorizeChance, orderError, warOrder } from './wars';

const mk = (placeId: string, seat: Seat = 'mayor', seed = 6) => {
  const p = placeDef(placeId);
  const s = newGame({ name: 'Test', party: 'D', placeId, districtId: p.districts[0]!.id, seat, seed });
  return { ...s, stats: { ...s.stats, pc: 100 } };
};
/** Let days pass; vetoes everything and declines everything, so only what the test does changes policy. */
function days(s: GameState, n: number, crisis = 0): GameState {
  const end = s.day + n;
  for (let i = 0; i < n * 6 && s.day < end && !s.gameOver; i++) {
    const p = s.pending;
    if (!p) s = stepDay(s);
    else if (p.kind === 'event') s = chooseEventOption(s, p.eventId === 'n-recession' || p.eventId === 'g-recession' ? 2 : 0);
    else if (p.kind === 'notice') s = dismissNotice(s);
    else if (p.kind === 'offer') s = answerOffer(s, false);
    else if (p.kind === 'sign') s = signOrVeto(s, false);
    else if (p.kind === 'crisis') s = answerCrisis(s, crisis);
    else if (p.kind === 'works') s = answerWorks(s, 0);
    else if (p.kind === 'opening') s = answerOpening(s, false);
    else if (p.kind === 'debate') s = chooseDebate(s, 1);
    else if (p.kind === 'night') s = nightAdvance(s);
    else if (p.kind === 'meeting') s = castVotes(s, Object.fromEntries(p.uids.map((u) => [u, 'no' as const])));
    else break;
  }
  return s;
}

describe('each level of government has its own things to do', () => {
  it('a town has no headline numbers; a state and the nation each have their own', () => {
    expect(mk('maple-hollow').city.macro).toBeUndefined();
    const ny = mk('state-NY');
    const us = mk('usa');
    expect(Object.keys(ny.city.macro!).sort()).toEqual(macrosFor('state').map((d) => d.id).sort());
    expect(Object.keys(us.city.macro!).sort()).toEqual(macrosFor('nation').map((d) => d.id).sort());
    expect(us.city.macro!.gdp).toBeCloseTo(2.2, 1);
    expect(ny.city.macro!.credit).toBeGreaterThan(40);
    // No overlap between what the levels are judged on.
    expect(Object.keys(ny.city.met).every((k) => k.startsWith('s.'))).toBe(true);
    expect(Object.keys(us.city.met).every((k) => k.startsWith('n.'))).toBe(true);
    expect(Object.keys(mk('maple-hollow').city.met).some((k) => k.includes('.'))).toBe(false);
  });
  it('no measure belongs to two levels, and every one says where it sits', () => {
    const local = new Set(measuresOf(placeDef('port-sterling')).map((l) => l.id));
    for (const l of [...STATE_ALL, ...NATION_ALL]) expect(local.has(l.id), l.id).toBe(false);
    expect(STATE_ALL.length).toBeGreaterThan(80);
    expect(NATION_ALL.length).toBeGreaterThan(80);
    for (const l of [...STATE_ALL, ...NATION_ALL]) for (const o of l.options) for (const k of Object.keys(o.m ?? {})) {
      const tier = STATE_ALL.includes(l) ? 's.' : 'n.';
      expect(k.startsWith(tier) || k.startsWith('x.'), `${l.id}: ${k}`).toBe(true);
    }
  });
  it('a state targets its regions and runs institutions in them; the nation does neither', () => {
    const ga = statePlace('GA');
    const zones = leversOf(ga).filter((l) => l.base);
    expect(zones.length).toBeGreaterThan(40);
    const campus = zones.find((l) => l.base === 's-campus')!;
    expect(leverDef(campus.id).kind).toBe('facility');
    expect(leversOf(nationPlace()).some((l) => l.base)).toBe(false);
  });
  it('a state is ranked against the other fifty on its areas and on its numbers', () => {
    const s = mk('state-OH');
    const place = placeDef('state-OH');
    const st = standing(place, s.city, s.day)!;
    expect(st.area.education!.of).toBe(51);
    expect(Object.keys(st.metric).every((k) => k.startsWith('s.'))).toBe(true);
    const ranks = macroRanks(place, s.city, rivalsOf(place));
    expect(ranks.jobless!.of).toBe(51);
    // Ohio is an ordinary state: not first or last at everything.
    const all = Object.values(st.area).map((p) => p.rank);
    expect(all.filter((r) => r > 6 && r < 46).length).toBeGreaterThan(5);
  });
});

describe('a state’s numbers', () => {
  it('follow its laws: cutting Medicaid leaves more people uninsured', () => {
    const s0 = mk('state-NY');
    expect(outlook(placeDef('state-NY'), s0.city, 's-medicaid', 0).dM['x.uninsured']).toBeGreaterThan(2);
    // Set straight in the law books, so no court or legislature is in the way of the comparison.
    const cut0 = structuredClone(s0);
    cut0.city.settings['s-medicaid'] = 0;
    const cut = days(cut0, 120);
    const same = days(s0, 120);
    expect(cut.city.macro!.uninsured!).toBeGreaterThan(same.city.macro!.uninsured! + 0.8);
  });
  it('skipping pension payments runs the fund down, and lenders charge for bad credit', () => {
    const s0 = mk('state-OH');
    const skip = days(decree(s0, 's-pension', 0), 500);
    const pay = days(s0, 500);
    expect(skip.city.macro!.pension!).toBeLessThan(pay.city.macro!.pension! - 3);
    const place = placeDef('state-OH');
    const poor = { ...s0.city, macro: { ...s0.city.macro!, credit: 30 } };
    const rich = { ...s0.city, macro: { ...s0.city.macro!, credit: 95 } };
    expect(creditFactor(place, poor)).toBeGreaterThan(1.4);
    expect(bondRate(place, rich)).toBeLessThan(BOND_RATE);
    expect(creditGrade(95)).toBe('AAA');
    expect(creditGrade(10)).toBe('Junk');
    expect(bondRate(placeDef('maple-hollow'), mk('maple-hollow').city)).toBe(BOND_RATE);
  });
});

describe('the nation’s numbers', () => {
  it('tariffs raise prices and narrow the trade gap; leaning on the central bank buys growth with inflation', () => {
    const us = mk('usa');
    const place = nationPlace();
    const tariffs = outlook(place, us.city, 'n-tariffs', 2).dM;
    expect(tariffs['x.inflation']).toBeGreaterThan(0.5);
    expect(tariffs['x.trade']).toBeGreaterThan(0.5);
    const base = days(us, 300);
    const easy = days(decree(us, 'n-fed', 0), 300);
    expect(easy.city.macro!.gdp!).toBeGreaterThan(base.city.macro!.gdp! + 0.2);
    expect(easy.city.macro!.inflation!).toBeGreaterThan(base.city.macro!.inflation! + 0.5);
  });
  it('a slump shows up in growth and jobs, and people blame whoever is in the chair', () => {
    const us = mk('usa');
    const slump = structuredClone(us);
    slump.city.cycle = -1.2;
    const a = days(slump, 200);
    const b = days(us, 200);
    expect(a.city.macro!.gdp!).toBeLessThan(b.city.macro!.gdp! - 0.8);
    expect(a.city.macro!.jobless!).toBeGreaterThan(b.city.macro!.jobless!);
    expect(a.stats.approval).toBeLessThan(b.stats.approval);
  });
  it('the term is recorded year by year and judged on the numbers', () => {
    const s = days(mk('usa'), 400);
    expect(s.career.years!.length).toBe(1);
    expect(s.career.years![0]!.macro.gdp).toBeDefined();
    expect(numberRows(s)).toHaveLength(5);
    expect(numbersScore(s)).toBeDefined();
    expect(officeScore(s).parts.some((p) => p.label.includes('numbers'))).toBe(true);
    // A senator reads the numbers; they are not the senator's to answer for.
    expect(numbersScore(mk('usa', 'council'))).toBeUndefined();
  });
});

describe('war and peace', () => {
  const crisis = (id = 'meridian') => {
    const s = structuredClone(mk('usa'));
    s.world = { wars: [], past: [], nextCrisis: 99999, avoided: 0 };
    push(s, { kind: 'crisis', crisisId: id });
    return s;
  };
  it('staying out costs standing and no lives', () => {
    const s = crisis();
    const out = answerCrisis(s, 0);
    expect(out.world!.wars).toHaveLength(0);
    expect(out.world!.avoided).toBe(1);
    expect(out.city.ind.standing).toBeLessThan(s.city.ind.standing);
    expect(out.pending).toBeUndefined();
  });
  it('a war costs money and lives every month until it ends', () => {
    const at = answerCrisis(crisis('qasran'), 2);
    const w0 = at.world!.wars[0]!;
    expect(w0.level).toBe(2);
    const later = days(at, 200);
    const w = later.world!.wars[0] ?? later.world!.past[0]!;
    expect(w.casualties).toBeGreaterThan(0);
    expect(w.cost).toBeGreaterThan(0);
    expect(later.city.strain ?? 0).toBeGreaterThanOrEqual(0);
    // The same day at peace leaves the Treasury better off.
    const peace = structuredClone(at);
    peace.world!.wars = [];
    expect(stepDay(at).city.reserve).toBeLessThan(stepDay(peace).city.reserve);
  });
  it('troops without a vote anger Congress; orders end or change the war', () => {
    const s = crisis('qasran');
    const alone = answerCrisis(s, 4);
    expect(alone.world!.wars[0]!.level).toBe(3);
    expect(alone.politics.anger).toBeGreaterThan(s.politics.anger + 10);
    expect(authorizeChance(s, 60)).toBeGreaterThan(authorizeChance(s, 30));
    const w = alone.world!.wars[0]!;
    expect(orderError(alone, w.id, 'withdraw')).toMatch(/order/i);
    const ready = days(alone, 40);
    const id = ready.world!.wars[0]?.id;
    if (id !== undefined) {
      const home = warOrder({ ...ready, stats: { ...ready.stats, pc: 100 } }, id, 'withdraw');
      expect(home.world!.wars).toHaveLength(0);
      expect(home.world!.past.at(-1)!.outcome).toBe('withdrew');
    }
  });
  it('governors and senators have no wars to run', () => {
    expect(days(mk('state-GA'), 700).world).toBeUndefined();
    expect(days(mk('usa', 'council'), 400).world).toBeUndefined();
  });
});

describe('money', () => {
  it('a state megaproject is priced for the state, and a governor’s year still adds up', () => {
    const s = mk('state-NY');
    const place = placeDef('state-NY');
    const o = outlook(place, s.city, 's-hsr', 1);
    const f = finances(place, s.city, driversOf(s.city));
    expect(o.capital).toBeGreaterThan(0.1 * f.revenue);
    expect(o.months).toBe(72);
    const y = days(s, 365);
    expect(Number.isFinite(y.stats.approval)).toBe(true);
    for (const v of Object.values(y.city.macro!)) expect(Number.isFinite(v)).toBe(true);
  });
});
