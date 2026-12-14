// The finer measures of a town or city: programs you switch on, contracts you negotiate,
// facilities you open district by district, and things you build. Each is a policy dial like
// the ones in levers.ts, so proposals, votes, decrees, requests and lobbying all apply to them.
//
// Money is $ per resident per year (`cost`, `rev`), or $ per resident one time (`capital`).
// For a facility both are per resident SERVED by one site. `ind` moves the indicators, `m` the
// area's finer scores, `stake` is what organized interests make of it, `local` is how the
// district that gets it feels about having it nearby.
import type { AreaId, DesignDim, DesignItem, Lever, Option } from './types';

type Pos = { econ?: number; soc?: number };
/** An option's effects; the label is filled in. */
type Fx = Omit<Option, 'label'> & { label?: string };
type Extra = Partial<Lever> & { pos?: Pos };

/** The "no" side of a program sits mildly on the other side of the argument. */
const off = (pos?: Pos): Option => ({ label: 'No', econ: pos?.econ !== undefined ? -0.5 * pos.econ : undefined, soc: pos?.soc !== undefined ? -0.5 * pos.soc : undefined });

export const prog = (id: string, area: AreaId, name: string, line: string, on: Fx, x: Extra = {}): Lever => {
  const { pos, ...rest } = x;
  return { id, area, name, line, kind: 'program', options: [off(pos), { ...on, label: on.label ?? 'Yes', econ: pos?.econ, soc: pos?.soc }], def: 0, ...rest };
};
/** What the levels of an initiative are called when nothing more exact is given. */
export const DEFAULT_SCOPE = ['A pilot', 'Where the need is greatest', 'Most of it', 'All of it'];
/**
 * An initiative: decided district by district, at a level of scope. `on` is what it does at
 * full scope everywhere. Setting it up costs `capital` once and takes `months`.
 */
export const zoned = (id: string, area: AreaId, name: string, line: string, on: Fx, x: Extra = {}): Lever => ({
  ...prog(id, area, name, line, on, x), kind: 'initiative', zoned: true, scope: x.scope ?? DEFAULT_SCOPE,
  capital: x.capital ?? Math.max(2, Math.round(0.5 * Math.abs(on.cost ?? 4))), months: x.months ?? 3,
});
export const project = (id: string, area: AreaId, name: string, line: string, built: Fx, x: Extra & { capital: number; months: number }): Lever => {
  const { pos, ...rest } = x;
  return { id, area, name, line, kind: 'project', options: [{ label: 'Not built' }, { ...built, label: 'Built', econ: pos?.econ, soc: pos?.soc }], def: 0, ...rest };
};
/** Sites counted district by district. Option 1 describes one site at full reach. */
export const facility = (id: string, area: AreaId, name: string, line: string, site: Fx, x: Partial<Lever> & { per: number; capital: number; months: number }): Lever =>
  ({ id, area, name, line, kind: 'facility', zoned: true, options: [{ label: 'None' }, { ...site, label: 'One site' }], def: 0, ...x });
export const choice = (id: string, area: AreaId, name: string, line: string, options: Option[], def: number, x: Partial<Lever> = {}): Lever =>
  ({ id, area, name, line, kind: 'choice', options, def, ...x });

/**
 * A measure you design: `on` is what it does as first described (everywhere, at `ref`, with every
 * default). The dimensions say how a design differs; see designs.ts.
 */
export const designed = (id: string, area: AreaId, name: string, line: string, on: Fx, dims: DesignDim[], x: Extra = {}): Lever => ({ ...prog(id, area, name, line, on, x), design: { dims } });

// ---------- the parts designs are made of ----------
export const WHERE = (by?: 'people' | 'business', line?: string): DesignDim => ({ id: 'where', name: 'Where', kind: 'where', by, line: line ?? 'Every district, or only the ones you pick.' });
export const pick = (id: string, name: string, items: DesignItem[], def = 0, line?: string): DesignDim => ({ id, name, kind: 'pick', items, def, line });
export const multi = (id: string, name: string, items: DesignItem[], def?: number[], line?: string): DesignDim => ({ id, name, kind: 'multi', items, def, line });
export const level = (id: string, name: string, min: number, max: number, step: number, ref: number, unit: string, line?: string, def?: number): DesignDim => ({ id, name, kind: 'level', min, max, step, ref, unit, line, def });
/** Who does the work. */
export const RUN_BY = (extra: DesignItem[] = []): DesignDim => pick('runBy', 'Who runs it', [
  { label: 'City staff', note: 'Our own people: steady, on the payroll, the union is pleased.', add: { stake: { cityWorkers: 1 } } },
  { label: 'A contractor', note: 'Cheaper and quicker to start. It does a little less, and the union notices.', c: 0.8, e: 0.88, k: 0.7, econ: 0.25, add: { stake: { cityWorkers: -1.5 } } },
  { label: 'Local nonprofits', note: 'Trusted on the street, uneven in the paperwork.', c: 0.85, e: 0.95, econ: -0.15, add: { ind: { cohesion: 0.5 }, stake: { charities: 2 } } },
  ...extra,
]);
/** How well it is resourced. */
export const RIGOR = (name = 'How thorough'): DesignDim => pick('rigor', name, [
  { label: 'Light', note: 'The minimum that counts. Cheap, and few complaints.', e: 0.6, h: 0.5, c: 0.65 },
  { label: 'Standard', note: 'What most places do.' },
  { label: 'Thorough', note: 'It works better, costs more and bites harder.', e: 1.3, h: 1.6, c: 1.45 },
], 1);
/** What happens to whoever breaks the rule. */
export const PENALTY: DesignDim = pick('penalty', 'Penalties', [
  { label: 'None: a report only', note: 'Results are published. Nobody is fined.', e: 0.45, h: 0.3, soc: -0.1 },
  { label: 'Low fines', e: 0.8, h: 0.75 },
  { label: 'Moderate fines', note: 'Enough to change behaviour.' },
  { label: 'Steep fines', note: 'Fast compliance, loud complaints, some go to court.', e: 1.15, h: 1.6, r: 1.4, add: { rev: 1 } },
], 2);

/** A labor contract: hold the line, the going rate, or a generous deal. */
export const contract = (id: string, area: AreaId, name: string, line: string, lobby: string, low: Fx, high: Fx, hint: string): Lever =>
  choice(id, area, name, line, [
    { label: 'Hold the line', note: 'No raise this round. The union will remember.', econ: 0.6, ...low, stake: { [lobby]: -5, ...low.stake } },
    { label: 'The going rate', econ: 0 },
    { label: 'A generous deal', note: 'Raises and better conditions. Morale and service improve.', econ: -0.5, ...high, stake: { [lobby]: 5, ...high.stake } },
  ], 1, { purse: true, hint });

export const MEASURES: Lever[] = [
  // ---------- taxes & fees ----------
  prog('seniorFreeze', 'taxes', 'Property tax freeze for seniors', 'Homeowners over 65 never see their bill rise.',
    { cost: 14, appeal: { seniors: 3.5, young: -0.6 }, stake: { seniorsCouncil: 5 } }, { pos: { econ: 0.3 }, purse: true }),
  designed('hotelTax', 'taxes', 'Hotel and visitor tax', 'A tax on rooms, paid by people who do not vote here.',
    { rev: 12, ind: { economy: -0.6 }, m: { downtown: -2 }, appeal: { business: -1 }, stake: { hospitality: -4 }, local: -0.4 }, [
      WHERE('business', 'Only districts with hotels and rentals raise much. Those taxed feel it most.'),
      level('rate', 'Rate', 0.5, 8, 0.5, 3, '%', 'On the price of each night.'),
      multi('stays', 'What is taxed', [
        { label: 'Hotels', w: 3 },
        { label: 'Short-term rentals', w: 1.5, note: 'Also cools the conversion of homes into holiday lets.', add: { set: { demand: -0.05 }, appeal: { renters: 0.4 }, stake: { landlords: -1.5, tenants: 1 } } },
        { label: 'Bed and breakfasts', w: 0.6, h: 1.4, note: 'Small family places, and loud about it.' },
        { label: 'Campgrounds and RV parks', w: 0.4 },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  prog('impactFees', 'taxes', 'Developer impact fees', 'Builders pay for the roads and schools their projects need.',
    { rev: 16, set: { build: -0.3 }, appeal: { business: -1.2, owners: 0.6 }, stake: { builders: -5, neighbors: 2 } },
    { pos: { econ: -0.5 }, purse: true, hint: 'Money now, and a little less building later.' }),
  prog('commuterTax', 'taxes', 'Commuter tax', 'People who work here and live elsewhere pay a share.',
    { rev: 30, ind: { economy: -1.5 }, set: { demand: -0.2 }, m: { jobs: -4 }, appeal: { business: -2, workers: 0.5 }, stake: { chamber: -4 } },
    { pos: { econ: -0.6 }, purse: true, minPop: 100000 }),

  // ---------- public safety ----------
  zoned('footPatrols', 'safety', 'Foot patrols', 'Officers walking a beat instead of driving through.',
    { cost: 14, ind: { safety: 2, cohesion: 1 }, m: { street: 5, policeTrust: 2 }, appeal: { seniors: 0.8, business: 0.6 }, stake: { police: 1, neighbors: 2 }, local: 1.5 }, { pos: { soc: 0.2 } }),
  zoned('streetLights', 'safety', 'Brighter street lighting', 'New lamps on dark blocks.',
    { cost: 4, ind: { safety: 1, roads: 0.5 }, m: { street: 3 }, appeal: { seniors: 0.6 }, stake: { neighbors: 1 }, local: 1 }),
  zoned('violenceInt', 'safety', 'Violence interrupters', 'Trusted locals who talk feuds down before someone shoots.',
    { cost: 9, ind: { safety: 1.5, cohesion: 1.5 }, m: { street: 3, policeTrust: 1 }, stake: { charities: 2, police: -1 }, local: 0.5 }, { pos: { soc: -0.6 } }),
  designed('bodyCams', 'safety', 'Body cameras', 'Officers record their stops.',
    { cost: 5, ind: { trust: 1.5 }, m: { policeTrust: 6 }, appeal: { young: 0.8 }, stake: { police: -2 } }, [
      level('share', 'Who wears one', 25, 100, 25, 100, '% of officers', 'Patrol first; detectives and desk officers last.'),
      WHERE(),
      pick('kit', 'Equipment', [
        { label: 'Basic cameras', note: 'Officers switch them on. Some forget.', e: 0.7, c: 0.6, k: 0.6 },
        { label: 'Standard', note: 'Start recording when the siren or the holster does.' },
        { label: 'Always-on, auto-upload', note: 'Nothing goes missing. Storage is not cheap.', e: 1.25, c: 1.6, k: 1.4, add: { stake: { police: -1 } } },
      ], 1),
      pick('footage', 'Who sees the footage', [
        { label: 'Kept internal', note: 'Used for complaints and training. The public takes it on trust.', e: 0.55, add: { stake: { police: 1.5 } }, soc: 0.2 },
        { label: 'Released on request', note: 'Families and reporters can ask for a clip.' },
        { label: 'Published on social media', note: 'Every use of force posted within a week. Trust rises; so do arguments.', e: 1.3, add: { ind: { trust: 0.6, cohesion: -0.3 }, stake: { police: -2 }, appeal: { young: 0.5, seniors: -0.4 } }, soc: -0.2 },
        { label: 'A weekly TV and stream slot', note: 'An hour with the chief and the tape: good work and bad.', e: 1.2, c: 1.15, add: { cost: 1, ind: { cohesion: 0.5 }, stake: { police: -1 }, appeal: { seniors: 0.4 } } },
      ], 1),
    ], { pos: { soc: -0.4 }, capital: 6, months: 2 }),
  prog('crisisTeams', 'safety', 'Mental health crisis teams', 'Clinicians answer some 911 calls instead of police.',
    { cost: 11, ind: { safety: 0.8, health: 1.5 }, m: { response: 3, policeTrust: 3, mental: 4 }, stake: { hospital: 1, police: -1 } }, { pos: { soc: -0.5 } }),
  prog('speedCameras', 'safety', 'Speed cameras', 'Automatic tickets near schools and on fast roads.',
    { rev: 9, ind: { safety: 0.8, trust: -1.5 }, m: { street: 1, traffic: 1 }, appeal: { workers: -1.2, middle: -0.6 } }, { pos: { soc: 0.3 } }),
  contract('policeContract', 'safety', 'Police contract', 'Pay and conditions for officers.', 'police',
    { cost: -12, ind: { safety: -1.5 }, m: { response: -3 } }, { cost: 16, ind: { safety: 1.2 }, m: { response: 3 } },
    'Officers who feel cheated answer slower and leave for the next town.'),
  facility('fireStation', 'safety', 'Fire stations', 'Engines and ambulances close to every block.',
    { cost: 60, ind: { safety: 3, health: 2 }, m: { response: 16 }, appeal: { seniors: 1 }, stake: { fire: 3 }, local: 2 }, { per: 20000, capital: 500, months: 14 }),

  // ---------- health ----------
  facility('clinic', 'health', 'Neighborhood clinics', 'A doctor you can walk to.',
    { cost: 38, ind: { health: 5, safetyNet: 1.5 }, m: { access: 16 }, appeal: { workers: 1.5, seniors: 1 }, stake: { hospital: -1, charities: 2, cityWorkers: 1 }, local: 2 }, { per: 15000, capital: 260, months: 9 }),
  zoned('mobileClinic', 'health', 'Mobile health van', 'A clinic on wheels, a different corner each day.',
    { cost: 5, ind: { health: 1.2 }, m: { access: 5 }, appeal: { workers: 0.8 }, local: 0.8 }),
  prog('schoolNurses', 'health', 'A nurse in every school', 'Full-time nurses, not one shared between buildings.',
    { cost: 7, ind: { health: 1, schools: 0.8 }, m: { prevention: 4 }, stake: { parents: 2, teachers: 1 } }),
  prog('mentalHealth', 'health', 'Mental health counselors', 'Walk-in counseling without a three-month wait.',
    { cost: 12, ind: { health: 2, safety: 0.5 }, m: { mental: 9 }, stake: { hospital: 1, charities: 1 } }, { pos: { econ: -0.4 } }),
  prog('seniorWellness', 'health', 'Senior wellness visits', 'Nurses check on people who live alone.',
    { cost: 6, ind: { health: 1.2 }, m: { prevention: 3, seniorCare: 5 }, appeal: { seniors: 2 }, stake: { seniorsCouncil: 3 } }),
  prog('ambulance', 'health', 'A second ambulance crew', 'Shorter waits when two calls come at once.',
    { cost: 13, ind: { health: 1.5, safety: 0.5 }, m: { response: 6, access: 2 }, appeal: { seniors: 1.2 }, stake: { fire: 2 } }),
  prog('screening', 'health', 'Vaccination and screening drives', 'Free shots and check-ups at schools and churches.',
    { cost: 4, ind: { health: 1 }, m: { prevention: 7 }, stake: { charities: 1 } }),
  choice('hospitalDeal', 'health', 'Who runs the clinics', 'Public staff, or a private health system under contract.', [
    { label: 'City-run network', note: 'More clinics and longer hours, on the public payroll.', econ: -0.7, cost: 20, ind: { health: 2.5 }, m: { access: 6 }, stake: { hospital: -4, cityWorkers: 2 } },
    { label: 'As it is', econ: 0 },
    { label: 'Contract it out', note: 'A private system pays to run them. Fewer free appointments.', econ: 0.7, rev: 14, ind: { health: -1 }, m: { access: -4 }, appeal: { workers: -1 }, stake: { hospital: 5, cityWorkers: -3 } },
  ], 1),

  // ---------- social ----------
  zoned('foodPantry', 'social', 'Food pantry support', 'City money and space for neighborhood pantries.',
    { cost: 5, ind: { safetyNet: 2 }, m: { food: 8 }, appeal: { workers: 1 }, stake: { charities: 3 }, local: 0.8 }),
  prog('schoolMeals', 'social', 'Free school meals', 'Breakfast and lunch for every child, no forms.',
    { cost: 15, ind: { safetyNet: 2, schools: 1, health: 0.5 }, m: { food: 7 }, appeal: { workers: 2, middle: 0.5 }, stake: { parents: 3, teachers: 1 } }, { pos: { econ: -0.6 } }),
  prog('childcare', 'social', 'Child care subsidies', 'Help with the bill that keeps parents out of work.',
    { cost: 26, ind: { safetyNet: 2.5, economy: 1 }, m: { childcare: 12 }, appeal: { workers: 2.5, young: 1 }, stake: { parents: 3, chamber: 1 } }, { pos: { econ: -0.7 } }),
  facility('seniorCenter', 'social', 'Senior centers', 'Meals, company and a ride to the doctor.',
    { cost: 22, ind: { safetyNet: 2, health: 1, parks: 1 }, m: { seniorCare: 14 }, appeal: { seniors: 3 }, stake: { seniorsCouncil: 4 }, local: 1.5 }, { per: 25000, capital: 150, months: 8 }),
  prog('rentRelief', 'social', 'Emergency rent relief', 'One month paid, once, to stop an eviction.',
    { cost: 12, ind: { safetyNet: 2 }, set: { homeless: -3 }, appeal: { workers: 1.5 }, stake: { tenants: 3, landlords: 1 } }, { pos: { econ: -0.5 } }),
  prog('jobTraining', 'social', 'Job training center', 'Free courses for trades the local firms are hiring for.',
    { cost: 10, ind: { economy: 1.2, safetyNet: 1.5 }, m: { jobs: 4 }, appeal: { workers: 1, young: 1 }, stake: { chamber: 2 } }),
  prog('newcomers', 'social', 'Newcomers office', 'One desk that helps new arrivals with papers, school and work.',
    { cost: 3, ind: { cohesion: 1.5, safetyNet: 0.5 }, m: { fairness: 3 }, appeal: { seniors: -0.5, young: 0.6 }, stake: { charities: 2 } }, { pos: { soc: -0.7 } }),

  // ---------- housing ----------
  designed('rentalInspection', 'housing', 'Rental inspections', 'Rented homes checked for heat, mold and wiring.',
    { cost: 4, ind: { health: 0.8, safetyNet: 0.8 }, m: { homeQuality: 8 }, appeal: { renters: 1.5, business: -0.8 }, stake: { tenants: 3, landlords: -3 } }, [
      pick('runBy', 'Who inspects', [
        { label: 'Our own inspectors', note: 'A team on the payroll. Consistent, and slow to hire.', k: 1, add: { stake: { cityWorkers: 1 } } },
        { label: 'An outside firm', note: 'Up and running in weeks. Landlords say it is a money machine.', c: 0.85, e: 0.85, k: 0.4, econ: 0.2 },
        { label: 'Landlords certify themselves', note: 'A form and a spot check. Cheap, and toothless.', c: 0.3, e: 0.35, h: 0.3, econ: 0.4 },
      ]),
      RIGOR('Scrutiny'),
      PENALTY,
      multi('homes', 'Which homes', [
        { label: 'Apartment buildings', w: 2 },
        { label: 'Rented houses', w: 1.2, h: 1.3, note: 'Small landlords: a retired couple renting out a house.' },
        { label: 'Short-term rentals', w: 0.4 },
      ], [0, 1]),
      WHERE(),
    ], { pos: { econ: -0.4 }, capital: 3, months: 3 }),
  prog('downPayment', 'housing', 'First-home help', 'A loan toward the down payment for local first-time buyers.',
    { cost: 14, set: { demand: 0.25 }, ind: { cohesion: 1 }, appeal: { young: 1.5, workers: 1, middle: 0.5 }, stake: { builders: 1 } },
    { pos: { econ: -0.3 }, hint: 'More buyers chase the same homes unless more get built.' }),
  prog('adu', 'housing', 'Backyard cottages', 'Homeowners may add a small second home on their lot.',
    { set: { build: 0.5 }, appeal: { owners: -0.6, renters: 0.8, seniors: 0.4 }, stake: { builders: 2, neighbors: -2 } }, { pos: { econ: 0.2 } }),
  facility('shelter', 'housing', 'Homeless shelters', 'Beds, showers and a caseworker.',
    { cost: 14, set: { homeless: -5 }, ind: { safetyNet: 1.5 }, m: { shelter: 18 }, stake: { charities: 3, neighbors: -2 }, local: -2.5 }, { per: 60000, capital: 120, months: 8 }),
  project('publicHousing', 'housing', 'Public housing development', 'A few hundred homes the city owns and rents below market.',
    { cost: 10, ind: { safetyNet: 3, cohesion: 1 }, set: { homeless: -3 }, m: { shelter: 3, homeQuality: 3 }, appeal: { workers: 2.5, affluent: -1 }, stake: { tenants: 4, builders: 2, landlords: -2, neighbors: -2 } },
    { pos: { econ: -0.8 }, capital: 350, months: 24, minPop: 20000 }),
  prog('vacancyTax', 'housing', 'Empty-home tax', 'Owners pay for homes they leave empty.',
    { rev: 10, set: { demand: -0.2 }, appeal: { business: -1.2, renters: 1 }, stake: { landlords: -4, tenants: 2 } }, { pos: { econ: -0.6 }, minPop: 20000, purse: true }),
  zoned('homeRepair', 'housing', 'Home repair grants', 'Roofs and furnaces for owners who cannot afford them.',
    { cost: 9, ind: { cohesion: 1, safety: 0.5 }, m: { homeQuality: 6 }, appeal: { seniors: 1, middle: 0.8 }, local: 1.2 }),
  prog('tenantLawyers', 'housing', 'Lawyers for tenants', 'A lawyer for anyone facing eviction.',
    { cost: 6, ind: { safetyNet: 1.2 }, set: { homeless: -2 }, stake: { tenants: 4, landlords: -3 } }, { pos: { econ: -0.6 } }),

  // ---------- education ----------
  facility('elementary', 'education', 'Elementary schools', 'Small classes close to home.',
    { cost: 55, ind: { schools: 6 }, m: { elementary: 16 }, appeal: { middle: 1.5, workers: 1 }, stake: { teachers: 3, parents: 4 }, local: 2.5 }, { per: 6000, capital: 420, months: 18 }),
  facility('secondary', 'education', 'Middle and high schools', 'Labs, teams and a way to college.',
    { cost: 60, ind: { schools: 6 }, m: { secondary: 16 }, appeal: { middle: 1.5, workers: 1 }, stake: { teachers: 3, parents: 4 }, local: 2 }, { per: 16000, capital: 600, months: 24 }),
  project('cityCollege', 'education', 'Community college campus', 'Two-year degrees and trade certificates in town.',
    { cost: 28, ind: { schools: 2, economy: 2.5 }, set: { demand: 0.2 }, m: { college: 18, jobs: 3 }, appeal: { young: 2.5, workers: 1.5, business: 1 }, stake: { teachers: 2, chamber: 3 } },
    { capital: 500, months: 30, minPop: 30000 }),
  contract('teacherPay', 'education', 'Teachers contract', 'Pay, class sizes and prep time.', 'teachers',
    { cost: -22, ind: { schools: -2.5 }, m: { elementary: -3, secondary: -3 } }, { cost: 30, ind: { schools: 3 }, m: { elementary: 4, secondary: 4 }, stake: { parents: 2 } },
    'Good teachers follow the pay. So do the results, a year or two later.'),
  choice('charters', 'education', 'Charter schools', 'Publicly funded schools run outside the district.', [
    { label: 'None allowed', econ: -0.6, m: { charter: -8 }, stake: { teachers: 3 } },
    { label: 'A few', econ: 0.1 },
    { label: 'Open the door', note: 'Families get choices. District schools lose pupils and the money that follows them.', econ: 0.8, ind: { schools: 0.5 }, m: { charter: 10, elementary: -3, secondary: -3 }, appeal: { affluent: 1, middle: 0.5 }, stake: { teachers: -5, parents: 2, chamber: 1 } },
  ], 1),
  zoned('tutoring', 'education', 'Reading coaches', 'Tutors for children who are falling behind.',
    { cost: 8, ind: { schools: 2 }, m: { elementary: 7 }, stake: { teachers: 1, parents: 2 }, local: 1 }),
  prog('schoolRepairs', 'education', 'School building repairs', 'Roofs, boilers and bathrooms that work.',
    { cost: 14, ind: { schools: 1.5, health: 0.3 }, m: { elementary: 3, secondary: 3 }, stake: { parents: 2, cityWorkers: 1 } }),
  prog('advanced', 'education', 'Advanced and arts classes', 'Calculus, orchestra, robotics.',
    { cost: 6, ind: { schools: 1 }, m: { secondary: 6 }, appeal: { affluent: 1.2, middle: 0.8 }, stake: { parents: 2 } }),
  prog('careerFairs', 'education', 'Career fairs and apprenticeships', 'Local employers meet students before they graduate.',
    { cost: 4, ind: { economy: 0.8, schools: 0.5 }, m: { college: 6, jobs: 2 }, appeal: { young: 1, workers: 0.8 }, stake: { chamber: 2 } }),
  prog('scholarships', 'education', 'City scholarship grants', 'Tuition help for graduates who study close to home.',
    { cost: 12, ind: { schools: 1 }, set: { demand: 0.1 }, m: { college: 9 }, appeal: { workers: 1.5, young: 1.5, middle: 0.5 } }, { pos: { econ: -0.5 } }),

  // ---------- parks & culture ----------
  facility('park', 'parks', 'Neighborhood parks', 'Grass, a playground, somewhere to sit.',
    { cost: 14, ind: { parks: 5, environment: 1.5, health: 0.5 }, m: { green: 16 }, appeal: { affluent: 1, middle: 1, young: 0.8 }, stake: { neighbors: 3, greens: 2 }, local: 2.5 }, { per: 8000, capital: 90, months: 8 }),
  facility('library', 'parks', 'Branch libraries', 'Books, computers and a quiet table.',
    { cost: 22, ind: { parks: 2, schools: 1.5, cohesion: 1 }, m: { libraries: 18 }, appeal: { seniors: 1, middle: 0.8 }, stake: { arts: 2, parents: 2, cityWorkers: 1 }, local: 2 }, { per: 20000, capital: 160, months: 12 }),
  zoned('recPrograms', 'parks', 'Recreation programs', 'Pool hours, leagues, summer camp.',
    { cost: 7, ind: { parks: 1.8, safety: 0.5 }, m: { green: 5 }, appeal: { workers: 1, middle: 0.8 }, stake: { parents: 2 }, local: 1.2 }),
  prog('libraryHours', 'parks', 'Evening and Sunday library hours', 'Open when working people can come.',
    { cost: 4, ind: { parks: 0.8, schools: 0.4 }, m: { libraries: 7 }, stake: { cityWorkers: 1, parents: 1 } }),
  prog('festivals', 'parks', 'Festival season', 'Concerts, markets and a parade or two.',
    { cost: 5, ind: { parks: 1.5, economy: 0.8, cohesion: 1 }, m: { arts: 8, downtown: 3 }, appeal: { young: 1.2, seniors: -0.3 }, stake: { arts: 3, hospitality: 3 } }),
  zoned('publicArt', 'parks', 'Murals and public art', 'Local artists paint blank walls.',
    { cost: 2, ind: { parks: 0.6, cohesion: 0.6 }, m: { arts: 5 }, stake: { arts: 2 }, local: 0.6 }),
  project('trail', 'parks', 'Greenway trail', 'A walking and cycling path along the old rail line or the water.',
    { cost: 3, ind: { parks: 3, environment: 1.5, health: 0.5 }, set: { demand: 0.15 }, m: { green: 8 }, appeal: { affluent: 1.5, young: 1.5 }, stake: { greens: 3 } }, { capital: 110, months: 14 }),
  project('artsCenter', 'parks', 'Performing arts center', 'A real stage, and a reason to come downtown at night.',
    { cost: 9, ind: { parks: 3, economy: 1.5 }, set: { demand: 0.15 }, m: { arts: 16, downtown: 5 }, appeal: { affluent: 2, young: 1 }, stake: { arts: 5, hospitality: 2, chamber: 1 } }, { capital: 280, months: 24, minPop: 40000 }),
  project('arena', 'parks', 'Sports arena', 'A home for a team, built mostly with public money.',
    { cost: 12, rev: 8, ind: { economy: 2, parks: 2 }, m: { arts: 6, downtown: 8 }, appeal: { workers: 1.5, business: 2, affluent: -0.5 }, stake: { chamber: 4, hospitality: 4, neighbors: -2 } },
    { pos: { econ: 0.2 }, capital: 900, months: 30, minPop: 150000, hint: 'Fans love it. Economists say the jobs rarely repay the bonds.' }),

  // ---------- streets & utilities ----------
  zoned('paving', 'streets', 'Repaving blitz', 'Every street on the worst-roads list, this year.',
    { cost: 16, ind: { roads: 3 }, m: { pavement: 10 }, appeal: { middle: 0.8, business: 0.6 }, stake: { cityWorkers: 1, chamber: 1 }, local: 1.5 }),
  zoned('sidewalks', 'streets', 'Sidewalks and crossings', 'Curb ramps, crosswalks and missing sidewalks.',
    { cost: 7, ind: { roads: 1, safety: 0.6 }, m: { pavement: 3, traffic: 1 }, appeal: { seniors: 1, young: 0.6 }, stake: { neighbors: 2 }, local: 1.2 }),
  zoned('leadPipes', 'streets', 'Lead pipe replacement', 'Dig up the old service lines, block by block.',
    { cost: 12, ind: { health: 1.5, roads: 1, trust: 1 }, m: { water: 9, cleanWater: 6 }, appeal: { workers: 1 }, local: 1.5 }),
  prog('signals', 'streets', 'Smart traffic signals', 'Lights that react to the traffic in front of them.',
    { cost: 6, ind: { roads: 1.5, environment: 0.3 }, m: { traffic: 9 }, appeal: { business: 0.8, middle: 0.6 } }),
  prog('plows', 'streets', 'Extra plow crews', 'Side streets cleared the same morning.',
    { cost: 8, ind: { roads: 1.5, safety: 0.4 }, m: { pavement: 2, traffic: 4 }, appeal: { seniors: 1.2 }, stake: { cityWorkers: 2 } }, { tags: ['snow'] }),
  choice('parking', 'streets', 'Parking', 'What it costs to leave a car downtown.', [
    { label: 'Free everywhere', soc: 0.3, m: { traffic: -3, downtown: 1 }, appeal: { business: 0.8, seniors: 0.6 } },
    { label: 'Meters downtown', soc: 0, rev: 14 },
    { label: 'Priced by demand', note: 'Prices rise until a space is always free. Drivers hate it; buses and shops with foot traffic gain.', soc: -0.4, rev: 30, ind: { transit: 0.8, environment: 0.5 }, m: { traffic: 4 }, appeal: { business: -2, seniors: -1.2, middle: -1 }, stake: { chamber: -3 } },
  ], 1, { purse: true }),
  project('waterPlant', 'streets', 'Water plant upgrade', 'New filters and pumps for the next fifty years.',
    { cost: 6, ind: { roads: 3, health: 1.5, environment: 2 }, m: { water: 20, cleanWater: 10 }, stake: { cityWorkers: 2, greens: 2, chamber: 1 } }, { capital: 320, months: 24 }),
  project('bypass', 'streets', 'Road widening', 'Two more lanes on the road everyone sits on.',
    { cost: 4, ind: { roads: 3, economy: 1, environment: -2, transit: -1 }, set: { demand: 0.2 }, m: { traffic: 14 }, appeal: { business: 1.5, young: -1 }, stake: { chamber: 3, builders: 2, greens: -4, neighbors: -2 } },
    { pos: { soc: 0.5 }, capital: 260, months: 20, minPop: 20000, hint: 'Traffic eases for a few years. Then more people drive.' }),

  // ---------- transit ----------
  choice('fares', 'transit', 'Fares', 'What a ride costs.', [
    { label: 'Free', note: 'Nobody pays. Ridership jumps, and so does the bill.', econ: -0.9, cost: 26, ind: { transit: 3, safetyNet: 1.5, environment: 1 }, m: { bus: 2 }, appeal: { workers: 2, young: 2 }, stake: { riders: 5 } },
    { label: 'Low', econ: -0.4, cost: 9, ind: { transit: 1.2 }, stake: { riders: 2 } },
    { label: 'Standard', econ: 0 },
    { label: 'High', note: 'The riders who can least afford it pay more.', econ: 0.6, rev: 10, ind: { transit: -2, safetyNet: -1 }, appeal: { workers: -1.5, young: -1.5 }, stake: { riders: -4 } },
  ], 2, { purse: true }),
  zoned('busLine', 'transit', 'New bus line', 'A route where there was none.',
    { cost: 18, ind: { transit: 5, economy: 0.6, environment: 0.6 }, m: { bus: 14 }, appeal: { workers: 1, young: 1, seniors: 0.6 }, stake: { riders: 4, transitWorkers: 2 }, local: 2 }),
  prog('frequency', 'transit', 'Frequent service', 'A bus every ten minutes on the main routes.',
    { cost: 22, ind: { transit: 4, environment: 1 }, m: { bus: 12 }, appeal: { young: 1.5, workers: 1 }, stake: { riders: 4, transitWorkers: 3 } }, { minPop: 20000 }),
  prog('nightBus', 'transit', 'Night and weekend service', 'Buses for people who do not work nine to five.',
    { cost: 9, ind: { transit: 2, economy: 0.5 }, m: { bus: 6 }, appeal: { young: 1.5, workers: 1 }, stake: { riders: 2, hospitality: 2, transitWorkers: 1 } }),
  zoned('stationSecurity', 'transit', 'Station security', 'Guards and cameras at stops and stations.',
    { cost: 8, ind: { safety: 1, transit: 1 }, m: { stations: 14 }, appeal: { seniors: 1, middle: 0.8 }, stake: { riders: 2, police: 1 }, local: 1.5 }, { pos: { soc: 0.3 } }),
  zoned('stationCleaning', 'transit', 'Station cleaning crews', 'Stops and shelters cleaned every day.',
    { cost: 5, ind: { transit: 1 }, m: { stations: 9 }, stake: { riders: 2, transitWorkers: 2 }, local: 1 }),
  prog('paratransit', 'transit', 'Door-to-door rides', 'Vans for seniors and people with disabilities.',
    { cost: 7, ind: { transit: 1, safetyNet: 1 }, m: { seniorCare: 4, bus: 2 }, appeal: { seniors: 2 }, stake: { seniorsCouncil: 3, riders: 1 } }),
  zoned('bikeLanes', 'transit', 'Bike lanes', 'Protected lanes, painted and curbed, where people actually ride.',
    { cost: 4, ind: { transit: 2, environment: 1, health: 0.6 }, m: { bikes: 20 }, appeal: { young: 2, seniors: -0.8, business: -0.6 }, stake: { greens: 3, riders: 1, chamber: -1 }, local: 1.2 },
    { pos: { soc: -0.5 }, capital: 34, months: 8, scope: ['Only main streets', 'Main streets and connectors', 'Most streets', 'Most of the grid'], hint: 'Each lane takes parking or a traffic lane from somebody. Start where the riders already are.' }),
  zoned('bikeShare', 'transit', 'Bike share', 'Docks, bikes and an app: ride from one station, leave it at another.',
    { cost: 5, ind: { transit: 2.5, environment: 0.8, health: 0.5 }, m: { bikes: 14 }, appeal: { young: 2.5 }, stake: { greens: 2, riders: 2 }, local: 1 },
    { pos: { soc: -0.4 }, capital: 16, months: 5, minPop: 15000, scope: ['A few stations', 'A station every half mile', 'A station on most blocks'],
      needs: { base: 'bikeLanes', level: 2, why: 'People will not ride where there is nowhere safe to ride' },
      modes: [
        { name: 'Run it ourselves', note: 'The city buys the bikes and hires the crews. All the cost, all the control.', capital: 1, cost: 1, effect: 1 },
        { name: 'Find a partner', note: 'A company puts up most of the money and runs it under your name. Cheaper, and it will pull out of districts that lose money.', capital: 0.3, cost: 0.4, effect: 0.85 },
      ],
      hint: 'Launch it where the lanes are thin and it flops: empty docks, bad headlines.' }),
  contract('transitContract', 'transit', 'Transit workers contract', 'Pay and schedules for drivers and mechanics.', 'transitWorkers',
    { cost: -8, ind: { transit: -2 }, m: { bus: -6 } }, { cost: 10, ind: { transit: 1 }, m: { bus: 5 } },
    'A strike stops every bus. A fair deal keeps them on time.'),
  project('rapidBus', 'transit', 'Rapid bus corridor', 'Bus-only lanes and stations on the busiest street.',
    { cost: 10, ind: { transit: 7, environment: 1.5, economy: 1, roads: -1 }, set: { demand: 0.2 }, m: { bus: 20 }, appeal: { young: 2, workers: 1.5, business: -0.5 }, stake: { riders: 4, chamber: 1, neighbors: -1 } },
    { capital: 180, months: 16, minPop: 25000 }),
  project('railStation', 'transit', 'Railway station', 'A proper stop on the regional line, with parking and a platform.',
    { cost: 12, ind: { transit: 8, economy: 1.5 }, set: { demand: 0.5 }, m: { rail: 30 }, appeal: { affluent: 1.5, young: 1.5, middle: 1 }, stake: { riders: 4, builders: 3, chamber: 2 } },
    { capital: 380, months: 20, minPop: 8000, maxPop: 99999, hint: 'A fast ride to the big city pulls in commuters, and their money, and their demand for homes.' }),
  project('lightRail', 'transit', 'Light rail line', 'Trams on their own track through the heart of the city.',
    { cost: 24, ind: { transit: 14, economy: 3, environment: 3 }, set: { demand: 0.6 }, m: { rail: 40 }, appeal: { young: 3, affluent: 1.5, workers: 1.5 }, stake: { riders: 5, chamber: 3, builders: 3, transitWorkers: 3 } },
    { capital: 1400, months: 40, minPop: 100000, hint: 'Years of torn-up streets and a mountain of bonds, then a different city.' }),
  project('subway', 'transit', 'Subway', 'The first underground line.',
    { cost: 60, ind: { transit: 25, economy: 6, environment: 5 }, set: { demand: 1.2 }, m: { rail: 60 }, appeal: { young: 4, workers: 3, affluent: 2, business: 2 }, stake: { riders: 5, chamber: 4, builders: 5, transitWorkers: 4 } },
    { capital: 6000, months: 72, minPop: 300000, hint: 'The most expensive thing a city can build. It will outlast everyone who voted on it.' }),

  // ---------- economy ----------
  prog('smallBizGrants', 'economy', 'Small business grants', 'Start-up money for shops and workshops.',
    { cost: 8, ind: { economy: 1.5 }, m: { smallBiz: 9 }, appeal: { business: 1.5 }, stake: { chamber: 3 } }, { pos: { econ: 0.1 } }),
  zoned('mainStreet', 'economy', 'Main street facelift', 'New storefronts, benches and signs.',
    { cost: 6, ind: { economy: 1, parks: 0.6 }, m: { downtown: 8, smallBiz: 3 }, stake: { chamber: 2, hospitality: 2 }, local: 1.5 }),
  prog('permitOffice', 'economy', 'One-stop permit office', 'One desk, one form, an answer in two weeks.',
    { cost: 3, ind: { economy: 1.2, trust: 0.5 }, m: { smallBiz: 6, services: 3 }, appeal: { business: 1.5 }, stake: { chamber: 3, builders: 2 } }),
  choice('bigEmployer', 'economy', 'Deals for big employers', 'Tax breaks for firms that promise jobs.', [
    { label: 'No deals', econ: -0.5 },
    { label: 'Case by case', econ: 0.2, cost: 6, ind: { economy: 1.5 }, m: { jobs: 5 } },
    { label: 'Whatever it takes', note: 'Jobs arrive. Local shops ask why they pay full taxes.', econ: 0.7, cost: 24, ind: { economy: 4, trust: -2 }, m: { jobs: 12, smallBiz: -3 }, appeal: { business: 2, workers: 0.5 }, stake: { chamber: 4 } },
  ], 0, { purse: true }),
  prog('hireLocal', 'economy', 'Hire-local rule', 'City contracts go to firms that employ residents.',
    { cost: 5, ind: { economy: 0.6 }, m: { jobs: 4 }, appeal: { workers: 1.5 }, stake: { chamber: -1, cityWorkers: 1 } }, { pos: { econ: -0.4 } }),
  prog('broadband', 'economy', 'Public broadband', 'City-owned internet at cost.',
    { cost: 10, ind: { economy: 1.2, schools: 0.5 }, m: { smallBiz: 3 }, appeal: { young: 1, workers: 0.8 } }, { pos: { econ: -0.5 } }),
  prog('tourism', 'economy', 'Tourism campaign', 'Ads, a visitor center, a slogan.',
    { cost: 4, ind: { economy: 1.2 }, set: { demand: 0.1 }, m: { downtown: 4 }, stake: { hospitality: 4 } }),
  project('industrialPark', 'economy', 'Industrial park', 'Serviced land with power and road access, ready for employers.',
    { cost: 4, rev: 14, ind: { economy: 4, environment: -2 }, m: { jobs: 14 }, appeal: { workers: 2, business: 2 }, stake: { chamber: 4, builders: 3, greens: -3 } }, { capital: 240, months: 20, minPop: 8000 }),
  project('convention', 'economy', 'Convention center', 'Halls big enough for the trade shows that now go elsewhere.',
    { cost: 10, rev: 8, ind: { economy: 3 }, m: { downtown: 14, jobs: 4 }, stake: { hospitality: 5, chamber: 3 } }, { capital: 700, months: 30, minPop: 150000 }),

  // ---------- environment ----------
  zoned('trees', 'environment', 'Street trees', 'Shade on the hottest, barest blocks.',
    { cost: 4, ind: { environment: 2, parks: 0.8 }, m: { air: 5, climate: 3 }, appeal: { affluent: 0.8, young: 0.6 }, stake: { greens: 2, neighbors: 1 }, local: 1.2 }),
  prog('recycling', 'environment', 'Curbside composting and recycling', 'Three bins at every home.',
    { cost: 7, ind: { environment: 2 }, m: { air: 2, cleanWater: 2 }, appeal: { young: 1, seniors: -0.3 }, stake: { greens: 3 } }),
  prog('solar', 'environment', 'Solar on city buildings', 'Panels on every school and depot roof.',
    { cost: 5, ind: { environment: 2.5 }, m: { climate: 6, air: 3 }, stake: { greens: 3 } }, { pos: { soc: -0.4 } }),
  prog('cleanFleet', 'environment', 'Electric buses and city vehicles', 'Replace the diesel fleet as it wears out.',
    { cost: 9, ind: { environment: 2.5, transit: 0.5 }, m: { air: 8 }, stake: { greens: 3 } }),
  prog('waterTesting', 'environment', 'Water testing and river cleanup', 'Know what is in the water, and take it out.',
    { cost: 5, ind: { environment: 1.5, health: 0.6 }, m: { cleanWater: 10 }, stake: { greens: 2 } }),
  choice('plastic', 'environment', 'Plastic bags', 'What shops may hand out.', [
    { label: 'Allowed', soc: 0.3 },
    { label: 'A small fee', soc: -0.2, rev: 3, ind: { environment: 1 }, appeal: { business: -0.5 } },
    { label: 'Banned', soc: -0.6, ind: { environment: 2 }, m: { cleanWater: 2 }, appeal: { business: -1.2, seniors: -0.5, young: 0.8 }, stake: { greens: 3, chamber: -2 } },
  ], 0),
  prog('fireBreaks', 'environment', 'Brush clearing and fire breaks', 'Cut the fuel before the season starts.',
    { cost: 8, ind: { safety: 1.5, environment: 0.5 }, m: { climate: 10 }, stake: { fire: 2 } }, { tags: ['fire'] }),
  prog('coolingCenters', 'environment', 'Cooling centers', 'Air-conditioned rooms open to anyone in a heat wave.',
    { cost: 4, ind: { health: 1, safetyNet: 0.8 }, m: { climate: 8 }, appeal: { seniors: 1.2 }, stake: { seniorsCouncil: 2 } }, { tags: ['heat'] }),
  project('floodDefense', 'environment', 'Flood defenses', 'Levees, pumps and a wider channel.',
    { cost: 3, ind: { environment: 2, safety: 1.5, trust: 1 }, m: { climate: 22 }, appeal: { middle: 1.2, seniors: 1 }, stake: { greens: 2, neighbors: 3, builders: 2 } }, { capital: 300, months: 24, tags: ['flood', 'coast'] }),

  // ---------- civic ----------
  prog('line311', 'civic', 'A 311 service line', 'One number for potholes, noise and missed trash.',
    { cost: 4, ind: { trust: 2, roads: 0.5 }, m: { services: 12 }, stake: { cityWorkers: 1 } }),
  prog('onlineServices', 'civic', 'Online permits and payments', 'No more taking a morning off to stand in line.',
    { cost: 3, ind: { trust: 1, economy: 0.5 }, m: { services: 9 }, stake: { chamber: 1 } }),
  prog('participatory', 'civic', 'Residents vote on part of the budget', 'Each neighborhood decides how a slice of the money is spent.',
    { cost: 6, ind: { trust: 3, cohesion: 1.5 }, m: { openness: 8, fairness: 5 }, stake: { neighbors: 3 } }, { pos: { soc: -0.3 } }),
  prog('ethicsOffice', 'civic', 'Independent ethics office', 'Someone outside City Hall who can investigate it.',
    { cost: 3, ind: { trust: 3 }, m: { openness: 10 } }),
  prog('audit', 'civic', 'Outside audit of every department', 'Accountants go through the books line by line.',
    { cost: 2, ind: { trust: 2 }, m: { openness: 6 }, stake: { cityWorkers: -2 } }, { pos: { econ: 0.4 } }),
  prog('neighborhoodCouncils', 'civic', 'Neighborhood councils', 'Elected block-level boards with a say on local matters.',
    { cost: 2, ind: { cohesion: 2, trust: 1 }, m: { fairness: 6 }, stake: { neighbors: 4 } }),
  prog('languages', 'civic', 'Services in more languages', 'Forms, hotlines and meetings people can follow.',
    { cost: 2, ind: { cohesion: 1.5, safetyNet: 0.5 }, m: { fairness: 5, services: 2 }, appeal: { seniors: -0.4 }, stake: { charities: 1 } }, { pos: { soc: -0.6 } }),
  contract('cityWorkers', 'civic', 'City workers contract', 'Pay for the people who plow, mow, file and inspect.', 'cityWorkers',
    { cost: -18, ind: { roads: -1, parks: -1, trust: -1 }, m: { services: -5 } }, { cost: 20, ind: { roads: 1, parks: 0.8 }, m: { services: 4 } },
    'Every service the city runs depends on people who can find a better-paid job elsewhere.'),
];

/** What the levels of each initiative mean, smallest first. */
const SCOPES: Record<string, string[]> = {
  busLine: ['One trunk route', 'The main corridors', 'Most neighborhoods', 'Every neighborhood'],
  stationSecurity: ['The busiest stops', 'Stops with trouble', 'Most stops', 'Every stop'],
  stationCleaning: ['The busiest stops', 'Half the stops', 'Most stops', 'Every stop, every day'],
  paving: ['The worst blocks', 'Main streets', 'Most streets', 'Every street'],
  sidewalks: ['Around schools', 'Main streets', 'Most streets', 'Every street'],
  leadPipes: ['Schools and day cares', 'The oldest blocks', 'Most homes', 'Every pipe'],
  footPatrols: ['The trouble corners', 'The main streets', 'Most blocks', 'Every block'],
  streetLights: ['The darkest corners', 'Main streets', 'Most streets', 'Every street'],
  violenceInt: ['One team', 'The hot blocks', 'Most of the district', 'A team on every block that needs one'],
  tutoring: ['The schools furthest behind', 'Half the schools', 'Most schools', 'Every school'],
  mobileClinic: ['One day a week', 'Three days a week', 'Every weekday', 'Every day, two vans'],
  trees: ['Main streets', 'Streets with no shade', 'Most streets', 'Every street'],
  homeRepair: ['Emergencies only', 'Seniors and low incomes', 'Most older homes', 'Any home that needs it'],
  recPrograms: ['Summer only', 'After school too', 'Evenings and weekends', 'All year, all ages'],
  publicArt: ['One landmark piece', 'The main streets', 'Most blocks', 'Every blank wall'],
  foodPantry: ['One pantry', 'Pantries and school backpacks', 'Daily meals', 'Nobody goes hungry'],
  mainStreet: ['Paint and signs', 'Storefronts and lighting', 'The whole street', 'The street and the blocks behind it'],
};
for (const l of MEASURES) if (SCOPES[l.id] && l.kind === 'initiative') l.scope = SCOPES[l.id];
