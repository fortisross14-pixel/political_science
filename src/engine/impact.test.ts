import { describe, expect, it } from 'vitest';
import { PLACES } from '../world/places';
import { leverDef } from '../world/levers';
import { DIMS, driftPeople, peopleOf, segmentViews, SEGMENTS } from '../world/people';
import { makeRng } from './rng';
import { arrowsOf, ARROWS, forecastChange, forecastGroups, settleImpact, snapshot, UNEXPECTED } from './impact';
import { dealTerms, memberWish, newGame, propose } from './sim';
import type { GameState } from './types';

const city = PLACES.find((p) => p.pop >= 100000)!;
const mayor = (seed = 3): GameState => {
  const s = newGame({ name: 'Test', party: 'D', placeId: city.id, districtId: city.districts[0]!.id, seat: 'mayor', seed });
  s.stats.pc = 100;
  return s;
};

describe('the people of a district', () => {
  it('splits every district into the four breakdowns, each adding up to everyone', () => {
    const s = mayor();
    let total = 0;
    for (const d of city.districts) {
      const p = peopleOf(city, s.city, d.id);
      total += p.pop;
      for (const dim of DIMS) {
        expect(p.share[dim.id].length).toBe(dim.segs.length);
        expect(p.share[dim.id].reduce((a, x) => a + x, 0)).toBeCloseTo(1, 5);
      }
    }
    expect(Math.abs(total - s.city.pop)).toBeLessThanOrEqual(city.districts.length);
    expect(SEGMENTS.length).toBe(14);
  });

  it('drifts only a little in a year, and further over a decade when pushed', () => {
    const s = mayor();
    const d = city.districts[0]!.id;
    const before = peopleOf(city, s.city, d).share.edu[0]!;
    const rng = makeRng(9);
    driftPeople(city, s.city, () => rng.next() * 2 - 1, { edu: 1 });
    const year = peopleOf(city, s.city, d).share.edu[0]!;
    expect(Math.abs(year - before)).toBeLessThan(0.03);
    for (let y = 0; y < 9; y++) driftPeople(city, s.city, () => rng.next() * 2 - 1, { edu: 1 });
    expect(peopleOf(city, s.city, d).share.edu[0]!).toBeLessThan(year);
  });

  it('a measure that leans right goes down better with conservatives than liberals', () => {
    const p = peopleOf(city, mayor().city, city.districts[0]!.id);
    const v = segmentViews(p, {}, 1);
    expect(v.cons!).toBeGreaterThan(v.mid!);
    expect(v.mid!).toBeGreaterThan(v.lib!);
  });
});

describe('arrows before, numbers after', () => {
  it('shows nothing for a whisper, one arrow for a nudge and two for a shove', () => {
    expect(arrowsOf(ARROWS.one / 2)).toBe(0);
    expect(arrowsOf(ARROWS.one)).toBe(1);
    expect(arrowsOf(-ARROWS.two)).toBe(-2);
  });

  it('a district full of a group that likes it gets the up arrows', () => {
    const s = mayor();
    const f = forecastGroups(s, { business: 6, workers: -6 });
    const vals = Object.values(f.byDistrict);
    expect(Math.max(...vals)).toBeGreaterThan(Math.min(...vals));
  });

  it('forecasts a real change in every district', () => {
    const s = mayor();
    const l = leverDef('propertyTax');
    const from = s.city.settings[l.id]!;
    const f = forecastChange(s, l.id, Math.min(l.options.length - 1, from + 2), 1);
    expect(Object.keys(f.byDistrict).length).toBe(city.districts.length);
    expect(Object.values(f.byDistrict).some((x) => arrowsOf(x) !== 0)).toBe(true);
  });

  it('sends exact numbers afterwards, marking small effects nobody saw coming', () => {
    const s = structuredClone(mayor());
    const before = snapshot(s);
    const d0 = city.districts[0]!.id;
    s.city.locMood[d0] = (s.city.locMood[d0] ?? 0) + 3;
    const inbox = s.inbox.length;
    settleImpact(s, makeRng(4), before, 'a test', { [d0]: 2 });
    expect(s.inbox.length).toBe(inbox + 1);
    const m = s.inbox.find((x) => x.title === 'How it landed: a test')!;
    expect(m.impact!.length).toBeGreaterThan(0);
    expect(m.impact![0]!.label.startsWith(city.districts[0]!.name)).toBe(true);
    for (const r of m.impact!) {
      if (!r.label.includes('(unexpected)')) continue;
      const x = Math.abs(parseFloat(r.after.split('(')[1]!.replace('−', '-')));
      expect(x).toBeLessThan(UNEXPECTED);
    }
  });
});

describe('deals name the bills', () => {
  it('a mayor’s deal names the bill the member will back', () => {
    let s = mayor();
    const l = leverDef('propertyTax');
    s = propose(s, l.id, s.city.settings[l.id]! - 1);
    const p = s.proposals.find((x) => x.sponsor === 'player')!;
    expect(p).toBeTruthy();
    const m = s.members[0]!;
    const t = dealTerms(s, m, { iOwe: 0, theyOwe: 1, mine: { leverId: p.leverId, to: p.to } });
    expect(t.theyBack.toLowerCase()).toContain('property');
    expect(t.youBack).toBeUndefined();
  });

  it('a council member is told which bill they owe a vote on', () => {
    const s = newGame({ name: 'Test', party: 'D', placeId: city.id, districtId: city.districts[1]!.id, seat: 'council', seed: 5 });
    const m = s.members.find((x) => x.id !== 'player')!;
    const wish = memberWish(s, m);
    expect(wish).toBeTruthy();
    const t = dealTerms(s, m, { iOwe: 1, theyOwe: 1, theirs: wish });
    expect(t.youBack).toBeTruthy();
    expect(t.youBack).not.toContain('next proposal');
  });
});

describe('who approves of you, sliced', () => {
  it('adds up to everyone, and averages back to the district', async () => {
    const { slices } = await import('./segments');
    const { cellsOf } = await import('../world/people');
    const { districtApproval } = await import('./core');
    const s = mayor();
    s.politics.approval.workers = 30;
    s.politics.approval.affluent = 80;
    const d = city.districts[1]!.id;
    const p = peopleOf(city, s.city, d);
    const cells = cellsOf(city, s.city, d, ['income', 'belief']);
    expect(cells.length).toBe(9);
    expect(cells.reduce((a, c) => a + c.share, 0)).toBeCloseTo(1, 5);
    const rows = slices(s, ['income'], d);
    const avg = rows.reduce((a, r) => a + r.share * r.approval, 0);
    expect(Math.abs(avg - districtApproval(s, d))).toBeLessThan(1);
    // Low income is mostly workers, who like you less than the affluent who make up high income.
    expect(rows[0]!.approval).toBeLessThan(rows[2]!.approval);
    expect(Math.abs(rows.reduce((a, r) => a + r.pop, 0) - p.pop)).toBeLessThanOrEqual(3);
  });
});
