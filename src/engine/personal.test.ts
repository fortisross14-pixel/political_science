// Balance guards for the personal side of a career: skills, courses, staff, donors and interest-group deals.
// Bots play full terms with and without it. The bands are wide on purpose: they catch a money printer,
// a free lunch or a dead feature, not small drift.
import { describe, expect, it } from 'vitest';
import { placeDef } from '../world/places';
import { BOTS, botStep, TYPICAL, withPersonal, type Bot } from './bots';
import { newGame } from './sim';
import {
  appealMult, billBonus, COURSE_CAP, courseGain, craftOf, EXPERIENCE, flatSkills, fundraiseMult, ownSkill, PAR, practice, raiseSkill, rankFor, SKILL_IDS, skill, strengthsOf, type SkillId, type Skills,
} from './skills';
import { BANDS, staffCap, type RoleId, type Staffer } from './staff';
import { payroll, payScale, salaryUnits } from './staffing';
import type { GameState, Seat } from './types';

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** A typical sheet for the office: the same person, with two points a rung for the years it took. */
const sheetFor = (placeId: string, seat: Seat): Skills => {
  const rank = rankFor(placeDef(placeId).level, seat === 'mayor');
  return Object.fromEntries(SKILL_IDS.map((k) => [k, TYPICAL[k] + EXPERIENCE * rank])) as Skills;
};
const mk = (placeId: string, seat: Seat, seed: number) => {
  const p = placeDef(placeId);
  return newGame({ name: 'Bot', party: seed % 2 ? 'D' : 'R', placeId, districtId: p.districts[seed % p.districts.length]!.id, seat, seed, skills: sheetFor(placeId, seat) });
};

/** One term to the end of the first own election, with the books kept along the way. */
function term(placeId: string, seat: Seat, bot: Bot, seed: number) {
  const s0 = mk(placeId, seat, seed);
  let s: GameState = s0;
  const pay: number[] = [];
  const staff: number[] = [];
  let sampled = -1;
  let dealMoney = 0;
  let deals = 0;
  let yardstick = 0;
  // The inbox only keeps the last 200 messages, so titles are collected as they arrive.
  const titles: string[] = [];
  let lastId = s.inbox[0]?.id ?? 0;
  for (let i = 0; i < 40000 && !s.gameOver && s.term.number < 2; i++) {
    const offer = s.pending?.kind === 'offer';
    const f0 = s.stats.funds;
    s = botStep(s, bot);
    for (const m of s.inbox) {
      if (m.id <= lastId) break;
      titles.push(m.title);
    }
    lastId = s.inbox[0]?.id ?? lastId;
    if (offer && s.stats.funds > f0) {
      dealMoney += s.stats.funds - f0;
      deals++;
      // What one evening with donors would have raised that day.
      yardstick += 1000 + s.stats.recognition * 80;
    }
    if (s.day !== sampled && s.day % 30 === 0) {
      sampled = s.day;
      pay.push(payroll(s));
      staff.push(s.staff?.hired.length ?? 0);
    }
  }
  const years = s.day / 365;
  const top = strengthsOf(s0);
  const count = (end: string) => titles.filter((t) => t.endsWith(end)).length;
  return {
    won: !s.gameOver,
    share: s.career.history.find((x) => x.office === (seat === 'mayor' ? 'mayor' : 'council'))?.share ?? 0,
    pay: avg(pay), payEnd: pay[pay.length - 1] ?? 0, staff: avg(staff), staffMax: Math.max(0, ...staff),
    kept: count('you delivered'),
    broken: count('you did not deliver'),
    deals, dealAvg: deals ? dealMoney / deals : 0, yardstick: deals ? yardstick / deals : 0,
    quits: count(' quit'),
    growth: SKILL_IDS.reduce((a, k) => a + ownSkill(s, k) - ownSkill(s0, k), 0) / years,
    strengthGrowth: avg(top.map((k) => ownSkill(s, k) - ownSkill(s0, k))) / years,
    weakMax: Math.max(...SKILL_IDS.filter((k) => !top.includes(k)).map((k) => ownSkill(s, k))),
    state: s,
  };
}
type Run = ReturnType<typeof term>;
const pairs = (places: string[], seat: Seat, base: Bot, seeds: number[]) => {
  const plain: Run[] = [];
  const active: Run[] = [];
  for (const id of places) for (const seed of seeds) {
    plain.push(term(id, seat, base, seed));
    active.push(term(id, seat, withPersonal(base), seed));
  }
  return { plain, active };
};
/** What the two sets of runs say about each other, checked the same way for every office. */
function expectModestEdge(plain: Run[], active: Run[], floor = -0.04) {
  const lift = avg(active.map((r) => r.share)) - avg(plain.map((r) => r.share));
  // Running your own shop helps, but it does not decide elections.
  expect(lift).toBeGreaterThan(floor);
  expect(lift).toBeLessThan(0.16);
  expect(active.filter((r) => r.won).length).toBeGreaterThanOrEqual(plain.filter((r) => r.won).length - 1);
  // A bot that only takes promises it can keep keeps nearly all of them.
  const kept = active.reduce((a, r) => a + r.kept, 0);
  const broken = active.reduce((a, r) => a + r.broken, 0);
  expect(broken).toBeLessThanOrEqual(Math.max(1, kept / 3));
  // A deal is worth about an evening with donors: welcome, not a money printer.
  for (const r of active.filter((x) => x.deals > 0)) {
    expect(r.dealAvg).toBeGreaterThan(0.2 * r.yardstick);
    expect(r.dealAvg).toBeLessThan(2 * r.yardstick);
    // Four or five a year at the very most.
    expect(r.deals).toBeLessThanOrEqual(20);
  }
  // Nobody learns everything: the weak side stops where courses stop.
  for (const r of active) {
    expect(r.weakMax).toBeLessThan(COURSE_CAP + 1.5 + EXPERIENCE * 2);
    expect(r.growth).toBeLessThan(12);
  }
}

describe('a council member', () => {
  it('can carry a junior on what comes in, and running a shop helps a little', () => {
    const { plain, active } = pairs(['maple-hollow', 'port-sterling'], 'council', BOTS.legHome, [5, 8]);
    expectModestEdge(plain, active);
    expect(avg(active.map((r) => r.staff))).toBeGreaterThan(0.3);
    expect(Math.max(...active.map((r) => r.staffMax))).toBeLessThanOrEqual(staffCap(active[0]!.state));
    expect(active.reduce((a, r) => a + r.quits, 0)).toBeLessThanOrEqual(2);
    // The payroll is felt: a real share of a year of small donations (about $150 a week at their name recognition).
    expect(avg(active.map((r) => r.payEnd))).toBeGreaterThan(250);
    expect(avg(active.map((r) => r.payEnd))).toBeLessThan(1500);
  }, 60_000);
});

describe('a mayor', () => {
  it('keeps two or three people, not six seniors, and is not much worse off for it', () => {
    // Twelve careers. Measured: a staffed town mayor runs about 3 points behind an unstaffed one at 0.8
    // and about 5 points behind once rivals campaign in character (0.9): the payroll comes out of the war
    // chest. An open balance question for the human calibration in R5 (docs/RELEASES.md), not settled here.
    // Vote shares across these careers run from about 40% to 80%, so the gap itself moves by some 4
    // points from luck alone (−4.6% and −7.3% before and after the third wave of city measures): the
    // floor guards against staff becoming a real handicap, not against that noise.
    const { plain, active } = pairs(['maple-hollow', 'port-sterling'], 'mayor', BOTS.sensible, [5, 8, 11, 14, 17, 20]);
    expectModestEdge(plain, active, -0.1);
    expect(avg(active.map((r) => r.staffMax))).toBeGreaterThanOrEqual(2);
    expect(avg(active.map((r) => r.payEnd))).toBeGreaterThan(600);
    // Six seniors would cost about $12,000 a month.
    expect(avg(active.map((r) => r.payEnd))).toBeLessThan(6 * BANDS[2]!.salary * 0.5);
    expect(active.reduce((a, r) => a + r.quits, 0)).toBeLessThanOrEqual(9);
  }, 180_000);
});

describe('a governor', () => {
  it('can afford a real team, and it shows', () => {
    const { plain, active } = pairs(['state-OH'], 'mayor', BOTS.sensible, [5, 8]);
    expectModestEdge(plain, active);
    expect(avg(active.map((r) => r.staffMax))).toBeGreaterThanOrEqual(3);
    expect(active.reduce((a, r) => a + r.quits, 0)).toBeLessThanOrEqual(3);
  }, 60_000);
});

describe('what staff cost', () => {
  const at = (placeId: string, seat: Seat) => mk(placeId, seat, 3);
  /** Small donations: four dollars a week for each point of name recognition (see the Monday code in sim.ts). */
  const passiveMonth = (recognition: number) => (4 * recognition * 52) / 12;
  it('a council member lives on small donations and can pay one junior, not three', () => {
    const s = at('maple-hollow', 'council');
    const junior = salaryUnits(s, { salary: BANDS[0]!.salary });
    expect(junior).toBeLessThan(passiveMonth(36));
    expect(3 * junior).toBeGreaterThan(passiveMonth(36));
  });
  it('a mayor cannot fill six desks with seniors from small donations, or anything like it', () => {
    const s = at('maple-hollow', 'mayor');
    const senior = salaryUnits(s, { salary: BANDS[2]!.salary });
    expect(staffCap(s)).toBe(6);
    expect(6 * senior).toBeGreaterThan(5 * passiveMonth(83));
    // One experienced hand and a junior is about what the donations carry.
    expect(salaryUnits(s, { salary: BANDS[1]!.salary }) + salaryUnits(s, { salary: BANDS[0]!.salary })).toBeLessThan(passiveMonth(83));
    // And a senior costs less than an evening with donors brings in, so it is a choice, not a wall.
    expect(senior).toBeLessThan(1000 + 83 * 80);
  });
  it('the same job pays more in a bigger office, but a bigger war chest carries it more easily', () => {
    const town = at('maple-hollow', 'mayor');
    const state = at('state-OH', 'mayor');
    const nation = at('usa', 'mayor');
    expect([town, state, nation].map((s) => payScale(placeDef(s.placeId)))).toEqual([1, 30, 600]);
    const units = [town, state, nation].map((s) => salaryUnits(s, { salary: BANDS[2]!.salary }));
    expect(units[1]!).toBeLessThan(units[0]!);
    expect(units[2]!).toBeLessThan(units[1]!);
    // A president's full team of twelve seniors still costs something each month.
    expect(12 * units[2]!).toBeGreaterThan(300);
  });
});

describe('skills over a career', () => {
  /** Fourteen years of ordinary work: voters, colleagues, a few bills, and some courses each year. */
  function career(coursesPerYear: number, activity = 1, years = 14) {
    const s = mk('maple-hollow', 'council', 1);
    s.player.skills = { charisma: 12, oratory: 7, looks: 4, intelligence: 6, negotiation: 9, legal: 4, social: 5, economic: 13 };
    const times = (n: number, units: Partial<Record<SkillId, number>>) => {
      for (let i = 0; i < Math.round(n * activity); i++) practice(s, units);
    };
    for (let y = 0; y < years; y++) {
      times(40, { charisma: 0.8, oratory: 0.5 });
      times(30, { negotiation: 0.8, charisma: 0.2 });
      times(8, { economic: 1.5, intelligence: 0.5 });
      times(4, { social: 1.5, intelligence: 0.5 });
      times(3, { legal: 1.5, intelligence: 0.5 });
      for (let c = 0; c < coursesPerYear; c++) {
        const top = [...strengthsOf(s)].sort((a, b) => ownSkill(s, a) - ownSkill(s, b));
        const weak = SKILL_IDS.filter((k) => !top.includes(k) && courseGain(s, k) > 0).sort((a, b) => ownSkill(s, a) - ownSkill(s, b))[0];
        const pick = c % 3 === 2 && weak ? weak : top[c % top.length]!;
        raiseSkill(s, pick, courseGain(s, pick));
      }
    }
    return SKILL_IDS.map((k) => ownSkill(s, k)).sort((a, b) => b - a);
  }
  it('work alone makes you very good at what you do every day, and leaves the rest behind', () => {
    const v = career(0);
    expect(v[0]!).toBeGreaterThan(16);
    expect(v[0]!).toBeLessThan(19.5);
    expect(v.filter((x) => x >= 18).length).toBeLessThanOrEqual(1);
    expect(v.slice(3).every((x) => x < 13)).toBe(true);
  });
  it('work and two courses a year bring two or three skills to 18 or more, never four', () => {
    const v = career(2);
    const high = v.filter((x) => x >= 18).length;
    expect(high).toBeGreaterThanOrEqual(2);
    expect(high).toBeLessThanOrEqual(3);
    expect(v.slice(3).every((x) => x < 13)).toBe(true);
  });
  it('even someone who never stops studying is outstanding at three things only', () => {
    const v = career(8, 2);
    expect(v.filter((x) => x >= 18)).toHaveLength(3);
    expect(v[3]!).toBeLessThan(16);
    expect(v.slice(4).every((x) => x < 13)).toBe(true);
  });
});

describe('a president', () => {
  const president = (skills?: Skills, staff: Staffer[] = []) => {
    const p = placeDef('usa');
    const s = newGame({ name: 'Bot', party: 'D', placeId: 'usa', districtId: p.districts[0]!.id, seat: 'mayor', seed: 3 });
    if (skills) s.player.skills = skills;
    s.staff = { hired: staff, openings: [] };
    return s;
  };
  const senior = (role: RoleId, i: number): Staffer => ({ id: `x-${role}-${i}`, role, name: `${role} ${i}`, quality: 4, band: 2, salary: BANDS[2]!.salary });
  it('who is strong in two things and ordinary in the rest is held back without advisors, and whole with them', () => {
    const sheet = { ...flatSkills(9), charisma: 16, economic: 17 };
    const none = president();
    const alone = president(sheet);
    const team = president(sheet, (['legal', 'social', 'policy', 'speech', 'legislative', 'chief'] as RoleId[]).map((r) => senior(r, 0)));
    expect(PAR[3]).toBe(15);
    // No sheet: exactly ordinary for the office.
    expect(appealMult(none)).toBe(1);
    expect(billBonus(none, 'health')).toBe(0);
    // Alone: bills in what you do not know start well behind, and work worse once passed.
    expect(billBonus(alone, 'health')).toBeLessThan(-0.25);
    expect(craftOf(alone, 'health')).toBeLessThan(-0.1);
    expect(fundraiseMult(alone)).toBeLessThan(0.95);
    expect(billBonus(alone, 'taxes')).toBeGreaterThan(billBonus(alone, 'health'));
    // With a team: back to par or better where the advisors are.
    expect(skill(team, 'social')).toBeGreaterThanOrEqual(PAR[3]!);
    expect(skill(team, 'legal')).toBeGreaterThanOrEqual(PAR[3]!);
    expect(billBonus(team, 'health')).toBeGreaterThan(0);
    expect(craftOf(team, 'health')).toBeGreaterThanOrEqual(0);
    // Nothing a team adds takes a skill past 20.
    for (const k of SKILL_IDS) expect(skill(team, k)).toBeLessThanOrEqual(20);
  });
});
