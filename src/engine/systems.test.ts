// The systems added with the deeper measures: building projects, interest-group deals, skills, courses and staff.
import { describe, expect, it } from 'vitest';
import { drivers, driversOf, finances, outlook } from '../world/model';
import { leverDef, leversOf } from '../world/levers';
import { placeDef, statePlace, STATES } from '../world/places';
import { memberChance } from '../world/politics';
import { slotOf } from './calendar';
import { districtApproval } from './core';
import { answerOpening } from './campaign';
import { answerOffer, approach, lobbyState } from './lobby';
import { makeRng } from './rng';
import { slotBlock } from './schedule';
import { changeError, chooseEventOption, decree, dismissNotice, enroll, newGame, signOrVeto, stepDay, castVotes } from './sim';
import { billBonus, craftOf, fundraiseMult, neutralSkills, ownSkill, skill, trainingDef } from './skills';
import { rankOf, rolesFor, staffCap, staffer, staffTies, talentOf, type Staffer } from './staff';
import { dismiss, hire, invite, inviteError, openError, openJob, payroll, rememberColleagues, salaryUnits } from './staffing';
import type { GameState, Seat } from './types';
import type { Skills } from './skills';

const mk = (seat: Seat = 'mayor', placeId = 'maple-hollow', skills?: Partial<Skills>, seed = 4) => {
  const p = placeDef(placeId);
  return newGame({ name: 'Test', party: 'D', placeId, districtId: p.districts[0]!.id, seat, seed, skills: skills ? { ...neutralSkills(), ...skills } : undefined });
};
/** Let the days pass, answering whatever comes up with the first choice and declining offers. */
function days(s: GameState, until: (s: GameState) => boolean, max = 6000): GameState {
  for (let i = 0; i < max && !until(s) && !s.gameOver; i++) {
    const p = s.pending;
    if (!p) s = stepDay(s);
    else if (p.kind === 'event') s = chooseEventOption(s, 0);
    else if (p.kind === 'notice') s = dismissNotice(s);
    else if (p.kind === 'offer') s = answerOffer(s, false);
    else if (p.kind === 'sign') s = signOrVeto(s, true);
    else if (p.kind === 'opening') s = answerOpening(s, false);
    else if (p.kind === 'meeting') s = castVotes(s, Object.fromEntries(p.uids.map((u) => [u, 'yes' as const])));
    else break;
  }
  return s;
}

describe('building projects', () => {
  it('borrow the money at once and open when they are finished', () => {
    const s0 = mk();
    const id = 'trail';
    const l = leverDef(id);
    expect(l.months).toBeGreaterThan(0);
    expect(changeError(s0, id, 1)).toBeUndefined();
    const s1 = decree({ ...s0, stats: { ...s0.stats, pc: 100 } }, id, 1);
    expect(s1.city.settings[id]).toBe(0);
    expect(s1.city.works.some((w) => w.leverId === id)).toBe(true);
    expect(s1.city.debt).toBeGreaterThan(s0.city.debt);
    expect(changeError(s1, id, 1)).toMatch(/construction/i);
    const s2 = days(s1, (s) => s.city.settings[id] === 1 || s.day > l.months! * 30 + 40);
    expect(s2.city.settings[id]).toBe(1);
    expect(s2.inbox.some((m) => m.title.startsWith('Opened:'))).toBe(true);
    // The cached drivers never fall behind the settings.
    expect(driversOf(s2.city)).toEqual(drivers(s2.city.settings, s2.city.craft));
  });
});

describe('a citywide program', () => {
  it('replaces the districts own versions, and the preview says so', () => {
    const s = mk();
    const place = placeDef(s.placeId);
    const base = leversOf(place).find((l) => l.zoned && l.kind === 'program' && (s.city.settings[l.id] ?? 0) === 0)!;
    const zone = leversOf(place).find((l) => l.base === base.id)!;
    const a = structuredClone(s.city);
    a.settings[zone.id] = 1;
    const b = structuredClone(a);
    b.settings[base.id] = 1;
    const real = finances(place, b, drivers(b.settings)).balance - finances(place, a, drivers(a.settings)).balance;
    expect(outlook(place, a, base.id, 1).dBalance).toBeCloseTo(real, 6);
    // And ending it brings the district's own back.
    expect(outlook(place, b, base.id, 0).dBalance).toBeCloseTo(-real, 6);
  });
});

describe('interest groups', () => {
  const offered = () => {
    const s = structuredClone(mk());
    const o = approach(s, makeRng(11));
    expect(o).toBeDefined();
    expect(s.pending?.kind).toBe('offer');
    return { s, o: o! };
  };
  it('pay up front when you take their deal, and remember whether you delivered', () => {
    const { s, o } = offered();
    const took = answerOffer(s, true);
    expect(took.stats.funds).toBeGreaterThan(s.stats.funds);
    expect(took.offers!.find((x) => x.id === o.id)?.accepted).toBe(true);
    const rel0 = lobbyState(took, o.lobbyId).rel;
    // Nothing is done about it: the deadline passes.
    const late = days(took, (x) => !(x.offers ?? []).some((y) => y.id === o.id), 4000);
    expect(late.inbox.some((m) => m.title.includes('you did not deliver') || m.title.includes('you delivered'))).toBe(true);
    if (late.inbox.some((m) => m.title.includes('you did not deliver'))) expect(lobbyState(late, o.lobbyId).rel).toBeLessThan(rel0);
  });
  it('cost nothing to turn down', () => {
    const { s } = offered();
    const no = answerOffer(s, false);
    expect(no.stats.funds).toBe(s.stats.funds);
    expect((no.offers ?? []).filter((x) => x.accepted)).toHaveLength(0);
  });
});

describe('skills', () => {
  it('make fundraisers bigger, bills likelier and measures better', () => {
    const plain = mk();
    const gifted = mk('mayor', 'maple-hollow', { charisma: 9, oratory: 9, economic: 9, intelligence: 9 });
    expect(fundraiseMult(gifted)).toBeGreaterThan(fundraiseMult(plain) * 1.3);
    expect(billBonus(gifted, 'taxes')).toBeGreaterThan(0.3);
    expect(craftOf(gifted, 'taxes')).toBeGreaterThan(0.2);
    const c = { leverId: 'propertyTax', to: plain.city.settings.propertyTax! + 1, sponsor: 'player' as const };
    const m = plain.members[0]!;
    expect(memberChance(gifted, gifted.members[0]!, c)).toBeGreaterThan(memberChance(plain, m, c));
  });
  it('grow when you take a course, which takes its part of every weekday', () => {
    const s0 = mk();
    const def = trainingDef('econCourse');
    const s1 = enroll(s0, def.id);
    expect(s1.training?.id).toBe(def.id);
    expect(s1.stats.funds).toBeLessThan(s0.stats.funds);
    expect(slotBlock(s1, slotOf(s1.training!.start, 0))).toBeTruthy();
    const s2 = days(s1, (s) => !s.training, 3000);
    expect(s2.training).toBeUndefined();
    expect(ownSkill(s2, def.skill)).toBeGreaterThan(ownSkill(s0, def.skill));
  });
});

describe('staff', () => {
  const rich = (s: GameState, funds = 20000) => ({ ...s, stats: { ...s.stats, funds } });
  const fill = (s: GameState, role: Parameters<typeof openJob>[1], band: 0 | 1 | 2 = 1) => {
    let t = openJob(s, role, band);
    const id = t.staff!.openings.find((o) => o.role === role && !s.staff!.openings.some((x) => x.id === o.id))!.id;
    t = days(t, (x) => !!x.staff!.openings.find((o) => o.id === id)?.candidates.length, 200);
    const c = t.staff!.openings.find((o) => o.id === id)!.candidates;
    expect(c).toHaveLength(3);
    return { before: t, after: hire(t, id, c[0]!.id) };
  };
  it('you open a job, hire an applicant, pay them every month and get what they are good at', () => {
    const s0 = rich(mk());
    const { before, after: s1 } = fill(s0, 'economic');
    const e = staffer(s1, 'economic')!;
    expect(e).toBeDefined();
    expect(s1.stats.funds).toBeCloseTo(before.stats.funds - salaryUnits(s1, e), 5);
    expect(skill(s1, 'economic')).toBeGreaterThan(skill(s0, 'economic') + 0.5);
    expect(ownSkill(s1, 'economic')).toBe(ownSkill(s0, 'economic'));
    expect(billBonus(s1, 'taxes')).toBeGreaterThan(billBonus(s0, 'taxes'));
    // Payroll runs on the 1st.
    const s2 = days(s1, (x) => x.inbox.some((m) => m.title === 'Payroll'), 400);
    expect(s2.inbox.some((m) => m.title === 'Payroll')).toBe(true);
    expect(payroll(s2)).toBeCloseTo(salaryUnits(s2, e), 5);
    const s3 = dismiss(s2, e.id);
    expect(staffer(s3, 'economic')).toBeUndefined();
    expect(skill(s3, 'economic')).toBe(ownSkill(s3, 'economic'));
  });
  it('a senior hire does more than a junior one, and a chief of staff lifts everyone', () => {
    const base = rich(mk('mayor', statePlace(STATES[0]!.id).id), 5000);
    expect(rankOf(base)).toBe(2);
    const junior: Staffer = { id: 'sa', role: 'legal', name: 'A', gender: 'woman', quality: 3, band: 0, salary: 150 };
    const senior: Staffer = { ...junior, band: 2, salary: 600 };
    const withStaff = (list: Staffer[]) => ({ ...base, staff: { hired: list, openings: [] } }) as GameState;
    const j = skill(withStaff([junior]), 'legal');
    const sr = skill(withStaff([senior]), 'legal');
    expect(sr).toBeGreaterThan(j);
    const chief: Staffer = { ...junior, id: 'sc', role: 'chief', band: 1 };
    expect(skill(withStaff([junior, chief]), 'legal')).toBeGreaterThan(j);
    // You can have several of the same job; each one after the first adds less.
    const second: Staffer = { ...senior, id: 'sb' };
    const two = skill(withStaff([senior, second]), 'legal');
    expect(two).toBeGreaterThan(sr);
    expect(two - sr).toBeLessThan(sr - skill(withStaff([]), 'legal'));
  });
  it('people bring their own voters with them', () => {
    const s0 = rich(mk());
    const d = s0.player.districtId;
    const liaison = { id: 'sl', role: 'liaison' as const, name: 'L', gender: 'man' as const, quality: 4, band: 1 as const, salary: 300, ties: 'seniors' as const };
    const s1 = { ...s0, staff: { hired: [liaison], openings: [] } } as GameState;
    expect(staffTies(s1).seniors).toBeGreaterThan(2);
    expect(districtApproval(s1, d)).toBeGreaterThan(districtApproval(s0, d));
  });
  it('a temporary contract ends on its own and leaves a little behind', () => {
    const s0 = rich(mk());
    const s1 = fill(s0, 'trainer').after;
    const t = staffer(s1, 'trainer')!;
    expect(t.until).toBe(t.since! + 90);
    expect(skill(s1, 'looks')).toBeGreaterThan(ownSkill(s1, 'looks'));
    const s2 = days(s1, (x) => !staffer(x, 'trainer'), 1000);
    expect(s2.inbox.some((m) => m.title.startsWith('Contract finished'))).toBe(true);
    expect(ownSkill(s2, 'looks')).toBe(ownSkill(s0, 'looks') + 0.5);
  });
  it('people you served with can be hired straight away when you move up, if you got on', () => {
    const s0 = rich(mk());
    const s = structuredClone(s0);
    s.members[0]!.rel = 60;
    s.members[1]!.rel = -40;
    rememberColleagues(s);
    expect(s.contacts).toHaveLength(s.members.length);
    const friend = s.contacts!.find((c) => c.name === s.members[0]!.name)!;
    const rival = s.contacts!.find((c) => c.name === s.members[1]!.name)!;
    expect(friend.level).toBe(talentOf(s.members[0]!).level);
    const role = rolesFor(friend.skill)[0]!;
    expect(inviteError(s, rival.id, rolesFor(rival.skill)[0]!)).toMatch(/close/);
    // Advisors need a bigger office than a council seat; a mayor has one.
    expect(inviteError(s, friend.id, role)).toBeUndefined();
    const s1 = invite(s, friend.id, role);
    expect(s1.staff!.hired.some((h) => h.name === friend.name && h.from)).toBe(true);
    expect(s1.contacts!.some((c) => c.id === friend.id)).toBe(false);
    expect(s1.staff!.openings).toHaveLength(0);
  });
  it('a small office carries few people, and nobody stays unpaid', () => {
    const c = rich(mk('council'));
    expect(staffCap(c)).toBe(3);
    expect(c.staff!.hired).toHaveLength(0);
    expect(c.staff!.openings).toHaveLength(0);
    expect(openError(c, 'chief')).toBeDefined();
    const s1 = fill(c, 'assistant', 0).after;
    // Whatever comes in is spent before payday.
    let s2 = s1;
    for (let i = 0; i < 45 && staffer(s2, 'assistant'); i++) s2 = days({ ...s2, stats: { ...s2.stats, funds: 0 } }, (x) => x.day > s2.day, 50);
    expect(s2.inbox.some((m) => m.title.endsWith('quit'))).toBe(true);
    expect(staffer(s2, 'assistant')).toBeUndefined();
  });
});
