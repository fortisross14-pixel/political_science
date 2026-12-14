// Your own staff: the people you hire and pay out of your war chest. You open a job at a salary
// level, applicants come in, you hire one, and what they are good at becomes part of what you can do.
// This file only describes them and works out their effects; hiring and payroll are in staffing.ts.
import { GROUP_IDS } from '../world/groups';
import { placeDef, tierOf } from '../world/places';
import type { GroupId } from '../world/types';
import type { SkillId } from './skills';
import type { GameState } from './types';

export type RoleId = 'assistant' | 'liaison' | 'campaign' | 'press' | 'legal' | 'economic' | 'social' | 'policy' | 'legislative' | 'speech' | 'finance' | 'chief' | 'trainer' | 'coach';
export type Category = 'manager' | 'advisor' | 'assistant' | 'contract';
export const CATEGORIES: { id: Category; name: string; note: string }[] = [
  { id: 'manager', name: 'Manager', note: 'People who run part of your operation for you.' },
  { id: 'advisor', name: 'Advisor', note: 'People who know what you do not. Their knowledge counts as yours.' },
  { id: 'assistant', name: 'Assistant', note: 'People who make your own hours go further.' },
  { id: 'contract', name: 'Temporary contract', note: 'Someone for a few months, to work on you.' },
];
/** Salary level: junior, experienced, senior. */
export type Band = 0 | 1 | 2;

export interface Staffer {
  id: string;
  role: RoleId;
  name: string;
  gender?: 'woman' | 'man';
  /** 1 to 5; you only see a range before hiring. */
  quality: number;
  band: Band;
  /** Dollars a month at town scale; a bigger office pays on its own scale. */
  salary: number;
  /** The voters this person is known and trusted among. */
  ties?: GroupId;
  /** A campaign manager's specialty. */
  focus?: import('./backing').Focus;
  since?: number;
  /** A temporary contract ends on this day. */
  until?: number;
  /** A former colleague: where you worked together. */
  from?: string;
  /** Months of pay you owe them. They wait one month, not two. */
  owed?: number;
}

/** Someone you served with in an office you have since left. You know exactly how good they are. */
export interface Contact {
  id: string;
  name: string;
  skill: SkillId;
  /** 1 to 20, on the same scale as your own skills. */
  level: number;
  /** How you got on, -100..100, when you parted. */
  rel: number;
  from: string;
  day: number;
}

export interface Opening {
  id: string;
  role: RoleId;
  band: Band;
  posted: number;
  /** The day applications arrive. */
  ready: number;
  /** The day the posting lapses. */
  until: number;
  candidates: Staffer[];
}

export interface StaffState {
  hired: Staffer[];
  openings: Opening[];
}

export interface RoleDef {
  id: RoleId;
  category: Category;
  name: string;
  note: string;
  /** The lowest office that can have one: 0 council, 1 mayor or state senator, 2 governor or U.S. senator, 3 president. */
  minRank: number;
  skills?: Partial<Record<SkillId, number>>;
  /** Political capital a month. */
  pc?: number;
  /** Share added to what a fundraiser raises. */
  fundraise?: number;
  /** Share added to how far your campaigning carries, during a race. */
  campaign?: number;
  /** Share added to how fast people learn your name. */
  fame?: number;
  /** Added to your bills' chance with each member. */
  bill?: number;
  /** How much this job makes of the person's ties to a group of voters. */
  tie?: number;
  /** Share added to everyone else's effect. */
  amplify?: number;
  /** A temporary contract: how many months it runs. */
  term?: number;
  /** What stays with you for good when a temporary contract runs its course. */
  keeps?: SkillId;
}

export const ROLES: RoleDef[] = [
  { id: 'chief', category: 'manager', name: 'Chief of staff', note: 'Makes everyone else on your staff better at their job.', minRank: 1, amplify: 0.15, pc: 1 },
  { id: 'campaign', category: 'manager', name: 'Campaign manager', note: 'Runs the race so you can be the candidate. Everything you do on the trail carries further.', minRank: 0, campaign: 0.12, fundraise: 0.04 },
  { id: 'finance', category: 'manager', name: 'Finance director', note: 'Works the donor list every day. Much more out of every fundraiser.', minRank: 1, fundraise: 0.22 },
  { id: 'legislative', category: 'manager', name: 'Legislative director', note: 'Counts votes and knows what each member needs. Your bills start with more support.', minRank: 1, bill: 0.08, skills: { negotiation: 1 } },
  { id: 'press', category: 'manager', name: 'Press secretary', note: 'Gets your name in the paper and keeps it clean. People learn who you are faster.', minRank: 1, fame: 0.12, skills: { charisma: 0.5, looks: 0.5 } },
  { id: 'legal', category: 'advisor', name: 'Legal advisor', note: 'Reads everything before you sign it. Lifts your legal knowledge.', minRank: 1, skills: { legal: 1, negotiation: 0.3 } },
  { id: 'economic', category: 'advisor', name: 'Economic advisor', note: 'Knows what a tax change does before you try it. Lifts your economic knowledge.', minRank: 1, skills: { economic: 1, intelligence: 0.3 } },
  { id: 'social', category: 'advisor', name: 'Social advisor', note: 'Knows the schools, clinics and shelters from the inside. Lifts your social knowledge.', minRank: 1, skills: { social: 1, charisma: 0.3 } },
  { id: 'policy', category: 'advisor', name: 'Policy advisor', note: 'Turns what you want into something that works. Lifts your intelligence, and their own people listen.', minRank: 1, tie: 1.3, skills: { intelligence: 1 } },
  { id: 'assistant', category: 'assistant', name: 'Personal assistant', note: 'Runs your diary and your books. More political capital every month, and more out of every fundraiser.', minRank: 0, pc: 2, fundraise: 0.08 },
  { id: 'liaison', category: 'assistant', name: 'Community liaison', note: 'Your face among the voters they come from. Whoever you hire brings their own people with them.', minRank: 0, tie: 2.2, skills: { charisma: 0.3 } },
  { id: 'speech', category: 'assistant', name: 'Speechwriter', note: 'Gives you the line people repeat. Lifts your oratory.', minRank: 1, skills: { oratory: 1, charisma: 0.3 } },
  { id: 'trainer', category: 'contract', name: 'Personal trainer and stylist', note: 'Three months of early mornings and better suits. Lifts your attractiveness while they are with you, and a little of it stays.', minRank: 0, term: 3, keeps: 'looks', skills: { looks: 1.2 } },
  { id: 'coach', category: 'contract', name: 'Speech coach', note: 'Three months of rehearsing in front of a camera. Lifts your oratory while they are with you, and a little of it stays.', minRank: 0, term: 3, keeps: 'oratory', skills: { oratory: 1.2 } },
];
export const roleDef = (id: RoleId) => ROLES.find((r) => r.id === id)!;

export const BANDS: { name: string; salary: number; power: number }[] = [
  { name: 'Junior', salary: 400, power: 1 },
  { name: 'Experienced', salary: 900, power: 1.6 },
  { name: 'Senior', salary: 2000, power: 2.3 },
];

const RANK_NAMES = ['council member', 'mayor or state senator', 'governor or U.S. senator', 'president'];
export const rankName = (rank: number) => RANK_NAMES[rank]!;
/** How big an office you hold: 0 council, 1 mayor or state senator, 2 governor or U.S. senator, 3 president. */
export function rankOf(state: GameState): number {
  const tier = tierOf(placeDef(state.placeId));
  return (tier === 'local' ? 0 : tier === 'state' ? 1 : 2) + (state.seat === 'mayor' ? 1 : 0);
}
/** How many people your office can carry. */
export const staffCap = (state: GameState) => [3, 6, 9, 12][rankOf(state)]!;

export const staffOf = (state: GameState): StaffState => state.staff ?? { hired: [], openings: [] };
/** The best person you have in a job, if any. */
export const staffer = (state: GameState, role: RoleId) => staffOf(state).hired.filter((s) => s.role === role).sort((a, b) => rawPower(b) - rawPower(a))[0];
export const staffById = (state: GameState, id: string) => staffOf(state).hired.find((s) => s.id === id);
export const openingById = (state: GameState, id: string) => staffOf(state).openings.find((o) => o.id === id);

/** How much one person brings on their own: the salary level and how good they turn out to be. */
export const rawPower = (s: Pick<Staffer, 'band' | 'quality'>) => BANDS[s.band]!.power * (0.55 + 0.15 * s.quality);

/** A second person in the same job adds less than the first, a third less again. */
const SHARE = [1, 0.6, 0.35, 0.2];
/** What part of someone's work counts, given who else does the same job. A newcomer is ranked as if hired. */
export function share(state: GameState, s: Pick<Staffer, 'id' | 'role' | 'band' | 'quality'>): number {
  const same = staffOf(state).hired.filter((x) => x.role === s.role && x.id !== s.id);
  const ahead = same.filter((x) => rawPower(x) > rawPower(s) || (rawPower(x) === rawPower(s) && x.id < s.id)).length;
  return SHARE[ahead] ?? 0.1;
}
/** What chiefs of staff add to everyone else. */
function boost(state: GameState): number {
  let b = 1;
  for (const c of staffOf(state).hired) if (c.role === 'chief') b += roleDef('chief').amplify! * rawPower(c) * share(state, c);
  return b;
}
/** How much one person brings once the others, and your chief of staff, are taken into account. */
export const power = (state: GameState, s: Pick<Staffer, 'id' | 'band' | 'quality' | 'role'>) => rawPower(s) * share(state, s) * (s.role === 'chief' ? 1 : boost(state));

function total(state: GameState, of: (r: RoleDef) => number | undefined): number {
  let t = 0;
  for (const s of staffOf(state).hired) {
    const w = of(roleDef(s.role));
    if (w) t += w * power(state, s);
  }
  return t;
}

/** What your staff add to one of your skills. */
/** Skill points one unit of a person's work is worth, on the 1 to 20 scale. */
export const SKILL_POINTS = 2;
export const staffSkill = (state: GameState, id: SkillId): number => (state.staff?.hired.length ? SKILL_POINTS * total(state, (r) => r.skills?.[id]) : 0);
export const staffPc = (state: GameState) => total(state, (r) => r.pc);
export const staffFundraise = (state: GameState) => total(state, (r) => r.fundraise);
export const staffCampaign = (state: GameState) => (state.race ? total(state, (r) => r.campaign) : 0);
export const staffFame = (state: GameState) => total(state, (r) => r.fame);
export const staffBill = (state: GameState) => total(state, (r) => r.bill);

const TIE_POINTS = 1.2;
const TIE_CAP = 7;
/** Approval points your staff's own standing adds among each group of voters. */
export function staffTies(state: GameState): Partial<Record<GroupId, number>> {
  const out: Partial<Record<GroupId, number>> = {};
  for (const s of staffOf(state).hired) {
    if (!s.ties) continue;
    out[s.ties] = Math.min(TIE_CAP, (out[s.ties] ?? 0) + TIE_POINTS * (roleDef(s.role).tie ?? 1) * power(state, s));
  }
  return out;
}
export const tiePoints = (state: GameState, s: Staffer) => (s.ties ? TIE_POINTS * (roleDef(s.role).tie ?? 1) * power(state, s) : 0);

/** Before you hire, a résumé only tells you roughly how good someone is. */
export function qualityRange(s: Staffer): [number, number] {
  const up = s.id.charCodeAt(s.id.length - 1) % 2 === 0;
  return [Math.max(1, s.quality - (up ? 0 : 1)), Math.min(5, s.quality + (up ? 1 : 0))];
}

const SKILL_ORDER: SkillId[] = ['charisma', 'oratory', 'looks', 'intelligence', 'negotiation', 'legal', 'social', 'economic'];
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** What a colleague is known for: everyone you serve with is good at something, a few are exceptional. */
export function talentOf(m: { id: string; name: string }): { skill: SkillId; level: number } {
  const h = hash(m.name + m.id);
  const roll = (h >>> 8) % 20;
  const tier = roll >= 18 ? 4 : roll >= 14 ? 3 : roll >= 9 ? 2 : roll >= 4 ? 1 : 0;
  // 10 to 19 on the scale of your own skills; one colleague in twenty is a 20.
  return { skill: SKILL_ORDER[h % SKILL_ORDER.length]!, level: roll === 19 ? 20 : 10 + 2 * tier + ((h >>> 16) % 2) };
}
/** The jobs a person with this strength could do for you. */
export const rolesFor = (skill: SkillId): RoleId[] => {
  const main = ROLES.filter((r) => !r.term && (r.skills?.[skill] ?? 0) >= 1).map((r) => r.id);
  const extra: Partial<Record<SkillId, RoleId[]>> = { charisma: ['press', 'liaison'], looks: ['press'], negotiation: ['chief'], intelligence: ['chief'], oratory: ['campaign'], economic: ['finance'] };
  return [...new Set([...main, ...(extra[skill] ?? []), 'assistant' as RoleId])];
};
/** How good a former colleague would be in a job, in stars. */
export const contactQuality = (c: Contact) => Math.max(1, Math.min(5, Math.round(c.level / 4)));
/** They come if you got on, and the better they are the more they expect to be paid. */
export const contactBand = (c: Contact): Band => (c.level >= 18 ? 2 : c.level >= 14 ? 1 : 0);
export const CONTACT_REL = 10;

export { GROUP_IDS };
