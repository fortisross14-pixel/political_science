// The systems added with the deeper measures: building projects, interest-group deals, skills, courses and staff.
import { describe, expect, it } from 'vitest';
import { drivers, driversOf, finances, outlook } from '../world/model';
import { leverDef, leversOf } from '../world/levers';
import { placeDef, statePlace, STATES } from '../world/places';
import { memberChance } from '../world/politics';
import { slotOf } from './calendar';
import { districtApproval } from './core';
import { answerOpening } from './campaign';
import { answerCrisis } from './wars';
import { answerOffer, approach, lobbyState } from './lobby';
import { makeRng } from './rng';
import { slotBlock } from './schedule';
import { changeError, chooseEventOption, decree, dismissNotice, enroll, newGame, scheduleAction, signOrVeto, stepDay, castVotes } from './sim';
import { migrate } from '../storage/save';
import { appealMult, billBonus, craftOf, edge, flatSkills, fundraiseMult, onOldScale, ownSkill, PAR, parOf, practice, skill, START_MAX, startError, startSkills, trainingDef, trainingGain } from './skills';
import { rankOf, rolesFor, staffCap, staffer, staffTies, talentOf, type Staffer } from './staff';
import { dismiss, hire, invite, inviteError, openError, openJob, payroll, rememberColleagues, salaryUnits } from './staffing';
import type { GameState, Seat } from './types';
import type { Skills } from './skills';

const mk = (seat: Seat = 'mayor', placeId = 'maple-hollow', skills?: Partial<Skills>, seed = 4) => {
  const p = placeDef(placeId);
  const s = newGame({ name: 'Test', party: 'D', placeId, districtId: p.districts[0]!.id, seat, seed });
  // A character sheet set by hand: ordinary for the office, except where the test says otherwise.
  if (skills) s.player.skills = { ...flatSkills(parOf(s)), ...skills };
  return s;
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
    else if (p.kind === 'crisis') s = answerCrisis(s, 1);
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
    const gifted = mk('mayor', 'maple-hollow', { charisma: 16, oratory: 16, economic: 16, intelligence: 16 });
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

describe('skills run from 1 to 20', () => {
  const sheet = (x: Partial<Skills>): Skills => ({ ...flatSkills(4), ...x });
  it('you start strong in one or two things only', () => {
    const made = startSkills(sheet({ legal: 16, oratory: 12, charisma: 12, economic: 11 }));
    expect(made.legal).toBe(START_MAX);
    expect(Object.values(made).filter((v) => v > 10)).toHaveLength(2);
    expect(made.economic).toBe(10);
    // The same rule while placing points one at a time.
    expect(startError(sheet({ legal: 13 }), 'legal')).toMatch(/above 13/);
    expect(startError(sheet({ legal: 12, oratory: 11, charisma: 10 }), 'charisma')).toMatch(/Only 2/);
    expect(startError(sheet({ legal: 12, oratory: 11, charisma: 9 }), 'charisma')).toBeUndefined();
    // And newGame holds a hand-made sheet to it.
    const p = placeDef('maple-hollow');
    const s = newGame({ name: 'T', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'council', seed: 1, skills: sheet({ legal: 19, oratory: 15, charisma: 14 }) });
    expect(Object.values(s.player.skills!).filter((v) => v > 10)).toHaveLength(2);
    expect(Math.max(...Object.values(s.player.skills!))).toBe(13);
    expect(onOldScale(s.player)).toBe(false);
  });
  it('every office expects more: the same person is strong on a council and weak in the White House', () => {
    const skills = sheet({ charisma: 12, negotiation: 10 });
    const council = mk('council', 'maple-hollow', skills);
    const mayor = mk('mayor', 'maple-hollow', skills);
    const president = mk('mayor', 'usa', skills);
    expect([parOf(council), parOf(mayor), parOf(president)]).toEqual([PAR[0], PAR[1], PAR[3]]);
    expect(edge(council, 'charisma', 'negotiation')).toBeGreaterThan(0.4);
    expect(edge(mayor, 'charisma', 'negotiation')).toBeLessThan(edge(council, 'charisma', 'negotiation'));
    expect(edge(president, 'charisma', 'negotiation')).toBeLessThan(-0.3);
    expect(appealMult(president)).toBeLessThan(0.9);
    // Someone with no sheet is ordinary wherever they sit.
    expect(edge(mk('mayor', 'usa'), 'charisma', 'legal')).toBe(0);
    // A president who is weak at economics needs advisors: two senior ones bring a 5 near par.
    const advisor: Staffer = { id: 'e1', role: 'economic', name: 'A', quality: 4, band: 2, salary: 600 };
    const helped = { ...president, staff: { hired: [advisor, { ...advisor, id: 'e2' }, { ...advisor, id: 'e3' }], openings: [] } } as GameState;
    expect(skill(president, 'economic')).toBe(4);
    expect(skill(helped, 'economic')).toBeGreaterThan(12);
    expect(skill(helped, 'economic')).toBeLessThanOrEqual(20);
  });
  it('a course teaches a beginner two points and an expert a quarter', () => {
    expect([5, 10, 14, 17, 20].map(trainingGain)).toEqual([2, 1, 0.5, 0.25, 0]);
  });
  it('you learn by doing, slowly, and more slowly the better you are', () => {
    const s0 = mk('council', 'maple-hollow', sheet({ charisma: 15 }));
    let s = scheduleAction(s0, 'coffee', { memberId: s0.members[0]!.id });
    s = days(s, (x) => x.inbox.some((m) => m.title === 'Coffee with a member: done'), 60);
    expect(ownSkill(s, 'negotiation')).toBeGreaterThan(ownSkill(s0, 'negotiation'));
    expect(ownSkill(s, 'negotiation')).toBeLessThan(ownSkill(s0, 'negotiation') + 0.2);
    // The same practice is worth less to someone already good.
    const low = structuredClone(s0);
    const high = structuredClone(s0);
    practice(low, { negotiation: 1 });
    practice(high, { charisma: 1 });
    expect(ownSkill(high, 'charisma') - 15).toBeLessThan((ownSkill(low, 'negotiation') - 4) * 0.75);
    // And something outside your three strengths is learned at half speed.
    const side = structuredClone(s0);
    side.player.skills!.oratory = 4.5;
    side.player.skills!.looks = 4.5;
    practice(side, { negotiation: 1, oratory: 1 });
    expect(ownSkill(side, 'negotiation') - 4).toBeCloseTo((ownSkill(side, 'oratory') - 4.5) / 2, 5);
    // Crossing a whole point is reported; without a sheet nothing is learned.
    const edgeCase = mk('council', 'maple-hollow', sheet({ oratory: 6.99 }));
    expect(practice(edgeCase, { oratory: 1 })).toEqual([{ skill: 'oratory', before: 6, after: 7 }]);
    const none = mk('council');
    expect(practice(none, { oratory: 5 })).toEqual([]);
    expect(none.player.skills).toBeUndefined();
  });
  it('a career saved on the old ten-point scale is doubled, once', () => {
    const old = mk('council', 'maple-hollow', { charisma: 7, legal: 3 });
    for (const k of Object.keys(old.player.skills!) as (keyof Skills)[]) if (k !== 'charisma' && k !== 'legal') old.player.skills![k] = 5;
    delete (old.player as { skillScale?: number }).skillScale;
    old.contacts = [{ id: 'c1', name: 'Old Friend', skill: 'economic', level: 9, rel: 40, from: 'the council', day: 0 }];
    const once = migrate(structuredClone(old));
    expect(once.player.skills).toMatchObject({ charisma: 14, legal: 6, oratory: 10 });
    expect(once.contacts![0]!.level).toBe(18);
    const twice = migrate(structuredClone(once));
    expect(twice.player.skills).toEqual(once.player.skills);
    expect(twice.contacts![0]!.level).toBe(18);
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
    expect(ownSkill(s2, 'looks')).toBe(ownSkill(s0, 'looks') + 1);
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
    for (let i = 0; i < 80 && staffer(s2, 'assistant'); i++) s2 = days({ ...s2, stats: { ...s2.stats, funds: 0 } }, (x) => x.day > s2.day, 50);
    expect(s2.inbox.some((m) => m.title === 'You missed payroll')).toBe(true);
    expect(s2.inbox.some((m) => m.title.endsWith('quit'))).toBe(true);
    expect(staffer(s2, 'assistant')).toBeUndefined();
  });
});
