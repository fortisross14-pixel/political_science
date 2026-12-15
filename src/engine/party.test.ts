import { describe, expect, it } from 'vitest';
import { PLACES, placeDef } from '../world/places';
import { leversOf } from '../world/levers';
import { prospects } from './backing';
import { startMayorRace } from './campaign';
import { changeParty, doPartyAct, PARTY, partyActError, partyTies, primaryChance, runPrimary } from './party';
import { MEETS, playCost, runPlay } from './plays';
import { approachesOf, boostOf, beginProgram, itemScore, itemStatus, noteActed, partOfLever, PROGRAM } from './program';
import { makeRng } from './rng';
import { newGame } from './sim';
import type { Party } from './types';

const mk = (party: Party = 'D', seed = 3, candidate = false) => {
  const p = placeDef(PLACES[0]!.id);
  return newGame({ name: 'T', party, placeId: p.id, districtId: p.districts[0]!.id, seat: candidate ? 'council' : 'mayor', seed, candidate });
};

describe('party', () => {
  it('officials start known to their party, independents not; work builds connections, once a fortnight', () => {
    const s = mk('D');
    expect(partyTies(s)).toBe(PARTY.start.official);
    expect(partyTies(mk('I'))).toBe(0);
    const t = doPartyAct(s, 'committee');
    expect(partyTies(t)).toBe(PARTY.start.official + PARTY.acts.committee.ties);
    expect(partyActError(t, 'committee')).toMatch(/Again/);
    expect(doPartyAct(t, 'committee')).toBe(t);
  });

  it('joining starts low; leaving drops connections to zero', () => {
    const i = mk('I');
    const j = changeParty(i, 'R');
    expect(j.player.party).toBe('R');
    expect(partyTies(j)).toBe(PARTY.join.ties);
    expect(j.stats.pc).toBe(i.stats.pc - PARTY.join.pc);
    const l = changeParty(j, 'I');
    expect(l.player.party).toBe('I');
    expect(partyTies(l)).toBe(0);
    expect(changeParty(mk('D'), 'R').player.party).toBe('D');
  });

  it('a race for a bigger office has a primary; with no connections it is almost lost', () => {
    const s = mk('D', 5);
    startMayorRace(s, makeRng(4));
    const pr = s.race!.primary!;
    expect(pr).toBeTruthy();
    expect(pr.day).toBeLessThan(s.race!.electionDay);
    s.partyTies = 0;
    expect(primaryChance(s)).toBeLessThan(0.15);
    s.partyTies = 80;
    expect(primaryChance(s)).toBeGreaterThan(0.6);
    // Losing: the party turns against you and you run as an independent.
    let lost = 0;
    for (let k = 1; k <= 20; k++) {
      const t = structuredClone(s);
      t.partyTies = 0;
      t.day = pr.day;
      runPrimary(t, makeRng(k));
      if (t.race!.primary!.result === 'lost') {
        lost++;
        expect(t.race!.backers?.['party-D']).toBe('against');
        expect(t.race!.candidates.find((c) => c.player)!.party).toBe('I');
      }
    }
    expect(lost).toBeGreaterThanOrEqual(15);
  });

  it('the party will not endorse a stranger', () => {
    const s = mk('D', 2, true);
    s.partyTies = 0;
    expect(prospects(s).find((p) => p.id === 'party-D')!.chance).toBe(0);
    s.partyTies = 70;
    expect(prospects(s).find((p) => p.id === 'party-D')!.chance).toBeGreaterThan(0.4);
  });
});

describe('meeting stakeholders', () => {
  it('raises the odds of an endorsement, less each time, and reopens a no', () => {
    const s = mk('D', 2, true);
    const p0 = prospects(s).find((p) => p.kind === 'lobby')!;
    s.race!.backers = { [p0.id]: 'declined' };
    const t = structuredClone(s);
    runPlay(t, makeRng(1), { kind: 'meet', who: p0.id, how: 'dinner' });
    const p1 = prospects(t).find((p) => p.id === p0.id)!;
    expect(p1.status).toBe('open');
    const g1 = p1.chance - p0.chance;
    expect(g1).toBeGreaterThan(0.05);
    runPlay(t, makeRng(2), { kind: 'meet', who: p0.id, how: 'dinner' });
    const g2 = prospects(t).find((p) => p.id === p0.id)!.chance - p1.chance;
    expect(g2).toBeLessThan(g1);
    expect(playCost(s, { kind: 'meet', who: p0.id, how: 'coffee' }).pc).toBe(MEETS.coffee.pc);
  });
});

describe('platform approaches', () => {
  it('measures done the promised way count in full, others half the extra; judged halfway if never the promised way', () => {
    const s = mk('D', 3);
    const place = placeDef(s.placeId);
    const area = 'transit';
    const parts = approachesOf(place.id, area);
    expect(parts.length).toBeGreaterThan(1);
    const levers = leversOf(place).filter((l) => l.area === area && !l.base && !l.change);
    const a = levers.find((l) => partOfLever(place.id, l.id) === parts[0]!.id)!;
    const b = levers.find((l) => partOfLever(place.id, l.id) !== parts[0]!.id)!;
    expect(a && b).toBeTruthy();
    beginProgram(s, { placeId: place.id, core: [area], second: [], set: s.day, how: { [area]: parts[0]!.id } });
    expect(boostOf(s, area, a.id)).toBe(PROGRAM.boost.core);
    expect(boostOf(s, area, b.id)).toBe(1 + (PROGRAM.boost.core - 1) / 2);
    noteActed(s, area, b.id);
    const st = itemStatus(s, area);
    expect(st.acted).toBe(1);
    expect(st.actedHow).toBe(0);
    const half = itemScore('core', st);
    noteActed(s, area, a.id);
    expect(itemScore('core', itemStatus(s, area))).toBeGreaterThan(half);
  });
});
