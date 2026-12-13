// Who you are: eight skills from 1 to 10, the background that shaped them, and how to improve them.
// A skill of 5 is neutral; every effect is measured from there.
import type { AreaId } from '../world/types';
import { staffBill, staffCampaign, staffFame, staffFundraise, staffSkill } from './staff';
import type { GameState } from './types';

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
export const SPARE_POINTS = 6;
/** The most a skill can be at the start, and ever. */
export const START_MAX = 8;
export const SKILL_MAX = 10;
const NEUTRAL = 5;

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
  { id: 'business', name: 'Business owner', note: 'You built a company and met a payroll.', skills: { economic: 3, intelligence: 2, negotiation: 2, charisma: 1 }, perk: 'Starts with a bigger war chest.', funds: 1.6 },
  { id: 'lawyer', name: 'Lawyer', note: 'Years of courtrooms and contracts.', skills: { legal: 3, oratory: 2, negotiation: 2, intelligence: 1 }, perk: 'Decrees are less likely to be struck down.' },
  { id: 'socialWorker', name: 'Social worker', note: 'You know the families the system misses.', skills: { social: 3, charisma: 2, negotiation: 1, intelligence: 1, oratory: 1 }, perk: 'Starts with a cleaner reputation.', integrity: 8 },
  { id: 'student', name: 'Political science graduate', note: 'Fresh out of school, full of theory.', skills: { intelligence: 2, legal: 1, social: 1, economic: 1, oratory: 1 }, spare: 3, perk: 'Three extra points to place yourself.' },
  { id: 'politician', name: 'Career politician', note: 'Staffer, then aide, then your own name on the door.', skills: { negotiation: 3, oratory: 2, legal: 1, charisma: 1, intelligence: 1 }, perk: 'Starts with more political capital.', pc: 15 },
  { id: 'celebrity', name: 'Celebrity', note: 'People knew your face long before your platform.', skills: { charisma: 3, looks: 3, oratory: 2 }, perk: 'Already well known everywhere.', recognition: 0.25 },
  { id: 'teacher', name: 'Teacher', note: 'Twenty-eight teenagers at 8 a.m. taught you patience.', skills: { social: 2, oratory: 2, intelligence: 2, charisma: 2 }, perk: 'Starts with a cleaner reputation.', integrity: 5 },
  { id: 'organizer', name: 'Union organizer', note: 'You have run a picket line and a bargaining table.', skills: { negotiation: 3, social: 2, charisma: 2, oratory: 1 }, perk: 'Starts with more political capital.', pc: 8 },
  { id: 'veteran', name: 'Military veteran', note: 'You served, came home, and kept serving.', skills: { charisma: 2, intelligence: 2, legal: 1, negotiation: 1, looks: 1, oratory: 1 }, perk: 'Starts with a cleaner reputation.', integrity: 10 },
  { id: 'doctor', name: 'Doctor', note: 'You ran an emergency room on no sleep.', skills: { intelligence: 3, social: 3, charisma: 1, economic: 1 }, perk: 'Starts with a bigger war chest.', funds: 1.3 },
];
export const profileOf = (id?: string) => PROFILES.find((p) => p.id === id);

export const GENDERS = [{ id: 'woman', name: 'Woman' }, { id: 'man', name: 'Man' }, { id: 'nonbinary', name: 'Non-binary' }] as const;
export type Gender = (typeof GENDERS)[number]['id'];

/** The youngest you may be on the day you take an office: 35 for president, 30 for governor or U.S. senator, 21 otherwise. */
export const minAgeFor = (level: 'state' | 'nation' | undefined, executive: boolean): number => (level === 'nation' ? (executive ? 35 : 30) : level === 'state' && executive ? 30 : 21);
/** Your age on a given day. */
export const ageOn = (state: GameState, day: number): number => (state.player.age ?? 40) + Math.floor(day / 365.25);

/** A profile's starting skills before the free points. */
export function profileSkills(profileId?: string): Skills {
  const p = profileOf(profileId);
  return Object.fromEntries(SKILL_IDS.map((s) => [s, p ? SKILL_BASE + (p.skills[s] ?? 0) : NEUTRAL])) as Skills;
}
export const spareFor = (profileId?: string) => SPARE_POINTS + (profileOf(profileId)?.spare ?? 0);

export const neutralSkills = (): Skills => Object.fromEntries(SKILL_IDS.map((s) => [s, NEUTRAL])) as Skills;

/** Your own skill, before anyone helps. */
export const ownSkill = (state: GameState, id: SkillId): number => state.player.skills?.[id] ?? NEUTRAL;
/** The skill you work with: your own, plus what your staff add. */
export const skill = (state: GameState, id: SkillId): number => Math.min(SKILL_MAX, ownSkill(state, id) + staffSkill(state, id));
/** How far above (or below) ordinary you are on these skills together: about -0.8 to +1. */
export const edge = (state: GameState, ...ids: SkillId[]): number => ids.reduce((a, id) => a + (skill(state, id) - NEUTRAL) / NEUTRAL, 0) / ids.length;

/** Which kind of knowledge an area of government calls for. */
const KNOWLEDGE: Record<string, SkillId> = {
  taxes: 'economic', economy: 'economic', housing: 'economic', transit: 'economic', streets: 'economic',
  safety: 'legal', civic: 'legal', foreign: 'legal',
  health: 'social', social: 'social', education: 'social', parks: 'social', environment: 'social',
};
export const knowledgeFor = (area: AreaId | string): SkillId => KNOWLEDGE[area] ?? 'legal';

// ---- what skills do ----------------------------------------------------------------------------

/** Rallies, canvasses, office hours: how much more voters take from meeting you. */
export const appealMult = (state: GameState) => (1 + 0.5 * edge(state, 'charisma', 'negotiation')) * (1 + staffCampaign(state));
/** How fast people learn your name. */
export const fameMult = (state: GameState) => (1 + 0.4 * edge(state, 'looks', 'charisma')) * (1 + staffFame(state) + staffCampaign(state));
/** What a fundraiser brings in. */
export const fundraiseMult = (state: GameState) => (1 + 0.7 * edge(state, 'charisma', 'oratory')) * (1 + staffFundraise(state));
/** How hard your lobbying of a colleague lands. */
export const lobbyMult = (state: GameState) => 1 + 0.6 * edge(state, 'charisma', 'looks');
/** What you get out of an interest group at the table. */
export const dealMult = (state: GameState) => 1 + 0.6 * edge(state, 'intelligence', 'negotiation');
/** Added to every lawmaker's lean toward a bill you wrote in this area. */
export const billBonus = (state: GameState, area: AreaId | string) => 0.7 * edge(state, knowledgeFor(area), 'oratory') + staffBill(state);
/** How well a measure you wrote is carried out: its good effects grow and its harm shrinks by this share. */
export const craftOf = (state: GameState, area: AreaId | string) => Math.max(-0.2, Math.min(0.35, 0.45 * edge(state, 'intelligence', knowledgeFor(area))));
/** Debates and interviews. */
export const stageMult = (state: GameState) => 1 + 0.5 * edge(state, 'oratory', 'charisma');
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

/** What finishing a course adds: a full point until you are good, then half. */
export const trainingGain = (now: number) => (now >= SKILL_MAX ? 0 : now >= 7 ? 0.5 : 1);

export function raiseSkill(state: GameState, id: SkillId, by: number): { before: number; after: number } {
  state.player.skills ??= neutralSkills();
  const before = state.player.skills[id] ?? NEUTRAL;
  const after = Math.min(SKILL_MAX, Math.round((before + by) * 10) / 10);
  state.player.skills[id] = after;
  return { before, after };
}
