// Who you are: eight skills from 1 to 20, the background that shaped them, and how to improve them.
// Every effect is measured against what your office expects of the person holding it ("par"),
// and par rises as you climb: what makes a strong council member is ordinary in a president.
import type { AreaId } from '../world/types';
import { rankOf, staffBill, staffCampaign, staffFame, staffFundraise, staffSkill } from './staff';
import type { GameState, Impact } from './types';

export type SkillId = 'charisma' | 'oratory' | 'looks' | 'intelligence' | 'negotiation' | 'legal' | 'social' | 'economic';
export type Skills = Record<SkillId, number>;

export const SKILLS: { id: SkillId; name: string; note: string }[] = [
  { id: 'charisma', name: 'Charisma', note: 'Voters warm to you. Stronger rallies, canvasses, fundraisers and lobbying.' },
  { id: 'oratory', name: 'Oratory', note: 'Your bills start with more votes; bigger fundraisers; better debates.' },
  { id: 'looks', name: 'Attractiveness', note: 'You are remembered. Lobbying lands harder and people learn your name faster.' },
  { id: 'intelligence', name: 'Intelligence', note: 'Better deals with lobbies; your measures do more good and less harm.' },
  { id: 'negotiation', name: 'Negotiation', note: 'More from every lobby deal; voters and colleagues are easier to win over.' },
  { id: 'legal', name: 'Legal knowledge', note: 'Safety, civic and rule-making measures pass more easily and work better.' },
  { id: 'social', name: 'Social knowledge', note: 'Health, welfare, schools and parks measures pass more easily and work better.' },
  { id: 'economic', name: 'Economic knowledge', note: 'Tax, housing, transit and business measures pass more easily and work better.' },
];
export const SKILL_IDS = SKILLS.map((s) => s.id);
export const skillName = (id: SkillId) => SKILLS.find((s) => s.id === id)!.name;

export const SKILL_BASE = 3;
export const SPARE_POINTS = 8;
/** The most a skill can be at the start, and ever. */
export const START_MAX = 13;
export const SKILL_MAX = 20;
/** At the start, only this many skills may be above `START_HIGH`: you are good at one or two things. */
export const START_HIGH = 10;
export const START_STRENGTHS = 2;
/** What each office expects: council member, mayor or state senator, governor or U.S. senator, president. */
export const PAR = [6, 9, 12, 15];
export const parOf = (state: GameState): number => PAR[rankOf(state)]!;
/** Careers saved while skills ran to 10 lack this mark, and are brought up once when loaded. */
export const SKILL_SCALE = 20;
type Marked = { skillScale?: number };
export const markScale = (player: object) => void ((player as Marked).skillScale = SKILL_SCALE);
export const onOldScale = (player: object) => (player as Marked).skillScale !== SKILL_SCALE;

export interface Profile {
  id: string;
  name: string;
  note: string;
  skills: Partial<Skills>;
  /** Extra free points on top of the usual ones. */
  spare?: number;
  /** One line on what else the background brings. */
  perk?: string;
  funds?: number;
  recognition?: number;
  integrity?: number;
  pc?: number;
}

export const PROFILES: Profile[] = [
  { id: 'business', name: 'Business owner', note: 'You built a company and met a payroll.', skills: { economic: 6, intelligence: 4, negotiation: 4, charisma: 2 }, perk: 'Starts with a bigger war chest.', funds: 1.6 },
  { id: 'lawyer', name: 'Lawyer', note: 'Years of courtrooms and contracts.', skills: { legal: 6, oratory: 4, negotiation: 4, intelligence: 2 }, perk: 'Decrees are less likely to be struck down.' },
  { id: 'socialWorker', name: 'Social worker', note: 'You know the families the system misses.', skills: { social: 6, charisma: 4, negotiation: 2, intelligence: 2, oratory: 2 }, perk: 'Starts with a cleaner reputation.', integrity: 8 },
  { id: 'student', name: 'Political science graduate', note: 'Fresh out of school, full of theory.', skills: { intelligence: 4, legal: 2, social: 2, economic: 2, oratory: 2 }, spare: 4, perk: 'Four extra points to place yourself.' },
  { id: 'politician', name: 'Career politician', note: 'Staffer, then aide, then your own name on the door.', skills: { negotiation: 6, oratory: 4, legal: 2, charisma: 2, intelligence: 2 }, perk: 'Starts with more political capital.', pc: 15 },
  { id: 'celebrity', name: 'Celebrity', note: 'People knew your face long before your platform.', skills: { charisma: 6, looks: 6, oratory: 4 }, perk: 'Already well known everywhere.', recognition: 0.25 },
  { id: 'teacher', name: 'Teacher', note: 'Twenty-eight teenagers at 8 a.m. taught you patience.', skills: { social: 4, oratory: 4, intelligence: 4, charisma: 4 }, perk: 'Starts with a cleaner reputation.', integrity: 5 },
  { id: 'organizer', name: 'Union organizer', note: 'You have run a picket line and a bargaining table.', skills: { negotiation: 6, social: 4, charisma: 4, oratory: 2 }, perk: 'Starts with more political capital.', pc: 8 },
  { id: 'veteran', name: 'Military veteran', note: 'You served, came home, and kept serving.', skills: { charisma: 4, intelligence: 4, legal: 2, negotiation: 2, looks: 2, oratory: 2 }, perk: 'Starts with a cleaner reputation.', integrity: 10 },
  { id: 'doctor', name: 'Doctor', note: 'You ran an emergency room on no sleep.', skills: { intelligence: 6, social: 6, charisma: 2, economic: 2 }, perk: 'Starts with a bigger war chest.', funds: 1.3 },
];
export const profileOf = (id?: string) => PROFILES.find((p) => p.id === id);

export const GENDERS = [{ id: 'woman', name: 'Woman' }, { id: 'man', name: 'Man' }, { id: 'nonbinary', name: 'Non-binary' }] as const;
export type Gender = (typeof GENDERS)[number]['id'];

/** The youngest you may be on the day you take an office: 35 for president, 30 for governor or U.S. senator, 21 otherwise. */
export const minAgeFor = (level: 'state' | 'nation' | undefined, executive: boolean): number => (level === 'nation' ? (executive ? 35 : 30) : level === 'state' && executive ? 30 : 21);
/** Your age on a given day. */
export const ageOn = (state: GameState, day: number): number => (state.player.age ?? 40) + Math.floor(day / 365.25);

/** The size of an office: 0 council member, 1 mayor or state senator, 2 governor or U.S. senator, 3 president. */
export const rankFor = (level: 'state' | 'nation' | undefined, executive: boolean): number => (level === 'nation' ? 2 : level === 'state' ? 1 : 0) + (executive ? 1 : 0);
/** A career that starts in a bigger office has the years it took to get there: two points a rung on everything. */
export const EXPERIENCE = 2;
export const startMax = (rank = 0) => START_MAX + EXPERIENCE * rank;
export const startHigh = (rank = 0) => START_HIGH + EXPERIENCE * rank;

/** A profile's starting skills before the free points. */
export function profileSkills(profileId?: string, rank = 0): Skills {
  const p = profileOf(profileId);
  return Object.fromEntries(SKILL_IDS.map((s) => [s, SKILL_BASE + EXPERIENCE * rank + (p?.skills[s] ?? 0)])) as Skills;
}
export const spareFor = (profileId?: string) => SPARE_POINTS + (profileOf(profileId)?.spare ?? 0);

/** Every skill at one level: 6 is what a council seat expects. */
export const flatSkills = (level = PAR[0]!): Skills => Object.fromEntries(SKILL_IDS.map((s) => [s, level])) as Skills;

/** Whether one more point may go on this skill at the start. */
export function startError(skills: Skills, id: SkillId, rank = 0): string | undefined {
  const max = startMax(rank);
  const high = startHigh(rank);
  if (skills[id] >= max) return `Nobody starts above ${max}`;
  if (skills[id] === high && SKILL_IDS.filter((k) => k !== id && skills[k] > high).length >= START_STRENGTHS) return `Only ${START_STRENGTHS} skills can start above ${high}`;
  return undefined;
}
/** Starting skills made to obey the rules: none above 13, and only the two best above 10 (higher for a career that starts higher). */
export function startSkills(skills: Skills, rank = 0): Skills {
  const high = startHigh(rank);
  const out = Object.fromEntries(SKILL_IDS.map((k) => [k, Math.max(1, Math.min(startMax(rank), skills[k] ?? SKILL_BASE))])) as Skills;
  const over = SKILL_IDS.filter((k) => out[k] > high).sort((a, b) => out[b] - out[a]);
  for (const k of over.slice(START_STRENGTHS)) out[k] = high;
  return out;
}

/** Your own skill, before anyone helps. A career without a character sheet is ordinary for whatever office it holds. */
export const ownSkill = (state: GameState, id: SkillId): number => state.player.skills?.[id] ?? parOf(state);
/** The skill you work with: your own, plus what your staff add. */
export const skill = (state: GameState, id: SkillId): number => Math.min(SKILL_MAX, ownSkill(state, id) + staffSkill(state, id));
/** How far above (or below) what your office expects you are on these skills together: -1 to +1, ten points either way. */
export const edge = (state: GameState, ...ids: SkillId[]): number => {
  const par = parOf(state);
  return ids.reduce((a, id) => a + Math.max(-1, Math.min(1, (skill(state, id) - par) / 10)), 0) / ids.length;
};

/** Which kind of knowledge an area of government calls for. */
const KNOWLEDGE: Record<string, SkillId> = {
  taxes: 'economic', economy: 'economic', housing: 'economic', transit: 'economic', streets: 'economic',
  safety: 'legal', civic: 'legal', foreign: 'legal',
  health: 'social', social: 'social', education: 'social', parks: 'social', environment: 'social',
};
export const knowledgeFor = (area: AreaId | string): SkillId => KNOWLEDGE[area] ?? 'legal';

// ---- what skills do ----------------------------------------------------------------------------

/** Rallies, canvasses, office hours: how much more voters take from meeting you. */
export const appealMult = (state: GameState) => (1 + 0.4 * edge(state, 'charisma', 'negotiation')) * (1 + staffCampaign(state));
/** How fast people learn your name. */
export const fameMult = (state: GameState) => (1 + 0.35 * edge(state, 'looks', 'charisma')) * (1 + staffFame(state) + staffCampaign(state));
/** What a fundraiser brings in. */
export const fundraiseMult = (state: GameState) => (1 + 0.5 * edge(state, 'charisma', 'oratory')) * (1 + staffFundraise(state));
/** How hard your lobbying of a colleague lands. */
export const lobbyMult = (state: GameState) => 1 + 0.5 * edge(state, 'charisma', 'looks');
/** What you get out of an interest group at the table. */
export const dealMult = (state: GameState) => 1 + 0.5 * edge(state, 'intelligence', 'negotiation');
/** Added to every lawmaker's lean toward a bill you wrote in this area. */
export const billBonus = (state: GameState, area: AreaId | string) => 0.6 * edge(state, knowledgeFor(area), 'oratory') + staffBill(state);
/** How well a measure you wrote is carried out: its good effects grow and its harm shrinks by this share. */
export const craftOf = (state: GameState, area: AreaId | string) => Math.max(-0.2, Math.min(0.35, 0.45 * edge(state, 'intelligence', knowledgeFor(area))));
/** Debates and interviews. */
export const stageMult = (state: GameState) => 1 + 0.4 * edge(state, 'oratory', 'charisma');
/** A lawyer's decrees survive the courts more often. */
export const courtShield = (state: GameState) => 0.5 * edge(state, 'legal') + (state.player.profile === 'lawyer' ? 0.15 : 0);

// ---- getting better ----------------------------------------------------------------------------

export type DaySlot = 'morning' | 'afternoon' | 'evening';

export interface Training {
  id: string;
  name: string;
  note: string;
  skill: SkillId;
  /** Sessions, one each weekday. */
  sessions: number;
  slot: DaySlot;
  /** Dollars, from your own pocket (it comes out of your funds). */
  cost: number;
}

export const TRAININGS: Training[] = [
  { id: 'lawCourse', name: 'Law course', note: 'Every weekday morning for a month at the law school.', skill: 'legal', sessions: 20, slot: 'morning', cost: 900 },
  { id: 'econCourse', name: 'Economics course', note: 'Every weekday morning for a month: budgets, markets, public finance.', skill: 'economic', sessions: 20, slot: 'morning', cost: 900 },
  { id: 'socialCourse', name: 'Social policy course', note: 'Every weekday morning for a month: health, schools, welfare.', skill: 'social', sessions: 20, slot: 'morning', cost: 900 },
  { id: 'speechCoach', name: 'Speech coach', note: 'Three weeks of evenings in front of a camera.', skill: 'oratory', sessions: 15, slot: 'evening', cost: 700 },
  { id: 'negotiation', name: 'Negotiation workshop', note: 'Two weeks of mornings bargaining against professionals.', skill: 'negotiation', sessions: 10, slot: 'morning', cost: 800 },
  { id: 'trainer', name: 'Personal trainer and stylist', note: 'A month of early mornings, a new wardrobe and a better haircut.', skill: 'looks', sessions: 20, slot: 'morning', cost: 1200 },
  { id: 'media', name: 'Media training', note: 'Two weeks of afternoons learning to be liked on camera.', skill: 'charisma', sessions: 10, slot: 'afternoon', cost: 1000 },
  { id: 'fellowship', name: 'Policy fellowship', note: 'A month of evenings reading and arguing with people smarter than you.', skill: 'intelligence', sessions: 20, slot: 'evening', cost: 600 },
];
export const trainingDef = (id: string) => TRAININGS.find((t) => t.id === id)!;

/** How much slower you improve the better you already are. */
export const slowdown = (now: number) => (now < 10 ? 1 : now < 14 ? 0.5 : now < 17 ? 0.25 : 0.125);
/** What finishing a course adds in one of your strengths: two points while you are a beginner, a quarter point near the top. */
export const trainingGain = (now: number) => (now >= SKILL_MAX ? 0 : 2 * slowdown(now));

/** You can be outstanding at this many things: your best skills learn at full speed, all the way to 20. */
export const STRENGTHS = 3;
/** Everything else learns at this share of the speed, */
export const OFF_FOCUS = 0.5;
/** and no course or contract takes it past this. Only doing the work does, slowly; or you hire someone. */
export const COURSE_CAP = 10;

/** Your strengths: the three skills of your own that are highest (earlier in the list wins a tie). */
export function strengthsOf(state: GameState): SkillId[] {
  const sk = state.player.skills;
  if (!sk) return [];
  return [...SKILL_IDS].sort((a, b) => (sk[b] ?? 0) - (sk[a] ?? 0)).slice(0, STRENGTHS);
}
/** A career without a character sheet has no weak side. */
export const isStrength = (state: GameState, id: SkillId) => !state.player.skills || strengthsOf(state).includes(id);
/** What a teacher can add to a skill: `full` points for a beginner in one of your strengths, less for the rest. */
export function taughtGain(state: GameState, id: SkillId, full: number): number {
  const now = ownSkill(state, id);
  if (now >= SKILL_MAX) return 0;
  if (isStrength(state, id)) return Math.min(SKILL_MAX - now, full * slowdown(now));
  return now >= COURSE_CAP ? 0 : Math.min(COURSE_CAP - now, full * slowdown(now) * OFF_FOCUS);
}
/** What finishing a course would add for you. */
export const courseGain = (state: GameState, id: SkillId) => taughtGain(state, id, 2);

export function raiseSkill(state: GameState, id: SkillId, by: number): { before: number; after: number } {
  state.player.skills ??= flatSkills(parOf(state));
  const before = state.player.skills[id] ?? parOf(state);
  const after = Math.min(SKILL_MAX, Math.round((before + by) * 100) / 100);
  state.player.skills[id] = after;
  return { before, after };
}

// ---- learning by doing -------------------------------------------------------------------------

/** One unit of practice, for a beginner. The better you are, the less each hour teaches (`slowdown`). */
export const LEARN_RATE = 0.04;
/** What each activity is practice in, in units. */
const PRACTICE: Record<string, Partial<Record<SkillId, number>>> = {
  rally: { oratory: 1, charisma: 0.5 },
  doors: { charisma: 1.5 },
  canvass: { charisma: 2 },
  'office-hours': { charisma: 0.7, social: 0.4 },
  'press-conf': { oratory: 1 },
  'town-hall': { oratory: 0.7, charisma: 0.7 },
  press: { oratory: 0.8 },
  'tv-ad': { looks: 0.4 },
  fundraiser: { charisma: 0.8, oratory: 0.3 },
  coffee: { negotiation: 0.6, charisma: 0.3 },
  lobby: { negotiation: 1 },
  deal: { negotiation: 1.2 },
  meet: { negotiation: 0.8, intelligence: 0.4 },
};
export interface Learned { skill: SkillId; before: number; after: number }

/** Practice a skill. Only a career with a character sheet learns; returns the skills that crossed a whole point. */
export function practice(state: GameState, units: Partial<Record<SkillId, number>>): Learned[] {
  if (!state.player.skills) return [];
  const out: Learned[] = [];
  for (const id of SKILL_IDS) {
    const u = units[id];
    if (!u) continue;
    const before = state.player.skills[id] ?? parOf(state);
    const after = Math.min(SKILL_MAX, Math.round((before + u * LEARN_RATE * slowdown(before) * (isStrength(state, id) ? 1 : OFF_FOCUS)) * 1000) / 1000);
    state.player.skills[id] = after;
    if (Math.floor(after) > Math.floor(before)) out.push({ skill: id, before: Math.floor(before), after: Math.floor(after) });
  }
  return out;
}
/** What you learn from a calendar activity. */
export const practiceFrom = (state: GameState, actionId: string): Learned[] => practice(state, PRACTICE[actionId] ?? {});
/** What you learn from writing, arguing for or enacting a measure in an area of government. */
export const practicePolicy = (state: GameState, area: AreaId | string, units = 1.5): Learned[] => practice(state, { [knowledgeFor(area)]: units, intelligence: units / 3 });
/** A skill as a whole number, the way it is shown. */
export const shown = (x: number) => Math.floor(x + 1e-9);
/** A skill with its fraction, for before-and-after rows: "13.5". */
export const skillLabel = (x: number) => String(Math.round(x * 100) / 100);
/** Marks a new career's character sheet as being on the 1 to 20 scale. */
export const marked = <T extends object>(player: T): T => {
  markScale(player);
  return player;
};
/** Adds "you got better at this" rows to what an activity changed. */
export function learnedImpact(rows: Impact[] | undefined, learned: Learned[]): Impact[] | undefined {
  if (!learned.length) return rows;
  return [...(rows ?? []), ...learned.map((l) => ({ label: `${skillName(l.skill)} (practice)`, before: `${l.before}`, after: `${l.after}`, tone: 'up' as const }))];
}
