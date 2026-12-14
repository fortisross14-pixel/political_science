import { describe, expect, it } from 'vitest';
import { PLACES } from '../world/places';
import { leverDef, leversOf } from '../world/levers';
import { weekday } from './calendar';
import { answerOffer } from './lobby';
import {
  addClause, billSchedule, newGame, billStage, castVotes, changeError, chooseEventOption, clauseError, dismissNotice, draftDays, newBill,
  proposalStage, releaseBill, releaseError, signOrVeto, startDrafting, stepDay, whip, BILL_MAX,
} from './sim';
import type { GameState } from './types';

const city = PLACES.find((p) => p.pop >= 100000)!;
const mayor = (seed = 3): GameState => {
  const s = newGame({ name: 'Test', party: 'D', placeId: city.id, districtId: city.districts[0]!.id, seat: 'mayor', seed });
  s.stats.pc = 100;
  return s;
};

/** Plain changes anyone could put in a bill today. */
function plainMoves(s: GameState, n: number) {
  const out: { leverId: string; to: number }[] = [];
  for (const l of leversOf(city)) {
    if (l.plan || l.change || l.months || l.design || l.options.length < 2) continue;
    const from = s.city.settings[l.id] ?? l.def;
    const to = from + 1 < l.options.length ? from + 1 : from - 1;
    if (!changeError(s, l.id, to)) out.push({ leverId: l.id, to });
    if (out.length >= n) break;
  }
  return out;
}

function until(s: GameState, done: (s: GameState) => boolean, max = 200): GameState {
  for (let i = 0; i < max && !done(s) && !s.gameOver; i++) {
    const p = s.pending;
    if (!p) s = stepDay(s);
    else if (p.kind === 'event') s = chooseEventOption(s, 0);
    else if (p.kind === 'notice') s = dismissNotice(s);
    else if (p.kind === 'offer') s = answerOffer(s, false);
    else if (p.kind === 'sign') s = signOrVeto(s, true);
    else if (p.kind === 'meeting') s = castVotes(s, {});
    else s = { ...s, pending: undefined };
  }
  return s;
}

describe('bills', () => {
  it('take two weeks to three months to draft, by how much they do', () => {
    expect(draftDays([{ leverId: 'propertyTax' }])).toBe(14);
    const big = leversOf(city).filter((l) => l.months).slice(0, 6).map((l) => ({ leverId: l.id }));
    expect(draftDays(big)).toBe(90);
    const mid = draftDays([{ leverId: 'propertyTax' }, { leverId: 'salesTax' }, ...big.slice(0, 1)]);
    expect(mid).toBeGreaterThan(14);
    expect(mid).toBeLessThan(90);
  });

  it('are studied for two weeks, go on the agenda the week before the vote, and take effect a week after', () => {
    for (let day = 100; day < 130; day++) {
      const w = billSchedule(day);
      expect(weekday(w.vote)).toBe(1);
      expect(w.agenda).toBeGreaterThanOrEqual(w.studyUntil);
      expect(w.vote - w.agenda).toBe(6);
      expect(w.effective - w.vote).toBe(7);
      expect(w.vote - day).toBeLessThanOrEqual(14 + 6 + 21);
    }
  });

  it('hold a limited number of pieces, one per measure, and none once drafting starts', () => {
    let s = newBill(mayor(), 'Test bill');
    const uid = s.bills![0]!.uid;
    const moves = plainMoves(s, BILL_MAX + 1);
    expect(moves.length).toBe(BILL_MAX + 1);
    for (const m of moves.slice(0, BILL_MAX)) s = addClause(s, uid, m.leverId, m.to);
    expect(s.bills![0]!.clauses).toHaveLength(BILL_MAX);
    expect(clauseError(s, s.bills![0], moves[BILL_MAX]!.leverId, moves[BILL_MAX]!.to)).toMatch(/at most/);
    // The same measure again replaces its piece.
    const again = addClause(s, uid, moves[0]!.leverId, moves[0]!.to);
    expect(again.bills![0]!.clauses).toHaveLength(BILL_MAX);
    s = startDrafting(s, uid);
    expect(billStage(s, s.bills![0]!)).toBe('drafting');
    expect(clauseError(s, s.bills![0], moves[BILL_MAX]!.leverId, moves[BILL_MAX]!.to)).toMatch(/Drafting/);
  });

  it('go from draft to law on the calendar: drafted, released, studied, voted, in force', () => {
    let s = mayor();
    s = newBill(s, 'Small fixes');
    const uid = s.bills![0]!.uid;
    const [a, b] = plainMoves(s, 2);
    s = addClause(addClause(s, uid, a!.leverId, a!.to), uid, b!.leverId, b!.to);
    s = startDrafting(s, uid);
    const ready = s.bills![0]!.ready!;
    expect(releaseError(s, s.bills![0])).toMatch(/drafted/);
    s = until(s, (x) => x.day >= ready && !x.pending);
    expect(billStage(s, s.bills![0]!)).toBe('ready');
    expect(s.inbox.some((m) => m.title === 'Draft ready: Small fixes')).toBe(true);
    const released = s.day;
    // Lock in the votes, so the test is about the road, not the count.
    for (const m of s.members) m.rel = 100;
    s = releaseBill(s, uid, true);
    expect(s.bills).toHaveLength(0);
    const p = s.proposals.find((x) => x.title === 'Small fixes')!;
    expect(p.clauses).toHaveLength(2);
    expect(p.voteDay).toBe(billSchedule(released).vote);
    expect(proposalStage(s, p)).toBe('study');
    // Two pieces of the same bill cannot be proposed again elsewhere meanwhile.
    expect(changeError(s, a!.leverId, a!.to)).toMatch(/before the council/);
    s = until(s, (x) => x.day >= p.voteDay - 6);
    expect(proposalStage(s, s.proposals.find((x) => x.uid === p.uid)!)).toBe('agenda');
    s = until(s, (x) => x.proposals.find((y) => y.uid === p.uid)!.status !== 'pending');
    const voted = s.proposals.find((x) => x.uid === p.uid)!;
    expect(voted.status).toBe('passed');
    expect(voted.effective).toBe(voted.voteDay + 7);
    // Not yet in force in the week after the vote.
    expect(s.city.settings[a!.leverId] ?? leverDef(a!.leverId).def).not.toBe(a!.to);
    s = until(s, (x) => x.day >= voted.effective!);
    expect(s.city.settings[a!.leverId]).toBe(a!.to);
    expect(s.city.settings[b!.leverId]).toBe(b!.to);
    expect(s.inbox.some((m) => m.title === 'In force: Small fixes')).toBe(true);
  });

  it('are judged as a whole: a sweetener carries a bitter piece, and going public amplifies the mood', () => {
    const s = mayor();
    const moves = plainMoves(s, 40);
    const chance = (pieces: { leverId: string; to: number }[], pub = false) => {
      const w = whip(s, { uid: 0, leverId: pieces[0]!.leverId, from: 0, to: pieces[0]!.to, sponsor: 'player', introduced: 0, voteDay: 0, status: 'pending', lobby: {}, noise: {}, clauses: pieces.map((k) => ({ ...k, from: 0 })), public: pub });
      return w.expectedYes / w.total;
    };
    const ranked = moves.map((m) => ({ m, c: chance([m]) })).sort((x, y) => x.c - y.c);
    const bitter = ranked[0]!;
    const sweet = ranked[ranked.length - 1]!;
    expect(chance([bitter.m, sweet.m])).toBeGreaterThan(bitter.c);
    // Public: a popular bill gains, an unpopular one loses.
    expect(chance([sweet.m], true)).toBeGreaterThanOrEqual(sweet.c - 0.02);
    expect(chance([bitter.m], true)).toBeLessThanOrEqual(bitter.c + 0.02);
  });
});

describe('target groups', () => {
  it('add up: everyone is the whole place, and a narrower target is a part of it', async () => {
    const { targetView, targetLabel } = await import('./segments');
    const { forecastChange } = await import('./impact');
    const s = mayor();
    const all = targetView(s, {}, []);
    expect(all.share).toBeCloseTo(1, 5);
    expect(Math.abs(all.pop - s.city.pop)).toBeLessThan(s.city.pop * 0.01);
    const t = { belief: ['lib'], family: ['kids'], districts: [city.districts[0]!.id] };
    const v = targetView(s, t, []);
    expect(v.pop).toBeGreaterThan(0);
    expect(v.pop).toBeLessThan(all.pop / 4);
    expect(targetLabel(s, t)).toContain('Liberal');
    expect(targetLabel(s, t)).toContain(city.districts[0]!.name);
    // A change that leans left pleases liberals more than conservatives.
    const [m] = plainMoves(s, 40).filter((x) => {
      const l = leverDef(x.leverId);
      const a = l.options[s.city.settings[x.leverId] ?? l.def]!;
      const b = l.options[x.to]!;
      return (b.econ ?? 0) + (b.soc ?? 0) < (a.econ ?? 0) + (a.soc ?? 0) - 0.5;
    });
    const f = forecastChange(s, m!.leverId, m!.to, 0.8);
    expect(targetView(s, { belief: ['lib'] }, [f]).effect).toBeGreaterThan(targetView(s, { belief: ['cons'] }, [f]).effect);
  });
});
