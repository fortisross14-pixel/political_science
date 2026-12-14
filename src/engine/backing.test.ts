import { describe, expect, it } from 'vitest';
import { placeDef } from '../world/places';
import { leverDef } from '../world/levers';
import { addVolunteers, askEndorsement, BACKING, judgeLobbyPledges, lobbyTrust, nightTeams, pledgeError, pledgeOffers, prospects, seekEndorsement, seekError, takePledge, checkPledges } from './backing';
import { newGame } from './sim';
import type { GameState } from './types';

const cand = (seed = 1, party: 'D' | 'R' | 'I' = 'D') => {
  const p = placeDef('maple-hollow');
  return newGame({ name: 'C', party, placeId: p.id, districtId: p.districts[0]!.id, seat: 'council', seed, candidate: true });
};

describe('endorsements', () => {
  it('lists your party, the paper and the interest groups, with odds and a price in capital', () => {
    const s = cand();
    const ps = prospects(s);
    expect(ps.find((p) => p.id === 'party-D')).toBeTruthy();
    expect(ps.find((p) => p.id === 'party-R')).toBeFalsy();
    expect(ps.find((p) => p.id === 'paper')).toBeTruthy();
    expect(ps.filter((p) => p.kind === 'lobby').length).toBeGreaterThan(5);
    for (const p of ps) {
      expect(p.chance).toBeGreaterThanOrEqual(0);
      expect(p.chance).toBeLessThan(1);
    }
    // An independent can go to either party, with worse odds than a member.
    const i = prospects(cand(1, 'I'));
    expect(i.filter((p) => p.kind === 'party').length).toBe(2);
    expect(i.find((p) => p.id === 'party-D')!.chance).toBeLessThan(ps.find((p) => p.id === 'party-D')!.chance);
  });

  it('a yes brings money and volunteers; a no closes the door for this race; both cost capital', () => {
    const s = cand();
    const pc = s.stats.pc;
    const yes = seekEndorsement(s, 'party-D', 0);
    expect(yes.race!.backers!['party-D']).toBe('backing');
    expect(yes.stats.pc).toBe(pc - BACKING.cost.party);
    expect(yes.stats.funds).toBeGreaterThan(s.stats.funds);
    expect(yes.race!.volunteers).toBeGreaterThan(0);
    expect(seekError(yes, 'party-D')).toBeTruthy();
    const no = seekEndorsement(s, 'paper', 0.999);
    expect(no.race!.backers!.paper).toBe('declined');
    expect(no.stats.pc).toBe(pc - BACKING.cost.paper);
    expect(seekError(no, 'paper')).toBeTruthy();
    // The game's own dice decide, and move the seed.
    const asked = askEndorsement(s, 'paper');
    expect(asked.seed).not.toBe(s.seed);
  });

  it('volunteers become election-night teams', () => {
    const s = structuredClone(cand());
    addVolunteers(s, BACKING.perTeam * 2 + 5);
    expect(nightTeams(s)).toBe(2);
  });
});

describe('lobby pledges', () => {
  it('pay money and capital, write the bill into your platform, and cost something with the other side', () => {
    const s = cand();
    const offers = pledgeOffers(s);
    expect(offers.length).toBeGreaterThan(3);
    const o = offers[0]!;
    expect(o.core.funds).toBeGreaterThan(o.second.funds);
    const t = takePledge(s, o.lobbyId, 'core');
    expect(t.stats.funds).toBe(s.stats.funds + o.core.funds);
    expect(t.platform!.core).toContain(leverDef(o.leverId).area);
    expect(t.lobbyPledges![0]!.status).toBe('open');
    expect(pledgeOffers(t).some((x) => x.lobbyId === o.lobbyId)).toBe(false);
  });

  it('the platform has room for only so many', () => {
    let s = cand();
    let taken = 0;
    for (const o of pledgeOffers(s)) {
      if (pledgeError(s, o.lobbyId, 'core')) continue;
      s = takePledge(s, o.lobbyId, 'core');
      taken++;
    }
    expect(s.platform!.core.length).toBeLessThanOrEqual(2);
    expect(taken).toBeGreaterThanOrEqual(1);
  });

  it('kept raises lobby trust for all; broken sinks it and costs integrity; low trust ends the offers', () => {
    const s = cand();
    const o = pledgeOffers(s)[0]!;
    const t = takePledge(s, o.lobbyId, 'core');
    // Pretend the race is won and a term has passed.
    const inOffice = (x: GameState) => {
      const y = structuredClone(x);
      y.candidate = undefined;
      y.race = undefined;
      y.term = { start: y.day + 1, electionDay: y.day + 1400, number: 1 };
      y.day += 2;
      return y;
    };
    const kept = inOffice(t);
    kept.city.settings[o.leverId] = o.to;
    checkPledges(kept);
    expect(kept.lobbyPledges![0]!.status).toBe('kept');
    expect(lobbyTrust(kept)).toBeGreaterThan(BACKING.trust0);
    const broken = inOffice(t);
    broken.term.start = broken.day + 1;
    judgeLobbyPledges(broken);
    expect(broken.lobbyPledges![0]!.status).toBe('broken');
    expect(lobbyTrust(broken)).toBeLessThan(BACKING.trust0);
    expect(broken.stats.integrity).toBeLessThan(t.stats.integrity);
    const cold = structuredClone(s);
    cold.lobbyTrust = BACKING.minTrust - 1;
    expect(pledgeOffers(cold)).toEqual([]);
  });
});
