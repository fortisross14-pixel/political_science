// Opening jobs, hiring, payroll and letting people go.
import { GROUPS, GROUP_IDS } from '../world/groups';
import { formatDay, ymd } from './calendar';
import type { PlaceDef } from '../world/types';
import { fundsLabel, fundsScale, gain, message, placeOf, syncApproval } from './core';
import { makeRng, pick, type Rng } from './rng';
import { raiseSkill, shown, SKILLS, skillName, taughtGain, type SkillId } from './skills';
import { bodyName } from '../world/places';
import { BANDS, SKILL_POINTS, CONTACT_REL, contactBand, contactQuality, openingById, power, rankName, rankOf, roleDef, rolesFor, staffById, staffCap, staffOf, staffPc, talentOf, tiePoints, type Band, type Contact, type Opening, type RoleId, type Staffer } from './staff';
import type { GameState } from './types';

const PEOPLE: [string, 'woman' | 'man'][] = [
  ['Elena Marsh', 'woman'], ['Darius Cole', 'man'], ['Hannah Liu', 'woman'], ['Owen Brady', 'man'], ['Sofia Reyes', 'woman'], ['Malik Turner', 'man'],
  ['Grace Whitfield', 'woman'], ['Peter Novak', 'man'], ['Aisha Rahman', 'woman'], ['Caleb Stone', 'man'], ['Ruth Okafor', 'woman'], ['Daniel Feng', 'man'],
  ['Megan Doyle', 'woman'], ['Luis Herrera', 'man'], ['Naomi Fields', 'woman'], ['Sean Gallagher', 'man'], ['Yuki Tanaka', 'woman'], ['Isaac Brooks', 'man'],
  ['Claire Dubois', 'woman'], ['Omar Saleh', 'man'], ['Tessa Lindqvist', 'woman'], ['Jerome Banks', 'man'], ['Anita Kapoor', 'woman'], ['Eli Rosen', 'man'],
  ['Monique Baptiste', 'woman'], ['Travis Hale', 'man'], ['Lena Petrova', 'woman'], ['Hector Ibarra', 'man'], ['Joy Adeyemi', 'woman'], ['Nolan Pierce', 'man'],
];

/**
 * What the same job pays in a bigger office: a state capitol pays 30 times a town hall, Washington 600 times.
 * War chests grow much faster than that (200 and 20,000 times), so a team that would break a mayor is small change to a president.
 */
export const payScale = (place: PlaceDef): number => (place.level === 'nation' ? 600 : place.level === 'state' ? 30 : 1);
/** What a salary comes to in the units your war chest is counted in. */
export const salaryUnits = (state: GameState, s: Pick<Staffer, 'salary'>) => (s.salary * payScale(placeOf(state))) / fundsScale(state);
export const salaryLabel = (state: GameState, s: Pick<Staffer, 'salary'>) => fundsLabel(state, salaryUnits(state, s));
export const payroll = (state: GameState) => staffOf(state).hired.reduce((a, s) => a + salaryUnits(state, s), 0);

const pct = (x: number) => `${Math.round(x * 100)}%`;
const one = (x: number) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '');

/** What a person brings, or would bring, in plain lines. */
export function benefits(state: GameState, s: Staffer, quality = s.quality): string[] {
  const r = roleDef(s.role);
  const p = power(state, { ...s, quality });
  const out: string[] = [];
  for (const k of SKILLS) if (r.skills?.[k.id]) out.push(`+${one(SKILL_POINTS * r.skills[k.id]! * p)} ${skillName(k.id as SkillId)}`);
  if (r.pc) out.push(`+${one(r.pc * p)} political capital a month`);
  if (r.fundraise) out.push(`Fundraisers raise ${pct(r.fundraise * p)} more`);
  if (r.campaign) out.push(`Campaigning carries ${pct(r.campaign * p)} further`);
  if (r.fame) out.push(`Your name spreads ${pct(r.fame * p)} faster`);
  if (r.bill) out.push(`Your bills start about ${Math.round(r.bill * p * 32)} points likelier with each member`);
  if (r.amplify) out.push(`Everyone else on staff does ${pct(r.amplify * p)} more`);
  if (s.ties) out.push(`+${one(tiePoints(state, { ...s, quality }))} approval among ${GROUPS[s.ties].name.toLowerCase()}`);
  return out;
}

export function openError(state: GameState, role: RoleId): string | undefined {
  const r = roleDef(role);
  if (rankOf(state) < r.minRank) return `Open to a ${rankName(r.minRank)} and above`;
  const st = staffOf(state);
  if (st.hired.length + st.openings.length >= staffCap(state)) return `Your office has room for ${staffCap(state)} positions`;
  if (state.gameOver) return 'Not now';
  return undefined;
}

/** Create a position at a salary level. Résumés take a few days. You can have several of the same job. */
export function openJob(prev: GameState, role: RoleId, band: Band): GameState {
  if (openError(prev, role)) return prev;
  const state = structuredClone(prev);
  const rng = makeRng(state.seed);
  const ready = state.day + 4 + Math.floor(rng.next() * 4);
  (state.staff ??= { hired: [], openings: [] }).openings.push({ id: `o${state.nextUid++}`, role, band, posted: state.day, ready, until: ready + 45, candidates: [] });
  state.seed = rng.seed();
  return state;
}

export function closeJob(prev: GameState, openingId: string): GameState {
  if (!openingById(prev, openingId)) return prev;
  const state = structuredClone(prev);
  state.staff!.openings = state.staff!.openings.filter((o) => o.id !== openingId);
  return state;
}

function applicants(state: GameState, o: Opening, rng: Rng): Staffer[] {
  const used = new Set(staffOf(state).hired.map((s) => s.name));
  for (const x of staffOf(state).openings) for (const c of x.candidates) used.add(c.name);
  const r = roleDef(o.role);
  return [0, 1, 2].map(() => {
    const free = PEOPLE.filter((p) => !used.has(p[0]));
    const [name, gender] = pick(rng, free.length ? free : PEOPLE);
    used.add(name);
    const quality = Math.max(1, Math.min(5, Math.round(1.3 + rng.next() * 2.6 + o.band * 0.6)));
    const salary = Math.round((BANDS[o.band]!.salary * (0.75 + 0.07 * quality + rng.next() * 0.2)) / 10) * 10;
    const ties = r.tie || rng.next() < 0.45 ? pick(rng, GROUP_IDS) : undefined;
    const focus = o.role === 'campaign' ? pick(rng, ['field', 'money', 'press', 'digital'] as const) : undefined;
    return { id: `s${Math.floor(rng.next() * 1e9)}`, role: o.role, name, gender, quality, band: o.band, salary, ties, ...(focus ? { focus } : {}) };
  });
}

export function hireError(state: GameState, openingId: string, id: string): string | undefined {
  const c = openingById(state, openingId)?.candidates.find((x) => x.id === id);
  if (!c) return 'No longer available';
  if (state.stats.funds < salaryUnits(state, c)) return 'You cannot cover the first month';
  if (state.gameOver) return 'Not now';
  return undefined;
}

function join(state: GameState, c: Staffer, how: string) {
  const r = roleDef(c.role);
  const s: Staffer = { ...c, since: state.day, until: r.term ? state.day + r.term * 30 : undefined };
  state.staff!.hired.push(s);
  gain(state, { funds: -salaryUnits(state, s) });
  syncApproval(state);
  message(state, {
    title: `Hired: ${s.name}`, kind: 'result',
    line: `Your new ${r.name.toLowerCase()}, at ${salaryLabel(state, s)} a month${s.until ? ` until ${formatDay(s.until, false)}` : ''}.`,
    body: `${'★'.repeat(s.quality)}${'☆'.repeat(5 - s.quality)} — ${how}.\n\n${benefits(state, s).join('\n')}`,
  });
}

/** Hire an applicant. The first month is paid on the spot; after that, on the 1st. */
export function hire(prev: GameState, openingId: string, id: string): GameState {
  if (hireError(prev, openingId, id)) return prev;
  const state = structuredClone(prev);
  const st = state.staff!;
  const c = st.openings.find((o) => o.id === openingId)!.candidates.find((x) => x.id === id)!;
  st.openings = st.openings.filter((o) => o.id !== openingId);
  join(state, c, c.quality >= 4 ? 'better than the résumé suggested' : c.quality <= 2 ? 'the résumé flattered them' : 'about what you expected');
  return state;
}

/** Let someone go. They are owed a month's pay. */
export function dismiss(prev: GameState, id: string): GameState {
  const s = staffById(prev, id);
  if (!s || prev.gameOver) return prev;
  const state = structuredClone(prev);
  gain(state, { funds: -Math.min(state.stats.funds, salaryUnits(state, s)) });
  state.staff!.hired = state.staff!.hired.filter((x) => x.id !== id);
  syncApproval(state);
  message(state, { title: `${s.name} has left your staff`, line: `You paid a month's severance to your ${roleDef(s.role).name.toLowerCase()}.`, kind: 'info' });
  return state;
}

/** What a temporary contract leaves behind for good: a point for a beginner in one of your strengths, less for anyone else. */
export const keepGain = (state: GameState, id: SkillId) => taughtGain(state, id, 1);

// ---------- people you served with ----------

/** When you leave an office, the people you served with stay in your address book. */
export function rememberColleagues(state: GameState) {
  const place = placeOf(state);
  const from = place.level === 'nation' ? 'Congress' : `the ${place.name} ${bodyName(place)}`;
  const known = new Set((state.contacts ?? []).map((c) => c.name));
  for (const m of state.members) {
    if (known.has(m.name)) continue;
    const t = talentOf(m);
    (state.contacts ??= []).push({ id: `c${state.nextUid++}`, name: m.name, skill: t.skill, level: t.level, rel: m.rel, from, day: state.day });
  }
}

/** What a former colleague would be paid in a job: a known quantity asks the going rate for how good they are. */
export function contactOffer(c: Contact, role: RoleId): Staffer {
  const band = contactBand(c);
  const quality = contactQuality(c);
  return { id: `s${c.id}`, role, name: c.name, quality, band, salary: Math.round((BANDS[band]!.salary * (0.85 + 0.07 * quality)) / 10) * 10, from: c.from };
}

export function inviteError(state: GameState, contactId: string, role: RoleId): string | undefined {
  const c = (state.contacts ?? []).find((x) => x.id === contactId);
  if (!c) return 'No longer available';
  if (c.rel < CONTACT_REL) return 'You were never close enough for them to drop everything';
  if (!rolesFor(c.skill).includes(role)) return 'Not a job they would be good at';
  const open = openError(state, role);
  if (open) return open;
  if (state.stats.funds < salaryUnits(state, contactOffer(c, role))) return 'You cannot cover the first month';
  return undefined;
}

/** Bring a former colleague onto your staff. No posting, no résumés: you know what you are getting. */
export function invite(prev: GameState, contactId: string, role: RoleId): GameState {
  if (inviteError(prev, contactId, role)) return prev;
  const state = structuredClone(prev);
  const c = state.contacts!.find((x) => x.id === contactId)!;
  state.contacts = state.contacts!.filter((x) => x.id !== contactId);
  state.staff ??= { hired: [], openings: [] };
  join(state, contactOffer(c, role), `you served together in ${c.from}, and you knew what you were getting`);
  return state;
}

/** Applications arrive, postings lapse, and on the 1st the payroll runs. Returns a reason to stop the clock, if any. */
export function tickStaff(state: GameState, rng: Rng): string | undefined {
  const st = state.staff;
  if (!st) return undefined;
  let stop: string | undefined;
  for (const o of st.openings) {
    if (o.ready <= state.day && !o.candidates.length) {
      o.candidates = applicants(state, o, rng);
      message(state, { title: `Applications are in: ${roleDef(o.role).name}`, line: `Three résumés came in. They are on the My team page until ${formatDay(o.until, false)}.`, kind: 'info' });
      stop = 'Job applications arrived';
    }
  }
  for (const o of st.openings) if (o.until <= state.day) message(state, { title: `Posting lapsed: ${roleDef(o.role).name}`, line: 'Nobody was hired, and the applicants have moved on. You can advertise the job again.', kind: 'info' });
  st.openings = st.openings.filter((o) => o.until > state.day);
  // Temporary contracts run out; a little of what they taught you stays.
  for (const s of st.hired.filter((x) => x.until !== undefined && x.until <= state.day)) {
    const r = roleDef(s.role);
    const kept = r.keeps ? raiseSkill(state, r.keeps, keepGain(state, r.keeps)) : undefined;
    st.hired = st.hired.filter((x) => x.id !== s.id);
    message(state, {
      title: `Contract finished: ${s.name}`, kind: 'result',
      line: `Your ${r.name.toLowerCase()} has done their ${r.term} months.`,
      impact: kept && shown(kept.after) > shown(kept.before) ? [{ label: skillName(r.keeps!), before: `${shown(kept.before)}`, after: `${shown(kept.after)}`, tone: 'up' }] : undefined,
    });
  }
  if (ymd(state.day).d !== 1 || !st.hired.length) return stop;
  const left: Staffer[] = [];
  const late: string[] = [];
  let paid = 0;
  for (const s of st.hired) {
    const cost = salaryUnits(state, s);
    if (state.stats.funds >= cost) {
      gain(state, { funds: -cost });
      paid += cost;
      s.owed = undefined;
      left.push(s);
    } else if (!s.owed) {
      // One missed month is forgiven; a second is not.
      s.owed = 1;
      left.push(s);
      late.push(s.name);
    } else message(state, { title: `${s.name} quit`, line: `Two months without pay. Your ${roleDef(s.role).name.toLowerCase()} has gone.`, kind: 'info' });
  }
  const quit = left.length < st.hired.length;
  st.hired = left;
  gain(state, { pc: staffPc(state) });
  if (late.length) message(state, { title: 'You missed payroll', line: `${late.join(', ')} went unpaid this month. They will stay for now; miss the next one and they leave.`, kind: 'info' });
  if (quit) syncApproval(state);
  if (quit || late.length) stop = 'You could not make payroll';
  if (paid) message(state, { title: 'Payroll', line: `${fundsLabel(state, paid)} to your staff of ${left.length} this month.`, kind: 'summary' });
  return stop;
}
