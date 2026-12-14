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
  designed('seniorFreeze', 'taxes', 'Property tax freeze for seniors', 'Homeowners over 65 never see their bill rise.',
    { cost: 14, appeal: { seniors: 3.5, young: -0.6 }, stake: { seniorsCouncil: 5 } }, [
      pick('age', 'Who qualifies', [
        { label: 'Over 75', c: 0.45, e: 0.5 },
        { label: 'Over 65' },
        { label: 'Over 60', note: 'A lot more people, and a lot more money.', c: 1.5, e: 1.25 },
      ], 1),
      pick('means', 'Income limit', [
        { label: 'None', note: 'Millionaires included.', add: { appeal: { affluent: 0.6 } }, econ: 0.15 },
        { label: 'Under $100,000 a year', c: 0.7, e: 0.85 },
        { label: 'Under $50,000 a year', note: 'Only the ones who would really lose their home.', c: 0.4, e: 0.65, econ: -0.2 },
      ], 0),
      pick('form', 'What it does', [
        { label: 'The bill is frozen' },
        { label: 'Half of every rise is waived', c: 0.5, e: 0.55 },
      ]),
    ], { pos: { econ: 0.3 }, purse: true }),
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
  designed('impactFees', 'taxes', 'Developer impact fees', 'Builders pay for the roads and schools their projects need.',
    { rev: 16, set: { build: -0.3 }, appeal: { business: -1.2, owners: 0.6 }, stake: { builders: -5, neighbors: 2 } }, [
      level('fee', 'Fee per new home', 2, 30, 1, 10, '$k', 'Paid once, when the permit is issued (in $ thousands).'),
      multi('pays', 'Who pays', [
        { label: 'Apartment buildings', w: 1.5 },
        { label: 'New houses', w: 1 },
        { label: 'Offices and shops', w: 1, add: { appeal: { business: -0.4 } } },
      ]),
      pick('waive', 'Affordable homes', [
        { label: 'Pay the same' },
        { label: 'Exempt', note: 'Less money, and affordable projects pencil out.', r: 0.85, add: { set: { build: 0.1 } }, econ: -0.1 },
      ]),
    ],
    { pos: { econ: -0.5 }, purse: true, hint: 'Money now, and a little less building later.' }),
  designed('commuterTax', 'taxes', 'Commuter tax', 'People who work here and live elsewhere pay a share.',
    { rev: 30, ind: { economy: -1.5 }, set: { demand: -0.2 }, m: { jobs: -4 }, appeal: { business: -2, workers: 0.5 }, stake: { chamber: -4 } }, [
      level('rate', 'Rate', 0.25, 2, 0.25, 1, '% of wages'),
      pick('use', 'Where the money goes', [
        { label: 'The general budget' },
        { label: 'Buses and trains', note: 'Commuters see what they pay for.', h: 0.8, add: { ind: { transit: 1 }, stake: { riders: 2 } } },
        { label: 'Roads and parking', h: 0.8, add: { ind: { roads: 1 } } },
      ]),
    ],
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
  designed('crisisTeams', 'safety', 'Mental health crisis teams', 'Clinicians answer some 911 calls instead of police.',
    { cost: 11, ind: { safety: 0.8, health: 1.5 }, m: { response: 3, policeTrust: 3, mental: 4 }, stake: { hospital: 1, police: -1 } }, [
      pick('hours', 'Hours', [
        { label: 'Weekday daytime', c: 0.45, e: 0.5 },
        { label: 'Days and evenings', c: 0.75, e: 0.8 },
        { label: 'Around the clock' },
      ], 2),
      multi('calls', 'Calls they take', [
        { label: 'Mental health crises', w: 2 },
        { label: 'People sleeping outside', w: 1.2, add: { set: { homeless: -1 } } },
        { label: 'Welfare checks', w: 0.8 },
      ]),
      RUN_BY([{ label: 'The hospital', note: 'Clinicians from the health system, under contract.', c: 0.95, e: 1.05, add: { stake: { hospital: 2 } } }]),
      WHERE(),
    ], { pos: { soc: -0.5 } }),
  designed('speedCameras', 'safety', 'Speed cameras', 'Automatic tickets near schools and on fast roads.',
    { rev: 9, ind: { safety: 0.8, trust: -1.5 }, m: { street: 1, traffic: 1 }, appeal: { workers: -1.2, middle: -0.6 } }, [
      multi('sites', 'Where the cameras go', [
        { label: 'School zones', w: 1.5, h: 0.5 },
        { label: 'Fast main roads', w: 1.5 },
        { label: 'Residential streets', w: 1, h: 1.5, note: 'Neighbors asked for it; the same neighbors get the tickets.' },
      ], [0, 1]),
      level('fine', 'Fine', 25, 250, 25, 100, '$'),
      pick('money', 'Ticket money', [
        { label: 'Goes to the budget', note: 'People call it a cash machine.' },
        { label: 'Pays for street safety only', h: 0.7, r: 0.6, add: { m: { traffic: 1 }, ind: { trust: 0.6 } } },
      ]),
      WHERE(),
    ], { pos: { soc: 0.3 } }),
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
  designed('schoolNurses', 'health', 'A nurse in every school', 'Full-time nurses, not one shared between buildings.',
    { cost: 7, ind: { health: 1, schools: 0.8 }, m: { prevention: 4 }, stake: { parents: 2, teachers: 1 } }, [
      level('cover', 'Schools covered', 25, 100, 25, 100, '% of schools'),
      pick('role', 'What they do', [
        { label: 'Nursing' },
        { label: 'Nursing and counseling', c: 1.4, add: { m: { mental: 3 } } },
      ]),
      RUN_BY([{ label: 'The hospital', c: 0.9, add: { stake: { hospital: 2 } } }]),
    ]),
  designed('mentalHealth', 'health', 'Mental health counselors', 'Walk-in counseling without a three-month wait.',
    { cost: 12, ind: { health: 2, safety: 0.5 }, m: { mental: 9 }, stake: { hospital: 1, charities: 1 } }, [
      pick('where', 'Where people go', [
        { label: 'A walk-in clinic' },
        { label: 'Schools and libraries', note: 'Counselors where people already are.', add: { ind: { schools: 0.4 }, appeal: { young: 0.6 } } },
        { label: 'Phone and video', note: 'Cheap and fast; less for the hardest cases.', c: 0.5, e: 0.7 },
      ]),
      pick('price', 'Price', [
        { label: 'Free for everyone' },
        { label: 'A sliding fee', c: 0.75, e: 0.9, econ: 0.2 },
      ]),
      RUN_BY([{ label: 'The hospital', c: 0.95, add: { stake: { hospital: 2 } } }]),
    ], { pos: { econ: -0.4 } }),
  designed('seniorWellness', 'health', 'Senior wellness visits', 'Nurses check on people who live alone.',
    { cost: 6, ind: { health: 1.2 }, m: { prevention: 3, seniorCare: 5 }, appeal: { seniors: 2 }, stake: { seniorsCouncil: 3 } }, [
      pick('often', 'How often', [
        { label: 'A monthly phone call', c: 0.3, e: 0.4 },
        { label: 'A monthly visit' },
        { label: 'A weekly visit', c: 2, e: 1.4 },
      ], 1),
      RUN_BY(),
      WHERE(),
    ]),
  designed('ambulance', 'health', 'A second ambulance crew', 'Shorter waits when two calls come at once.',
    { cost: 13, ind: { health: 1.5, safety: 0.5 }, m: { response: 6, access: 2 }, appeal: { seniors: 1.2 }, stake: { fire: 2 } }, [
      level('crews', 'Extra crews', 1, 4, 1, 1, ' crews'),
      pick('hours', 'Hours', [
        { label: 'Busy hours only', c: 0.6, e: 0.7 },
        { label: 'Around the clock' },
      ], 1),
      pick('runBy', 'Who runs it', [
        { label: 'The fire department', add: { stake: { fire: 1 } } },
        { label: 'A private ambulance company', note: 'Cheaper. It bills patients, and they notice.', c: 0.75, e: 0.9, econ: 0.3, add: { stake: { fire: -2 }, appeal: { workers: -0.4 } } },
      ]),
    ]),
  designed('screening', 'health', 'Vaccination and screening drives', 'Free shots and check-ups at schools and churches.',
    { cost: 4, ind: { health: 1 }, m: { prevention: 7 }, stake: { charities: 1 } }, [
      multi('drives', 'What is offered', [
        { label: 'Flu and childhood shots', w: 2 },
        { label: 'Blood pressure and cancer checks', w: 1.5, add: { appeal: { seniors: 0.4 } } },
        { label: 'Children’s teeth', w: 0.8, add: { stake: { parents: 1 } } },
      ]),
      RUN_BY([{ label: 'Churches and community groups', c: 0.8, e: 0.95, add: { ind: { cohesion: 0.4 }, stake: { charities: 1 } } }]),
      WHERE(),
    ]),
  choice('hospitalDeal', 'health', 'Who runs the clinics', 'Public staff, or a private health system under contract.', [
    { label: 'City-run network', note: 'More clinics and longer hours, on the public payroll.', econ: -0.7, cost: 20, ind: { health: 2.5 }, m: { access: 6 }, stake: { hospital: -4, cityWorkers: 2 } },
    { label: 'As it is', econ: 0 },
    { label: 'Contract it out', note: 'A private system pays to run them. Fewer free appointments.', econ: 0.7, rev: 14, ind: { health: -1 }, m: { access: -4 }, appeal: { workers: -1 }, stake: { hospital: 5, cityWorkers: -3 } },
  ], 1),

  // ---------- social ----------
  zoned('foodPantry', 'social', 'Food pantry support', 'City money and space for neighborhood pantries.',
    { cost: 5, ind: { safetyNet: 2 }, m: { food: 8 }, appeal: { workers: 1 }, stake: { charities: 3 }, local: 0.8 }),
  designed('schoolMeals', 'social', 'Free school meals', 'Breakfast and lunch for every child, no forms.',
    { cost: 15, ind: { safetyNet: 2, schools: 1, health: 0.5 }, m: { food: 7 }, appeal: { workers: 2, middle: 0.5 }, stake: { parents: 3, teachers: 1 } }, [
      multi('meals', 'Meals', [
        { label: 'Breakfast', w: 1 },
        { label: 'Lunch', w: 2 },
        { label: 'Summer meals', w: 0.6 },
      ]),
      pick('who', 'Who eats free', [
        { label: 'Children from poor families', note: 'A form to fill in, and some never do.', c: 0.4, e: 0.6, econ: 0.4 },
        { label: 'Every child, no forms' },
      ], 1),
    ], { pos: { econ: -0.6 } }),
  designed('childcare', 'social', 'Child care subsidies', 'Help with the bill that keeps parents out of work.',
    { cost: 26, ind: { safetyNet: 2.5, economy: 1 }, m: { childcare: 12 }, appeal: { workers: 2.5, young: 1 }, stake: { parents: 3, chamber: 1 } }, [
      level('share', 'Share of the bill paid', 20, 100, 10, 60, '%'),
      pick('who', 'Who qualifies', [
        { label: 'Low incomes', c: 0.5, e: 0.7, econ: 0.2 },
        { label: 'Low and middle incomes' },
        { label: 'Every family', c: 1.45, e: 1.1, add: { appeal: { affluent: 0.6 } }, econ: -0.2 },
      ], 1),
      multi('ages', 'Ages', [
        { label: 'Babies and toddlers', w: 1.5 },
        { label: 'Three and four', w: 1 },
        { label: 'After school', w: 0.6 },
      ]),
    ], { pos: { econ: -0.7 } }),
  facility('seniorCenter', 'social', 'Senior centers', 'Meals, company and a ride to the doctor.',
    { cost: 22, ind: { safetyNet: 2, health: 1, parks: 1 }, m: { seniorCare: 14 }, appeal: { seniors: 3 }, stake: { seniorsCouncil: 4 }, local: 1.5 }, { per: 25000, capital: 150, months: 8 }),
  designed('rentRelief', 'housing', 'Emergency rent relief', 'One month paid, once, to stop an eviction.',
    { cost: 12, ind: { safetyNet: 2 }, set: { homeless: -3 }, appeal: { workers: 1.5 }, stake: { tenants: 3, landlords: 1 } }, [
      level('months', 'Months paid', 1, 3, 1, 1, ' month(s)'),
      pick('who', 'Who qualifies', [
        { label: 'Families with a court date' },
        { label: 'Anyone behind on rent', c: 1.6, e: 1.25 },
      ]),
      pick('pay', 'Paid to', [
        { label: 'The landlord directly', add: { stake: { landlords: 1 } } },
        { label: 'The tenant', e: 0.85, econ: -0.1 },
      ]),
    ], { pos: { econ: -0.5 } }),
  designed('jobTraining', 'social', 'Job training center', 'Free courses for trades the local firms are hiring for.',
    { cost: 10, ind: { economy: 1.2, safetyNet: 1.5 }, m: { jobs: 4 }, appeal: { workers: 1, young: 1 }, stake: { chamber: 2 } }, [
      multi('trades', 'Trades taught', [
        { label: 'Construction and electrical', w: 1.5, add: { stake: { builders: 1 } } },
        { label: 'Nursing and care work', w: 1.5, add: { stake: { hospital: 1 } } },
        { label: 'Computers and coding', w: 1 },
        { label: 'Restaurants and hotels', w: 0.6, add: { stake: { hospitality: 1 } } },
      ]),
      pick('pay', 'While they learn', [
        { label: 'Unpaid', c: 0.7, e: 0.7 },
        { label: 'A small stipend' },
        { label: 'A paid apprenticeship', c: 1.6, e: 1.4 },
      ], 1),
      RUN_BY([{ label: 'The employers themselves', note: 'Firms train who they will hire. Narrower, and they place people.', c: 0.7, e: 1.05, econ: 0.3, add: { stake: { chamber: 2 } } }]),
    ]),
  designed('newcomers', 'social', 'Newcomers office', 'One desk that helps new arrivals with papers, school and work.',
    { cost: 3, ind: { cohesion: 1.5, safetyNet: 0.5 }, m: { fairness: 3 }, appeal: { seniors: -0.5, young: 0.6 }, stake: { charities: 2 } }, [
      multi('help', 'Help offered', [
        { label: 'Papers and forms', w: 1 },
        { label: 'English classes', w: 1.5, h: 0.6, add: { ind: { economy: 0.3 } } },
        { label: 'Finding work', w: 1, add: { m: { jobs: 1 } } },
        { label: 'Legal advice', w: 0.8, h: 1.6 },
      ], [0, 1, 2]),
      RUN_BY(),
    ], { pos: { soc: -0.7 } }),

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
  designed('downPayment', 'housing', 'First-home help', 'A loan toward the down payment for local first-time buyers.',
    { cost: 14, set: { demand: 0.25 }, ind: { cohesion: 1 }, appeal: { young: 1.5, workers: 1, middle: 0.5 }, stake: { builders: 1 } }, [
      level('amount', 'Help per buyer', 5, 50, 5, 20, '$k', 'In $ thousands.'),
      pick('form', 'Form', [
        { label: 'A grant', c: 1.3, e: 1.1, econ: -0.2 },
        { label: 'A loan, repaid on sale' },
        { label: 'A share of the home', note: 'The city gets its share back, with the rise.', c: 0.6, e: 0.9 },
      ], 1),
      pick('who', 'Who qualifies', [
        { label: 'First-time buyers on middle incomes' },
        { label: 'Teachers, nurses, police and firefighters', add: { stake: { teachers: 1, police: 1, fire: 1 } } },
        { label: 'Anyone who works here', c: 1.3, e: 1.05 },
      ]),
    ],
    { pos: { econ: -0.3 }, hint: 'More buyers chase the same homes unless more get built.' }),
  designed('adu', 'housing', 'Backyard cottages', 'Homeowners may add a small second home on their lot.',
    { set: { build: 0.5 }, appeal: { owners: -0.6, renters: 0.8, seniors: 0.4 }, stake: { builders: 2, neighbors: -2 } }, [
      pick('rules', 'How easy', [
        { label: 'Strict', note: 'The owner lives there, one parking space, design review.', e: 0.45, h: 0.45 },
        { label: 'Standard' },
        { label: 'Easy', note: 'Pre-approved plans, no parking rule, a permit in weeks.', e: 1.6, h: 1.4 },
      ], 1),
      pick('use', 'Who may live in it', [
        { label: 'Family only', e: 0.5, h: 0.5 },
        { label: 'Long-term renters' },
        { label: 'Anyone, short stays included', e: 1.1, add: { set: { demand: 0.05 }, stake: { landlords: 1 } } },
      ], 1),
      WHERE(),
    ], { pos: { econ: 0.2 } }),
  facility('shelter', 'housing', 'Homeless shelters', 'Beds, showers and a caseworker.',
    { cost: 14, set: { homeless: -5 }, ind: { safetyNet: 1.5 }, m: { shelter: 18 }, stake: { charities: 3, neighbors: -2 }, local: -2.5 }, { per: 60000, capital: 120, months: 8 }),
  project('publicHousing', 'housing', 'Public housing development', 'A few hundred homes the city owns and rents below market.',
    { cost: 10, ind: { safetyNet: 3, cohesion: 1 }, set: { homeless: -3 }, m: { shelter: 3, homeQuality: 3 }, appeal: { workers: 2.5, affluent: -1 }, stake: { tenants: 4, builders: 2, landlords: -2, neighbors: -2 } },
    { pos: { econ: -0.8 }, capital: 350, months: 24, minPop: 20000 }),
  designed('vacancyTax', 'housing', 'Empty-home tax', 'Owners pay for homes they leave empty.',
    { rev: 10, set: { demand: -0.2 }, appeal: { business: -1.2, renters: 1 }, stake: { landlords: -4, tenants: 2 } }, [
      level('rate', 'Rate', 0.5, 5, 0.5, 2, '% of value a year'),
      pick('empty', 'Counts as empty after', [
        { label: 'Six months', e: 1.2, h: 1.3 },
        { label: 'A year' },
      ], 1),
      multi('what', 'What it covers', [
        { label: 'Homes', w: 2 },
        { label: 'Storefronts', w: 1, add: { m: { downtown: 2 }, appeal: { business: -0.4 } } },
      ], [0]),
    ], { pos: { econ: -0.6 }, minPop: 20000, purse: true }),
  zoned('homeRepair', 'housing', 'Home repair grants', 'Roofs and furnaces for owners who cannot afford them.',
    { cost: 9, ind: { cohesion: 1, safety: 0.5 }, m: { homeQuality: 6 }, appeal: { seniors: 1, middle: 0.8 }, local: 1.2 }),
  designed('tenantLawyers', 'housing', 'Lawyers for tenants', 'A lawyer for anyone facing eviction.',
    { cost: 6, ind: { safetyNet: 1.2 }, set: { homeless: -2 }, stake: { tenants: 4, landlords: -3 } }, [
      pick('who', 'Who gets one', [
        { label: 'Low-income tenants', c: 0.55, e: 0.75 },
        { label: 'Every tenant' },
      ], 1),
      pick('first', 'Before court', [
        { label: 'Straight to court' },
        { label: 'Mediation first', note: 'Many cases settle; landlords dislike it less.', h: 0.6, add: { ind: { cohesion: 0.4 } } },
      ]),
    ], { pos: { econ: -0.6 } }),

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
  designed('schoolRepairs', 'education', 'School building repairs', 'Roofs, boilers and bathrooms that work.',
    { cost: 14, ind: { schools: 1.5, health: 0.3 }, m: { elementary: 3, secondary: 3 }, stake: { parents: 2, cityWorkers: 1 } }, [
      multi('fix', 'What gets fixed', [
        { label: 'Roofs and boilers', w: 2 },
        { label: 'Bathrooms and drinking water', w: 1, add: { ind: { health: 0.3 } } },
        { label: 'Air conditioning', w: 1.2 },
        { label: 'Secure entrances', w: 0.8, add: { ind: { safety: 0.4 } }, soc: 0.1 },
      ]),
      RUN_BY(),
    ]),
  designed('advanced', 'education', 'Advanced and arts classes', 'Calculus, orchestra, robotics.',
    { cost: 6, ind: { schools: 1 }, m: { secondary: 6 }, appeal: { affluent: 1.2, middle: 0.8 }, stake: { parents: 2 } }, [
      multi('classes', 'Classes', [
        { label: 'Advanced maths and science', w: 1.5 },
        { label: 'Music and art', w: 1.2, add: { stake: { arts: 1 } } },
        { label: 'Robotics and coding', w: 1 },
        { label: 'Languages', w: 0.8 },
      ]),
      pick('who', 'Who gets in', [
        { label: 'By test', note: 'The strongest students; the same few schools.', c: 0.7, add: { appeal: { affluent: 0.6, workers: -0.4 } }, soc: 0.2 },
        { label: 'Anyone who signs up' },
        { label: 'Offered in every school', c: 1.4, e: 1.2, econ: -0.2 },
      ], 1),
    ]),
  designed('careerFairs', 'education', 'Career fairs and apprenticeships', 'Local employers meet students before they graduate.',
    { cost: 4, ind: { economy: 0.8, schools: 0.5 }, m: { college: 6, jobs: 2 }, appeal: { young: 1, workers: 0.8 }, stake: { chamber: 2 } }, [
      multi('kind', 'What is offered', [
        { label: 'Career fairs', w: 0.5 },
        { label: 'Apprenticeships', w: 2 },
        { label: 'Paid summer internships', w: 1.5, add: { appeal: { young: 0.5 } } },
      ]),
    ]),
  designed('scholarships', 'education', 'City scholarship grants', 'Tuition help for graduates who study close to home.',
    { cost: 12, ind: { schools: 1 }, set: { demand: 0.1 }, m: { college: 9 }, appeal: { workers: 1.5, young: 1.5, middle: 0.5 } }, [
      level('amount', 'Grant a year', 1, 10, 1, 4, '$k', 'In $ thousands.'),
      pick('who', 'Who gets one', [
        { label: 'By need' },
        { label: 'By grades', add: { appeal: { affluent: 0.6, workers: -0.5 } }, econ: 0.4, soc: 0.2 },
        { label: 'Anyone who stays to work here three years', add: { set: { demand: 0.05 }, m: { jobs: 1 } } },
      ]),
      multi('where', 'Where they can study', [
        { label: 'Community college', w: 1 },
        { label: 'State universities', w: 1 },
        { label: 'Trade schools', w: 0.6 },
      ]),
    ], { pos: { econ: -0.5 } }),

  // ---------- parks & culture ----------
  facility('park', 'parks', 'Neighborhood parks', 'Grass, a playground, somewhere to sit.',
    { cost: 14, ind: { parks: 5, environment: 1.5, health: 0.5 }, m: { green: 16 }, appeal: { affluent: 1, middle: 1, young: 0.8 }, stake: { neighbors: 3, greens: 2 }, local: 2.5 }, { per: 8000, capital: 90, months: 8 }),
  facility('library', 'parks', 'Branch libraries', 'Books, computers and a quiet table.',
    { cost: 22, ind: { parks: 2, schools: 1.5, cohesion: 1 }, m: { libraries: 18 }, appeal: { seniors: 1, middle: 0.8 }, stake: { arts: 2, parents: 2, cityWorkers: 1 }, local: 2 }, { per: 20000, capital: 160, months: 12 }),
  zoned('recPrograms', 'parks', 'Recreation programs', 'Pool hours, leagues, summer camp.',
    { cost: 7, ind: { parks: 1.8, safety: 0.5 }, m: { green: 5 }, appeal: { workers: 1, middle: 0.8 }, stake: { parents: 2 }, local: 1.2 }),
  designed('libraryHours', 'parks', 'Evening and Sunday library hours', 'Open when working people can come.',
    { cost: 4, ind: { parks: 0.8, schools: 0.4 }, m: { libraries: 7 }, stake: { cityWorkers: 1, parents: 1 } }, [
      multi('when', 'Extra hours', [
        { label: 'Weekday evenings', w: 1.5 },
        { label: 'Sundays', w: 1 },
        { label: 'Late nights at exam time', w: 0.5, add: { appeal: { young: 0.4 } } },
      ]),
      WHERE(),
    ]),
  designed('festivals', 'parks', 'Festival season', 'Concerts, markets and a parade or two.',
    { cost: 5, ind: { parks: 1.5, economy: 0.8, cohesion: 1 }, m: { arts: 8, downtown: 3 }, appeal: { young: 1.2, seniors: -0.3 }, stake: { arts: 3, hospitality: 3 } }, [
      level('count', 'Festivals a year', 2, 20, 2, 8, ''),
      pick('kind', 'What kind', [
        { label: 'Food and local music' },
        { label: 'Heritage and culture', add: { ind: { cohesion: 0.6 } } },
        { label: 'Big-name concerts', note: 'Crowds and noise. The hotels are full.', c: 1.6, add: { m: { downtown: 2 }, appeal: { young: 0.6, seniors: -0.5 }, stake: { hospitality: 1, neighbors: -1 } } },
      ]),
      WHERE('business'),
    ]),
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
  designed('signals', 'streets', 'Smart traffic signals', 'Lights that react to the traffic in front of them.',
    { cost: 6, ind: { roads: 1.5, environment: 0.3 }, m: { traffic: 9 }, appeal: { business: 0.8, middle: 0.6 } }, [
      level('cover', 'Intersections', 25, 100, 25, 50, '%'),
      pick('first', 'Who goes first', [
        { label: 'Cars' },
        { label: 'Buses', add: { ind: { transit: 0.8 }, stake: { riders: 1 } }, soc: -0.1 },
        { label: 'People on foot', e: 0.7, add: { ind: { safety: 0.6 }, appeal: { seniors: 0.4 } }, soc: -0.2 },
      ]),
    ]),
  designed('plows', 'streets', 'Extra plow crews', 'Side streets cleared the same morning.',
    { cost: 8, ind: { roads: 1.5, safety: 0.4 }, m: { pavement: 2, traffic: 4 }, appeal: { seniors: 1.2 }, stake: { cityWorkers: 2 } }, [
      level('crews', 'Extra crews', 1, 6, 1, 2, ' crews'),
      pick('first', 'Plowed first', [
        { label: 'Main roads, then the rest' },
        { label: 'Bus routes and schools', add: { ind: { transit: 0.4 } } },
      ]),
      RUN_BY(),
    ], { tags: ['snow'] }),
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
  designed('frequency', 'transit', 'Frequent service', 'A bus every ten minutes on the main routes.',
    { cost: 22, ind: { transit: 4, environment: 1 }, m: { bus: 12 }, appeal: { young: 1.5, workers: 1 }, stake: { riders: 4, transitWorkers: 3 } }, [
      pick('every', 'A bus every', [
        { label: '15 minutes', c: 0.55, e: 0.6 },
        { label: '10 minutes' },
        { label: '6 minutes', c: 1.6, e: 1.35 },
      ], 1),
      WHERE(),
    ], { minPop: 20000 }),
  designed('nightBus', 'transit', 'Night and weekend service', 'Buses for people who do not work nine to five.',
    { cost: 9, ind: { transit: 2, economy: 0.5 }, m: { bus: 6 }, appeal: { young: 1.5, workers: 1 }, stake: { riders: 2, hospitality: 2, transitWorkers: 1 } }, [
      multi('when', 'When', [
        { label: 'Late nights', w: 1.5, add: { stake: { hospitality: 1 } } },
        { label: 'Saturdays', w: 1 },
        { label: 'Sundays', w: 1 },
      ]),
      WHERE(),
    ]),
  zoned('stationSecurity', 'transit', 'Station security', 'Guards and cameras at stops and stations.',
    { cost: 8, ind: { safety: 1, transit: 1 }, m: { stations: 14 }, appeal: { seniors: 1, middle: 0.8 }, stake: { riders: 2, police: 1 }, local: 1.5 }, { pos: { soc: 0.3 } }),
  zoned('stationCleaning', 'transit', 'Station cleaning crews', 'Stops and shelters cleaned every day.',
    { cost: 5, ind: { transit: 1 }, m: { stations: 9 }, stake: { riders: 2, transitWorkers: 2 }, local: 1 }),
  designed('paratransit', 'transit', 'Door-to-door rides', 'Vans for seniors and people with disabilities.',
    { cost: 7, ind: { transit: 1, safetyNet: 1 }, m: { seniorCare: 4, bus: 2 }, appeal: { seniors: 2 }, stake: { seniorsCouncil: 3, riders: 1 } }, [
      pick('book', 'Booking', [
        { label: 'A day ahead' },
        { label: 'Same day', c: 1.5, e: 1.3 },
      ]),
      pick('who', 'Who can ride', [
        { label: 'People with a disability' , c: 0.6, e: 0.7 },
        { label: 'Seniors and people with a disability' },
        { label: 'Anyone with a doctor’s note', c: 1.3, e: 1.1 },
      ], 1),
      RUN_BY([{ label: 'A ride-hail company', note: 'Cars on demand. Cheap; drivers come and go.', c: 0.6, e: 0.85, econ: 0.3, add: { stake: { transitWorkers: -2 } } }]),
    ]),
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
  designed('smallBizGrants', 'economy', 'Small business grants', 'Start-up money for shops and workshops.',
    { cost: 8, ind: { economy: 1.5 }, m: { smallBiz: 9 }, appeal: { business: 1.5 }, stake: { chamber: 3 } }, [
      level('amount', 'Grant', 2, 50, 2, 10, '$k', 'In $ thousands.'),
      multi('who', 'Who can apply', [
        { label: 'New shops', w: 1 },
        { label: 'Shops in trouble', w: 1 },
        { label: 'Owners from groups that rarely get loans', w: 0.8, soc: -0.2, add: { ind: { cohesion: 0.4 } } },
      ]),
      WHERE('business'),
    ], { pos: { econ: 0.1 } }),
  zoned('mainStreet', 'economy', 'Main street facelift', 'New storefronts, benches and signs.',
    { cost: 6, ind: { economy: 1, parks: 0.6 }, m: { downtown: 8, smallBiz: 3 }, stake: { chamber: 2, hospitality: 2 }, local: 1.5 }),
  designed('permitOffice', 'economy', 'One-stop permit office', 'One desk, one form, an answer in two weeks.',
    { cost: 3, ind: { economy: 1.2, trust: 0.5 }, m: { smallBiz: 6, services: 3 }, appeal: { business: 1.5 }, stake: { chamber: 3, builders: 2 } }, [
      pick('target', 'Answer within', [
        { label: 'A month', c: 0.6, e: 0.6 },
        { label: 'Two weeks' },
        { label: 'Three days', c: 1.8, e: 1.35 },
      ], 1),
      multi('covers', 'Covers', [
        { label: 'Shop and restaurant licenses', w: 1.5 },
        { label: 'Building permits', w: 1.5, add: { set: { build: 0.1 } } },
        { label: 'Events and street use', w: 0.5 },
      ]),
    ]),
  choice('bigEmployer', 'economy', 'Deals for big employers', 'Tax breaks for firms that promise jobs.', [
    { label: 'No deals', econ: -0.5 },
    { label: 'Case by case', econ: 0.2, cost: 6, ind: { economy: 1.5 }, m: { jobs: 5 } },
    { label: 'Whatever it takes', note: 'Jobs arrive. Local shops ask why they pay full taxes.', econ: 0.7, cost: 24, ind: { economy: 4, trust: -2 }, m: { jobs: 12, smallBiz: -3 }, appeal: { business: 2, workers: 0.5 }, stake: { chamber: 4 } },
  ], 0, { purse: true }),
  designed('hireLocal', 'economy', 'Hire-local rule', 'City contracts go to firms that employ residents.',
    { cost: 5, ind: { economy: 0.6 }, m: { jobs: 4 }, appeal: { workers: 1.5 }, stake: { chamber: -1, cityWorkers: 1 } }, [
      level('share', 'Workers who must live here', 20, 60, 10, 35, '%'),
      multi('what', 'Which contracts', [
        { label: 'Construction', w: 2 },
        { label: 'Services and supplies', w: 1 },
      ]),
      PENALTY,
    ], { pos: { econ: -0.4 } }),
  designed('broadband', 'economy', 'Public broadband', 'City-owned internet at cost.',
    { cost: 10, ind: { economy: 1.2, schools: 0.5 }, m: { smallBiz: 3 }, appeal: { young: 1, workers: 0.8 } }, [
      pick('model', 'How', [
        { label: 'A city-owned network' },
        { label: 'Pay a provider to wire the gaps', note: 'Cheaper; the provider keeps the customers.', c: 0.6, e: 0.8, econ: 0.6 },
        { label: 'Free Wi-Fi in public places', c: 0.3, e: 0.4 },
      ]),
      WHERE(),
    ], { pos: { econ: -0.5 } }),
  designed('tourism', 'economy', 'Tourism campaign', 'Ads, a visitor center, a slogan.',
    { cost: 4, ind: { economy: 1.2 }, set: { demand: 0.1 }, m: { downtown: 4 }, stake: { hospitality: 4 } }, [
      level('budget', 'Budget', 1, 10, 1, 4, '$ per resident'),
      pick('pitch', 'The pitch', [
        { label: 'Food and nightlife', add: { stake: { hospitality: 1 } } },
        { label: 'History and the outdoors', add: { m: { arts: 1 } } },
        { label: 'Business travel', add: { m: { jobs: 1 }, stake: { chamber: 1 } } },
      ]),
    ]),
  project('industrialPark', 'economy', 'Industrial park', 'Serviced land with power and road access, ready for employers.',
    { cost: 4, rev: 14, ind: { economy: 4, environment: -2 }, m: { jobs: 14 }, appeal: { workers: 2, business: 2 }, stake: { chamber: 4, builders: 3, greens: -3 } }, { capital: 240, months: 20, minPop: 8000 }),
  project('convention', 'economy', 'Convention center', 'Halls big enough for the trade shows that now go elsewhere.',
    { cost: 10, rev: 8, ind: { economy: 3 }, m: { downtown: 14, jobs: 4 }, stake: { hospitality: 5, chamber: 3 } }, { capital: 700, months: 30, minPop: 150000 }),

  // ---------- environment ----------
  zoned('trees', 'environment', 'Street trees', 'Shade on the hottest, barest blocks.',
    { cost: 4, ind: { environment: 2, parks: 0.8 }, m: { air: 5, climate: 3 }, appeal: { affluent: 0.8, young: 0.6 }, stake: { greens: 2, neighbors: 1 }, local: 1.2 }),
  designed('recycling', 'environment', 'Curbside composting and recycling', 'Three bins at every home.',
    { cost: 7, ind: { environment: 2 }, m: { air: 2, cleanWater: 2 }, appeal: { young: 1, seniors: -0.3 }, stake: { greens: 3 } }, [
      multi('bins', 'What is collected', [
        { label: 'Recycling', w: 2 },
        { label: 'Food scraps', w: 1.5 },
        { label: 'Bulky items once a month', w: 0.5, add: { appeal: { seniors: 0.4 } } },
      ]),
      pick('rules', 'Rules', [
        { label: 'Voluntary', e: 0.6, h: 0.4 },
        { label: 'Required, with warnings' },
        { label: 'Required, with fines', e: 1.25, h: 1.7, add: { rev: 1 } },
      ], 1),
    ]),
  designed('solar', 'environment', 'Solar on city buildings', 'Panels on every school and depot roof.',
    { cost: 5, ind: { environment: 2.5 }, m: { climate: 6, air: 3 }, stake: { greens: 3 } }, [
      level('roofs', 'City roofs covered', 25, 100, 25, 50, '%'),
      pick('pay', 'How it is paid', [
        { label: 'The city buys the panels' },
        { label: 'A company leases the roofs', note: 'No money up front; the savings are smaller.', c: 1.2, e: 0.9, econ: 0.3 },
      ]),
    ], { pos: { soc: -0.4 } }),
  designed('cleanFleet', 'environment', 'Electric buses and city vehicles', 'Replace the diesel fleet as it wears out.',
    { cost: 9, ind: { environment: 2.5, transit: 0.5 }, m: { air: 8 }, stake: { greens: 3 } }, [
      multi('fleet', 'Which vehicles', [
        { label: 'Buses', w: 2, add: { ind: { transit: 0.3 } } },
        { label: 'Garbage trucks', w: 1.2 },
        { label: 'Police cars', w: 0.8 },
        { label: 'Office cars', w: 0.5 },
      ]),
      pick('pace', 'How fast', [
        { label: 'As old ones wear out', c: 0.6, e: 0.6 },
        { label: 'Within five years' },
        { label: 'Within two years', c: 1.7, e: 1.3 },
      ], 1),
    ]),
  designed('waterTesting', 'environment', 'Water testing and river cleanup', 'Know what is in the water, and take it out.',
    { cost: 5, ind: { environment: 1.5, health: 0.6 }, m: { cleanWater: 10 }, stake: { greens: 2 } }, [
      multi('where', 'What is tested', [
        { label: 'Tap water', w: 1.5, add: { ind: { health: 0.3 } } },
        { label: 'Rivers and lakes', w: 1 },
        { label: 'Beaches', w: 0.5 },
      ]),
      RIGOR(),
      pick('publish', 'Results', [
        { label: 'Kept by the department', e: 0.8 },
        { label: 'Published online', add: { ind: { trust: 0.5 } } },
      ], 1),
    ]),
  choice('plastic', 'environment', 'Plastic bags', 'What shops may hand out.', [
    { label: 'Allowed', soc: 0.3 },
    { label: 'A small fee', soc: -0.2, rev: 3, ind: { environment: 1 }, appeal: { business: -0.5 } },
    { label: 'Banned', soc: -0.6, ind: { environment: 2 }, m: { cleanWater: 2 }, appeal: { business: -1.2, seniors: -0.5, young: 0.8 }, stake: { greens: 3, chamber: -2 } },
  ], 0),
  designed('fireBreaks', 'environment', 'Brush clearing and fire breaks', 'Cut the fuel before the season starts.',
    { cost: 8, ind: { safety: 1.5, environment: 0.5 }, m: { climate: 10 }, stake: { fire: 2 } }, [
      level('acres', 'Land cleared', 25, 100, 25, 50, '% of the risk zone'),
      pick('how', 'How', [
        { label: 'Crews with saws' },
        { label: 'Controlled burns', note: 'Cheaper and smoky.', c: 0.6, e: 1.05, add: { ind: { environment: -0.3 } } },
        { label: 'Goats', note: 'Slow, popular, oddly effective.', c: 0.7, e: 0.7, add: { ind: { cohesion: 0.3 } } },
      ]),
    ], { tags: ['fire'] }),
  designed('coolingCenters', 'environment', 'Cooling centers', 'Air-conditioned rooms open to anyone in a heat wave.',
    { cost: 4, ind: { health: 1, safetyNet: 0.8 }, m: { climate: 8 }, appeal: { seniors: 1.2 }, stake: { seniorsCouncil: 2 } }, [
      multi('where', 'Where', [
        { label: 'Libraries', w: 1 },
        { label: 'Community centers', w: 1 },
        { label: 'Malls, by agreement', w: 0.6, add: { stake: { chamber: 0.5 } } },
      ]),
      pick('hours', 'Hours', [
        { label: 'Daytime' },
        { label: 'Day and night in a heat wave', c: 1.4, e: 1.2 },
      ]),
      WHERE(),
    ], { tags: ['heat'] }),
  project('floodDefense', 'environment', 'Flood defenses', 'Levees, pumps and a wider channel.',
    { cost: 3, ind: { environment: 2, safety: 1.5, trust: 1 }, m: { climate: 22 }, appeal: { middle: 1.2, seniors: 1 }, stake: { greens: 2, neighbors: 3, builders: 2 } }, { capital: 300, months: 24, tags: ['flood', 'coast'] }),

  // ---------- civic ----------
  designed('line311', 'civic', 'A 311 service line', 'One number for potholes, noise and missed trash.',
    { cost: 4, ind: { trust: 2, roads: 0.5 }, m: { services: 12 }, stake: { cityWorkers: 1 } }, [
      multi('ways', 'How people reach it', [
        { label: 'Phone', w: 1.5, add: { appeal: { seniors: 0.3 } } },
        { label: 'An app', w: 1, add: { appeal: { young: 0.3 } } },
        { label: 'Text messages', w: 0.6 },
      ]),
      pick('hours', 'Hours', [
        { label: 'Office hours', c: 0.6, e: 0.7 },
        { label: 'Around the clock' },
      ], 1),
    ]),
  designed('onlineServices', 'civic', 'Online permits and payments', 'No more taking a morning off to stand in line.',
    { cost: 3, ind: { trust: 1, economy: 0.5 }, m: { services: 9 }, stake: { chamber: 1 } }, [
      multi('what', 'What moves online', [
        { label: 'Permits', w: 1.5, add: { m: { smallBiz: 1 } } },
        { label: 'Payments and fines', w: 1 },
        { label: 'Records requests', w: 0.6, add: { m: { openness: 1 } } },
      ]),
    ]),
  designed('participatory', 'civic', 'Residents vote on part of the budget', 'Each neighborhood decides how a slice of the money is spent.',
    { cost: 6, ind: { trust: 3, cohesion: 1.5 }, m: { openness: 8, fairness: 5 }, stake: { neighbors: 3 } }, [
      level('share', 'Share of the building budget', 1, 10, 1, 3, '%'),
      pick('who', 'Who votes', [
        { label: 'Registered voters' },
        { label: 'Every resident 14 and over', note: 'Teenagers and non-citizens included.', add: { appeal: { young: 0.6, seniors: -0.4 } }, soc: -0.3 },
      ]),
    ], { pos: { soc: -0.3 } }),
  designed('ethicsOffice', 'civic', 'Independent ethics office', 'Someone outside City Hall who can investigate it.',
    { cost: 3, ind: { trust: 3 }, m: { openness: 10 } }, [
      pick('power', 'Powers', [
        { label: 'Advice only', e: 0.4, h: 0.3 },
        { label: 'Investigate and report' },
        { label: 'Fine and refer to prosecutors', e: 1.3, h: 1.5 },
      ], 1),
      pick('pick', 'Who appoints the head', [
        { label: 'The mayor', e: 0.7 },
        { label: 'A panel of judges and deans' },
      ], 1),
    ]),
  designed('audit', 'civic', 'Outside audit of every department', 'Accountants go through the books line by line.',
    { cost: 2, ind: { trust: 2 }, m: { openness: 6 }, stake: { cityWorkers: -2 } }, [
      pick('often', 'How often', [
        { label: 'Every four years', c: 0.35, e: 0.4 },
        { label: 'Every year' },
      ], 1),
      pick('publish', 'Findings', [
        { label: 'To the council' , e: 0.7 },
        { label: 'Published in full', add: { ind: { trust: 0.5 } } },
      ], 1),
    ], { pos: { econ: 0.4 } }),
  designed('neighborhoodCouncils', 'civic', 'Neighborhood councils', 'Elected block-level boards with a say on local matters.',
    { cost: 2, ind: { cohesion: 2, trust: 1 }, m: { fairness: 6 }, stake: { neighbors: 4 } }, [
      pick('power', 'Powers', [
        { label: 'Advisory' },
        { label: 'A small budget of their own', c: 2.5, e: 1.3, add: { ind: { cohesion: 0.5 } } },
        { label: 'A veto on local building', note: 'Neighbors love it. Builders and renters do not.', add: { set: { build: -0.3 }, stake: { neighbors: 2, builders: -2 }, appeal: { renters: -0.5 } }, soc: 0.2 },
      ]),
      WHERE(),
    ]),
  designed('languages', 'civic', 'Services in more languages', 'Forms, hotlines and meetings people can follow.',
    { cost: 2, ind: { cohesion: 1.5, safetyNet: 0.5 }, m: { fairness: 5, services: 2 }, appeal: { seniors: -0.4 }, stake: { charities: 1 } }, [
      level('count', 'Languages', 2, 8, 1, 4, ''),
      multi('what', 'What is translated', [
        { label: 'Forms and letters', w: 1 },
        { label: 'Phone lines', w: 1 },
        { label: 'Public meetings', w: 0.6 },
      ]),
    ], { pos: { soc: -0.6 } }),

  // ---------- new in this release: more ways at each problem ----------
  // Taxes
  designed('sodaTax', 'taxes', 'Sugary drinks tax', 'A few cents on every can of soda.',
    { rev: 6, ind: { health: 0.6 }, m: { prevention: 3 }, appeal: { workers: -0.8, business: -0.6 }, stake: { chamber: -2, hospitality: -1.5 } }, [
      level('rate', 'Tax per ounce', 0.5, 3, 0.5, 1.5, '¢'),
      pick('use', 'Where the money goes', [
        { label: 'The general budget' },
        { label: 'Health programs in poor districts', h: 0.8, add: { ind: { health: 0.4 }, stake: { hospital: 1 } } },
        { label: 'School meals and sports', h: 0.75, add: { ind: { schools: 0.3 }, stake: { parents: 1.5 } } },
      ]),
    ], { pos: { econ: -0.3, soc: -0.2 }, purse: true }),
  designed('homestead', 'taxes', 'Homestead exemption', 'Part of the value of a home you live in is not taxed.',
    { cost: 14, appeal: { owners: 2.5, renters: -0.3 }, stake: { neighbors: 2 } }, [
      level('amount', 'Value exempted', 10, 100, 10, 40, '$k'),
      pick('who', 'Who qualifies', [
        { label: 'Every owner who lives in their home' },
        { label: 'Only homes under the median value', c: 0.55, e: 0.7, econ: -0.2 },
      ]),
    ], { pos: { econ: 0.4 }, purse: true }),
  designed('hiringCredit', 'taxes', 'Tax credit for local hiring', 'Firms pay less for each resident they hire.',
    { cost: 8, ind: { economy: 1 }, m: { jobs: 4 }, appeal: { business: 1.2, workers: 0.5 }, stake: { chamber: 3 } }, [
      level('amount', 'Credit per hire', 1, 10, 1, 3, '$k'),
      multi('who', 'Which hires', [
        { label: 'Any resident', w: 2 },
        { label: 'Young people', w: 1, add: { appeal: { young: 0.5 } } },
        { label: 'People coming out of prison', w: 0.5, soc: -0.3, add: { ind: { safety: 0.3 } } },
      ], [0]),
    ], { pos: { econ: 0.3 }, purse: true }),

  // Public safety: trust in the police
  designed('policeTraining', 'safety', 'Police training', 'Courses that change how officers handle the people they stop.',
    { cost: 4, ind: { safety: 0.5, trust: 0.6 }, m: { policeTrust: 6, street: 1 }, appeal: { seniors: 0.3 }, stake: { police: 0.5 } }, [
      pick('course', 'Course', [
        { label: 'A half-day workshop', note: 'A few hours in a hall. Cheap, and mostly forgotten.', c: 0.12, e: 0.2, k: 0.1 },
        { label: 'A week every year', c: 0.5, e: 0.55, k: 0.4 },
        { label: 'A four-week academy, whole classes together', note: 'Officers live and train together. They come back changed, and short-staffed for a month.' },
        { label: 'Field mentors all year', note: 'A senior officer rides along and coaches.', c: 1.5, e: 1.3 },
      ], 2),
      multi('topics', 'What it covers', [
        { label: 'Calming things down', w: 2 },
        { label: 'Fair treatment and bias', w: 1.5, soc: -0.2, add: { stake: { police: -1 }, appeal: { young: 0.4 } } },
        { label: 'Mental health calls', w: 1.2, add: { m: { response: 1, mental: 1 } } },
        { label: 'Tactics and firearms', w: 1, soc: 0.2, add: { m: { street: 2 }, stake: { police: 1.5 } } },
      ], [0, 1, 2]),
      pick('who', 'Who takes it', [
        { label: 'New recruits only', c: 0.35, e: 0.4 },
        { label: 'Patrol officers', c: 0.75, e: 0.8 },
        { label: 'Everyone, chiefs included' },
      ], 2),
    ], { capital: 2, months: 2 }),
  designed('policeOversight', 'safety', 'Police oversight', 'Someone outside the department looks at complaints, and says what they found.',
    { cost: 3, ind: { trust: 1.5 }, m: { policeTrust: 8 }, appeal: { young: 0.8, seniors: -0.2 }, stake: { police: -3 } }, [
      pick('body', 'Who oversees', [
        { label: 'Internal affairs', note: 'Officers investigating officers.', e: 0.35, h: 0.2, soc: 0.3 },
        { label: 'A civilian board that advises', e: 0.65, h: 0.6 },
        { label: 'A civilian board with subpoena power' },
        { label: 'An independent inspector general', note: 'A professional office with its own staff.', e: 1.15, c: 1.4 },
      ], 2),
      pick('publish', 'What is published', [
        { label: 'An annual summary', e: 0.5, h: 0.5 },
        { label: 'Complaint numbers, by precinct', e: 0.8, h: 0.8 },
        { label: 'Every finding, names withheld' },
        { label: 'Every finding, with officers named', e: 1.25, h: 1.7 },
      ], 2),
      pick('mandate', 'Its job', [
        { label: 'Investigate complaints' },
        { label: 'Also set patrol priorities with residents', note: 'Residents get a say in what officers spend their time on.', add: { cost: 1, ind: { cohesion: 1 }, m: { policeTrust: 2 }, stake: { police: -1, neighbors: 1 } }, soc: -0.2 },
      ]),
    ], { pos: { soc: -0.5 } }),
  designed('trustCampaign', 'safety', 'Police outreach campaign', 'Telling people what officers do, and how to reach them.',
    { cost: 1.5, ind: { trust: 0.4 }, m: { policeTrust: 3 }, stake: { police: 0.8 } }, [
      pick('channel', 'Where', [
        { label: 'Posters and bus ads', c: 0.5, e: 0.55 },
        { label: 'Social media', add: { appeal: { young: 0.3 } } },
        { label: 'TV and radio', c: 1.7, e: 1.1, add: { appeal: { seniors: 0.3 } } },
        { label: 'Officers at schools and block parties', note: 'Slow, and the only kind people remember.', c: 1.3, e: 1.4, add: { ind: { cohesion: 0.5 } } },
      ], 1),
      pick('message', 'The message', [
        { label: 'Meet your officers' },
        { label: 'Know your rights, and how to complain', soc: -0.2, add: { m: { policeTrust: 1 }, stake: { police: -1 } } },
        { label: 'Join us: we are hiring', add: { m: { response: 1 }, stake: { police: 1 } }, soc: 0.1 },
      ]),
      level('months', 'Months a year', 3, 12, 3, 6, ' months'),
    ]),
  designed('neighborWatch', 'safety', 'Neighborhood patrols', 'Residents walk their own blocks, in touch with the precinct.',
    { cost: 1.5, ind: { safety: 0.8, cohesion: 1.2 }, m: { street: 3, policeTrust: 3 }, appeal: { seniors: 0.6 }, stake: { neighbors: 2, police: 0.5 }, local: 0.8 }, [
      pick('who', 'Who walks', [
        { label: 'Volunteers' },
        { label: 'Volunteers with an officer', c: 1.6, e: 1.3, add: { m: { policeTrust: 2 } } },
        { label: 'Paid safety ambassadors', note: 'Local people on a wage, in a bright jacket.', c: 3, e: 1.4, add: { m: { jobs: 1 } }, econ: -0.2 },
      ]),
      pick('with', 'Organized with', [
        { label: 'Block clubs and neighborhood associations' },
        { label: 'Churches and community centers', add: { ind: { cohesion: 0.5 }, stake: { charities: 1 } } },
        { label: 'Shop owners', add: { m: { downtown: 1 }, stake: { chamber: 1 } } },
      ]),
      WHERE(),
    ]),
  designed('hotSpots', 'safety', 'Hot-spot policing', 'More officers on the few corners where most crime happens.',
    { cost: 6, ind: { safety: 1.5 }, m: { street: 6, policeTrust: -2 }, appeal: { seniors: 1, business: 0.6, young: -0.8 }, stake: { police: 2 }, local: 0.3 }, [
      level('officers', 'Officers assigned', 5, 40, 5, 20, ' officers'),
      pick('tactic', 'How', [
        { label: 'Being seen', note: 'Parked cars and walking beats.', h: 0.6, e: 0.85 },
        { label: 'Stops and searches', note: 'Arrests go up. So do complaints.', e: 1.2, h: 1.9, soc: 0.3 },
        { label: 'Problem-solving with residents', note: 'Fix the lights, close the bad bar, talk.', e: 0.95, h: 0.3, c: 1.1, soc: -0.2 },
      ]),
      WHERE(),
    ], { pos: { soc: 0.5 } }),
  designed('gunBuyback', 'safety', 'Gun buybacks and safe storage', 'Cash for unwanted guns, and free locks for the rest.',
    { cost: 1.5, ind: { safety: 0.6 }, m: { street: 2 }, appeal: { young: 0.4, seniors: 0.2 }, stake: { charities: 1 } }, [
      multi('parts', 'What it includes', [
        { label: 'A buyback day', w: 1 },
        { label: 'Free gun locks', w: 1, h: 0.3 },
        { label: 'A safe-storage law with fines', w: 1, h: 2.5, add: { appeal: { workers: -0.4 } }, soc: -0.3 },
      ], [0, 1]),
      level('times', 'Buyback days a year', 1, 6, 1, 2, ''),
    ], { pos: { soc: -0.4 } }),

  // Health
  designed('overdose', 'health', 'Overdose response', 'Keep people alive long enough to get better.',
    { cost: 4, ind: { health: 1.2, safety: 0.3 }, m: { mental: 6 }, stake: { charities: 1, hospital: 1 } }, [
      multi('parts', 'What it includes', [
        { label: 'Naloxone in public buildings', w: 1 },
        { label: 'A visit after every overdose', w: 1.5 },
        { label: 'Drug-checking strips', w: 0.8, h: 2, soc: -0.4, add: { appeal: { seniors: -0.4 } } },
      ], [0, 1]),
      RUN_BY([{ label: 'The fire department', add: { stake: { fire: 1 } } }]),
    ], { pos: { soc: -0.3 } }),
  designed('foodInspections', 'health', 'Restaurant inspections', 'Clean kitchens, checked and graded.',
    { cost: 2, ind: { health: 0.6 }, m: { prevention: 5 }, stake: { hospitality: -1.5 } }, [
      RIGOR('Scrutiny'),
      PENALTY,
      pick('grades', 'Grades in the window', [
        { label: 'No' },
        { label: 'A letter grade on the door', note: 'Diners read it. Owners fear it.', e: 1.3, h: 1.5, add: { ind: { trust: 0.3 } } },
      ]),
    ], { pos: { econ: -0.2 } }),
  designed('smokeFree', 'health', 'Smoke-free places', 'Where you may not smoke or vape.',
    { ind: { health: 0.8 }, m: { prevention: 4 }, appeal: { seniors: 0.3, business: -0.4, workers: -0.3 }, stake: { hospitality: -1 } }, [
      multi('where', 'Where', [
        { label: 'Parks and playgrounds', w: 1, h: 0.4 },
        { label: 'Restaurant patios', w: 1 },
        { label: 'Apartment buildings', w: 1, h: 2, add: { appeal: { renters: -0.4 } } },
      ], [0, 1]),
      PENALTY,
    ], { pos: { soc: -0.2 } }),

  // Social
  designed('basicIncome', 'social', 'Guaranteed income pilot', 'A monthly payment, no strings, for some families.',
    { cost: 10, ind: { safetyNet: 2, health: 0.4 }, m: { food: 4, childcare: 2 }, appeal: { workers: 1.5, affluent: -0.8 }, stake: { charities: 2 } }, [
      level('amount', 'Each month', 250, 1000, 250, 500, '$'),
      level('families', 'Families', 100, 2000, 100, 500, ''),
      pick('strings', 'Conditions', [
        { label: 'None' },
        { label: 'Work, study or care for someone', e: 0.85, h: 0.6, econ: 0.4 },
      ]),
    ], { pos: { econ: -0.7 } }),
  designed('workFirst', 'social', 'Work-first job placement', 'Help with a job, and a job before more help.',
    { cost: 5, ind: { economy: 0.6, safetyNet: 0.4 }, m: { jobs: 3 }, appeal: { middle: 0.6, workers: -0.2 }, stake: { chamber: 1.5, charities: -1 } }, [
      pick('jobs', 'Where the jobs are', [
        { label: 'Private employers' },
        { label: 'City crews: parks, cleaning, painting', c: 1.8, e: 1.2, add: { ind: { parks: 0.5 }, stake: { cityWorkers: -1 } } },
      ]),
      pick('rule', 'If someone will not take a job', [
        { label: 'Nothing changes', h: 0.4, e: 0.7 },
        { label: 'City help is cut', h: 1.6, e: 1.1, soc: 0.3 },
      ], 1),
    ], { pos: { econ: 0.5, soc: 0.2 } }),
  designed('mealsOnWheels', 'social', 'Meals on wheels', 'Hot meals brought to the door of people who cannot get out.',
    { cost: 4, ind: { safetyNet: 1, health: 0.5 }, m: { seniorCare: 7, food: 2 }, appeal: { seniors: 1.5 }, stake: { seniorsCouncil: 2, charities: 1 } }, [
      level('meals', 'Meals a week', 3, 14, 1, 7, ''),
      RUN_BY(),
      WHERE(),
    ]),

  // Housing: new homes
  designed('permitFastTrack', 'housing', 'Fast building permits', 'An answer on a building plan in weeks, not years.',
    { cost: 2, set: { build: 0.4 }, ind: { economy: 0.4 }, m: { supply: 7 }, appeal: { renters: 0.5, business: 0.6 }, stake: { builders: 3, neighbors: -1 } }, [
      pick('target', 'Answer within', [
        { label: '90 days', c: 0.6, e: 0.55 },
        { label: '60 days' },
        { label: '30 days', c: 1.6, e: 1.4, h: 1.3 },
      ], 1),
      multi('for', 'For', [
        { label: 'Affordable homes', w: 1.5, add: { m: { affordability: 1 } } },
        { label: 'Apartment buildings', w: 1.5 },
        { label: 'Houses', w: 1 },
        { label: 'Offices and shops', w: 0.8, add: { m: { smallBiz: 1 } } },
      ]),
      pick('how', 'How', [
        { label: 'Hire more planners' },
        { label: 'Private plan checkers', note: 'Builders pay; faster, and some worry about corners cut.', c: 0.6, e: 0.95, econ: 0.3, add: { stake: { cityWorkers: -1 } } },
        { label: 'Pre-approved designs', c: 0.4, e: 0.75 },
      ]),
    ], { pos: { econ: 0.3 } }),
  designed('buildingCode', 'housing', 'Building standards', 'How well new homes must be built: insulation, fire safety, access.',
    { cost: 1, set: { build: -0.25 }, ind: { environment: 1, safety: 0.3 }, m: { homeQuality: 6, supply: -3 }, stake: { builders: -2, greens: 2 } }, [
      pick('level', 'Standard', [
        { label: 'A notch above the state code', e: 0.5, h: 0.4 },
        { label: 'High efficiency and safety' },
        { label: 'Near net-zero', e: 1.4, h: 1.7, add: { m: { climate: 2 } } },
      ], 1),
      multi('applies', 'Applies to', [
        { label: 'New homes', w: 2 },
        { label: 'Major renovations', w: 1, h: 1.4 },
      ], [0]),
      pick('phase', 'When', [
        { label: 'Next year' },
        { label: 'Phased in over three years', e: 0.85, h: 0.6 },
      ], 1),
    ], { pos: { econ: -0.3 } }),
  designed('parkingRules', 'housing', 'Parking rules for new buildings', 'Fewer required parking spaces, so more of each lot is homes.',
    { set: { build: 0.3 }, m: { supply: 4, traffic: -1 }, appeal: { renters: 0.4, seniors: -0.4, owners: -0.3 }, stake: { builders: 2, neighbors: -2 } }, [
      pick('change', 'The change', [
        { label: 'Halved near bus and rail stops', e: 0.5, h: 0.4 },
        { label: 'Halved everywhere' },
        { label: 'No minimum at all', e: 1.6, h: 1.9 },
      ], 1),
    ], { pos: { soc: -0.2 } }),
  designed('publicLand', 'housing', 'Public land for homes', 'Empty city lots handed over to be built on.',
    { cost: 1, set: { build: 0.3 }, m: { supply: 5, affordability: 2 }, appeal: { renters: 0.6 }, stake: { builders: 2, neighbors: -1.5 }, local: -0.3 }, [
      pick('who', 'Who builds', [
        { label: 'Market developers, sold to the best bid', note: 'Money for the city and homes at market prices.', add: { rev: 2, m: { affordability: -1 } }, econ: 0.4 },
        { label: 'Nonprofit builders, mostly affordable' },
        { label: 'The city builds and rents it out', c: 3, e: 1.2, add: { m: { affordability: 2 }, stake: { tenants: 2, builders: -1 } }, econ: -0.5 },
      ], 1),
      WHERE(),
    ], { capital: 15, months: 12 }),
  // Housing: affordability
  designed('vouchers', 'housing', 'Rent vouchers', 'The city pays part of the rent for families who cannot.',
    { cost: 12, ind: { safetyNet: 1.5 }, set: { homeless: -1.5 }, m: { affordability: 4 }, appeal: { workers: 1.2 }, stake: { tenants: 3, landlords: 1 } }, [
      level('share', 'Share of rent paid', 20, 70, 10, 40, '%'),
      pick('who', 'Who gets one', [
        { label: 'Families with children' },
        { label: 'Seniors and people with a disability', add: { appeal: { seniors: 0.6 } } },
        { label: 'Anyone under half the median income', c: 1.5, e: 1.2 },
      ]),
      pick('accept', 'Landlords', [
        { label: 'May say no' },
        { label: 'Must accept vouchers', e: 1.2, add: { stake: { landlords: -2.5 } } },
      ]),
    ], { pos: { econ: -0.5 } }),
  designed('landTrust', 'housing', 'Community land trust', 'The land is held in trust, so homes on it stay affordable for good.',
    { cost: 2, m: { affordability: 3 }, ind: { cohesion: 0.8 }, appeal: { workers: 0.8, young: 0.5 }, stake: { tenants: 2, charities: 1 } }, [
      level('homes', 'Homes a year', 10, 200, 10, 50, ''),
      WHERE(),
    ], { pos: { econ: -0.4 }, capital: 20, months: 6 }),
  // Housing: quality
  designed('retrofits', 'housing', 'Home energy upgrades', 'Insulation, windows and heat pumps for older homes.',
    { cost: 6, ind: { environment: 1, health: 0.3 }, m: { homeQuality: 5, climate: 2 }, appeal: { middle: 0.6 }, stake: { greens: 2, builders: 1 } }, [
      pick('form', 'How', [
        { label: 'Grants' },
        { label: 'Low-interest loans', c: 0.35, e: 0.7 },
        { label: 'Required when a home is sold', note: 'Costs the city little; sellers pay.', c: 0.15, e: 1, h: 2, add: { appeal: { owners: -1 } } },
      ]),
      multi('homes', 'Which homes', [
        { label: 'Owner-occupied', w: 1 },
        { label: 'Rentals', w: 1, add: { appeal: { renters: 0.4 }, stake: { landlords: -1 } } },
      ]),
      WHERE(),
    ]),
  designed('blight', 'housing', 'Vacant and dangerous buildings', 'Owners must fix them, or lose them.',
    { cost: 2, ind: { safety: 0.6 }, m: { homeQuality: 4, street: 1 }, appeal: { middle: 0.4 }, stake: { neighbors: 2, landlords: -1 }, local: 0.6 }, [
      PENALTY,
      pick('then', 'If they do not', [
        { label: 'Board it up' , e: 0.6 },
        { label: 'Demolish it', add: { m: { supply: -0.5 } } },
        { label: 'Sell it to a land bank to fix up', c: 1.6, e: 1.2, add: { m: { supply: 1 } } },
      ], 2),
      WHERE(),
    ]),
  // Housing: homelessness
  designed('outreach', 'housing', 'Street outreach teams', 'Caseworkers who go to people instead of waiting for them.',
    { cost: 4, set: { homeless: -1.5 }, ind: { safetyNet: 0.6 }, m: { shelter: 6 }, stake: { charities: 2 } }, [
      level('teams', 'Teams', 1, 10, 1, 3, ''),
      RUN_BY([{ label: 'With a police officer', note: 'Faster to move camps; less trusted.', c: 1.2, e: 0.9, soc: 0.3, add: { stake: { police: 1, charities: -1 } } }]),
      WHERE(),
    ]),
  designed('tinyHomes', 'housing', 'Tiny-home villages', 'Small cabins with locks and a caseworker, on city land.',
    { cost: 5, set: { homeless: -2.5 }, m: { shelter: 8 }, stake: { charities: 2, neighbors: -2 }, local: -1.2 }, [
      level('cabins', 'Cabins', 25, 300, 25, 100, ''),
      RUN_BY(),
      WHERE(),
    ], { capital: 8, months: 4, minPop: 15000 }),
  designed('campingBan', 'housing', 'Camping enforcement', 'Tents cleared from parks and sidewalks.',
    { cost: 3, set: { homeless: 0.5 }, ind: { parks: 1, safety: 0.4 }, m: { shelter: -4, green: 2 }, appeal: { business: 0.8, seniors: 0.6, young: -0.6 }, stake: { charities: -2, neighbors: 2, chamber: 1 } }, [
      pick('first', 'Before a camp is cleared', [
        { label: 'A day’s notice', h: 1.5 },
        { label: 'A shelter bed offered first', note: 'Slower. Fewer people simply move one block.', c: 1.4, e: 0.9, h: 0.6, add: { set: { homeless: -0.8 } } },
      ], 1),
      multi('where', 'Where', [
        { label: 'Parks', w: 1 },
        { label: 'Sidewalks downtown', w: 1, add: { m: { downtown: 1 } } },
        { label: 'Everywhere', w: 1, h: 1.6 },
      ], [0, 1]),
    ], { pos: { soc: 0.6 } }),

  // Education
  designed('classSize', 'education', 'Smaller classes', 'More teachers, fewer children in each room.',
    { cost: 18, ind: { schools: 3 }, m: { elementary: 6, secondary: 3 }, appeal: { middle: 1, workers: 0.6 }, stake: { teachers: 4, parents: 3 } }, [
      pick('size', 'Largest class', [
        { label: '26 children', c: 0.5, e: 0.5 },
        { label: '22 children' },
        { label: '18 children', c: 1.8, e: 1.5 },
      ], 1),
      multi('grades', 'Grades', [
        { label: 'Kindergarten to third', w: 2 },
        { label: 'Fourth to eighth', w: 1.5 },
        { label: 'High school', w: 1 },
      ], [0]),
    ], { pos: { econ: -0.3 } }),
  designed('schoolSafety', 'education', 'Safety staff in schools', 'Someone at the door, and someone to call.',
    { cost: 4, ind: { safety: 0.5 }, m: { secondary: 1, street: 1 }, appeal: { seniors: 0.5, young: -0.5 }, stake: { parents: 1 } }, [
      pick('who', 'Who', [
        { label: 'Police officers', note: 'Armed and trained. Some students stop talking to them.', add: { stake: { police: 2 }, appeal: { young: -0.4 } }, soc: 0.4 },
        { label: 'Unarmed safety staff', h: 0.5, e: 0.75 },
        { label: 'Counselors instead', note: 'Help before trouble starts.', e: 0.6, h: 0.2, add: { m: { mental: 3 }, stake: { teachers: 1 } }, soc: -0.4 },
      ], 1),
      level('cover', 'Schools covered', 25, 100, 25, 100, '%'),
    ]),
  designed('summerSchool', 'education', 'Summer learning', 'Five weeks in July so children do not slide back.',
    { cost: 5, ind: { schools: 1.2, safety: 0.3 }, m: { elementary: 4, secondary: 2 }, appeal: { workers: 0.8 }, stake: { teachers: 1, parents: 2 } }, [
      level('weeks', 'Weeks', 2, 8, 1, 5, ' weeks'),
      pick('who', 'Who comes', [
        { label: 'Children who are behind' },
        { label: 'Anyone who signs up', c: 1.6, e: 1.2, add: { appeal: { middle: 0.4 } } },
      ]),
      RUN_BY(),
    ]),

  // Parks & culture
  designed('gardens', 'parks', 'Community gardens', 'Vacant lots turned into plots anyone can rent.',
    { cost: 1, ind: { parks: 0.8, cohesion: 0.8, environment: 0.4 }, m: { green: 3, food: 1 }, appeal: { seniors: 0.4, young: 0.3 }, stake: { greens: 1, neighbors: 1 }, local: 0.6 }, [
      level('plots', 'Gardens', 2, 30, 2, 8, ''),
      RUN_BY(),
      WHERE(),
    ]),
  designed('parkRangers', 'parks', 'Park rangers', 'Uniformed staff who keep parks clean and safe.',
    { cost: 3, ind: { parks: 1, safety: 0.4 }, m: { green: 4 }, appeal: { seniors: 0.6, middle: 0.4 }, stake: { neighbors: 1 } }, [
      level('rangers', 'Rangers', 2, 30, 2, 8, ''),
      pick('role', 'Their job', [
        { label: 'Help and cleanup' },
        { label: 'Enforce the rules, with fines', h: 1.6, e: 1.1, soc: 0.3, add: { rev: 0.5 } },
      ]),
      WHERE(),
    ]),

  // Streets
  designed('potholes', 'streets', 'Pothole promise', 'Report a pothole, and it is filled within days.',
    { cost: 4, ind: { roads: 1.2, trust: 0.6 }, m: { pavement: 5, services: 2 }, appeal: { middle: 0.5, seniors: 0.4 }, stake: { cityWorkers: 1 } }, [
      pick('days', 'Filled within', [
        { label: 'A week', c: 0.6, e: 0.7 },
        { label: 'Three days' },
        { label: 'One day', c: 1.7, e: 1.25 },
      ], 1),
      RUN_BY(),
    ]),
  designed('calming', 'streets', 'Traffic calming', 'Humps, raised crossings and narrower lanes where cars speed.',
    { cost: 2, ind: { safety: 0.8, roads: -0.2 }, m: { traffic: -1, street: 2 }, appeal: { seniors: 0.5, middle: 0.3 }, stake: { neighbors: 2 }, local: 0.8 }, [
      multi('tools', 'Tools', [
        { label: 'Speed humps', w: 1 },
        { label: 'Raised crossings', w: 1, add: { ind: { safety: 0.2 } } },
        { label: 'Narrower lanes', w: 1, h: 1.5 },
      ], [0, 1]),
      WHERE(),
    ], { capital: 4, months: 3 }),

  // Transit
  designed('reducedFares', 'transit', 'Reduced fares', 'Cheaper rides for some riders.',
    { cost: 5, ind: { transit: 1, safetyNet: 0.6 }, m: { bus: 2 }, appeal: { workers: 0.6, young: 0.6, seniors: 0.4 }, stake: { riders: 3 } }, [
      level('discount', 'Discount', 25, 100, 25, 50, '%'),
      multi('who', 'Who', [
        { label: 'Students', w: 1, add: { appeal: { young: 0.4 } } },
        { label: 'Seniors', w: 1, add: { appeal: { seniors: 0.4 } } },
        { label: 'Low-income riders', w: 1.5 },
      ]),
    ], { pos: { econ: -0.3 } }),
  designed('microtransit', 'transit', 'On-demand vans', 'Book a shared van by phone where buses do not go.',
    { cost: 5, ind: { transit: 1.5 }, m: { bus: 4 }, appeal: { seniors: 0.6, workers: 0.4 }, stake: { riders: 1 } }, [
      level('vans', 'Vans', 2, 30, 2, 8, ''),
      RUN_BY([{ label: 'A ride-hail company', c: 0.7, e: 0.9, econ: 0.3, add: { stake: { transitWorkers: -2 } } }]),
      WHERE(),
    ], { maxPop: 200000 }),

  // Economy
  designed('bid', 'economy', 'Business improvement districts', 'Shops in an area pay a little extra for cleaning, security and events.',
    { cost: 0.5, ind: { economy: 0.6, safety: 0.3 }, m: { downtown: 6, smallBiz: 2 }, appeal: { business: 0.3 }, stake: { chamber: 2, hospitality: 1 }, local: 0.8 }, [
      pick('services', 'What it pays for', [
        { label: 'Cleaning and safety ambassadors' },
        { label: 'Marketing and events', add: { m: { arts: 1 } } },
        { label: 'Both', c: 1.6, e: 1.4 },
      ]),
      WHERE('business'),
    ]),
  designed('emptyShops', 'economy', 'Pop-up shops in empty storefronts', 'Cheap short leases for new businesses in vacant shops.',
    { cost: 2, ind: { economy: 0.5 }, m: { downtown: 4, smallBiz: 3 }, appeal: { young: 0.5 }, stake: { chamber: 1, landlords: 0.5 }, local: 0.5 }, [
      level('shops', 'Storefronts', 2, 30, 2, 8, ''),
      WHERE('business'),
    ]),

  // Environment
  designed('pollution', 'environment', 'Pollution limits', 'What factories, depots and building sites may put into the air.',
    { cost: 2, ind: { environment: 1.5, health: 0.6, economy: -0.4 }, m: { air: 7 }, appeal: { young: 0.5, business: -0.8 }, stake: { greens: 3, chamber: -2 } }, [
      multi('sources', 'Sources', [
        { label: 'Factories', w: 1.5 },
        { label: 'Truck depots', w: 1 },
        { label: 'Construction dust', w: 0.6, add: { stake: { builders: -1 } } },
      ]),
      RIGOR('How strict'),
      PENALTY,
    ], { pos: { econ: -0.4 } }),
  designed('stormwater', 'environment', 'Rain gardens and green roofs', 'Soak up storm water where it falls.',
    { cost: 3, ind: { environment: 1 }, m: { climate: 5, cleanWater: 3 }, stake: { greens: 2 }, local: 0.5 }, [
      pick('how', 'How', [
        { label: 'City-built rain gardens' },
        { label: 'Required on new buildings', c: 0.2, e: 0.8, add: { stake: { builders: -1.5 }, set: { build: -0.05 } } },
        { label: 'Rebates for homeowners', c: 0.7, e: 0.7, add: { appeal: { owners: 0.4 } } },
      ]),
      WHERE(),
    ]),

  // Civic
  designed('lobbyRules', 'civic', 'Lobbying and gift rules', 'Who met whom, and who paid for lunch, in public.',
    { cost: 0.5, ind: { trust: 2 }, m: { openness: 7 }, stake: { chamber: -1, builders: -1 } }, [
      RIGOR('Disclosure'),
      PENALTY,
      pick('gifts', 'Gifts to officials', [
        { label: 'Up to $250 a year' },
        { label: 'None at all', e: 1.2, h: 1.2 },
      ]),
    ], { pos: { econ: -0.1 } }),
  designed('councilStreams', 'civic', 'Meetings online and in the evening', 'Council meetings streamed, recorded, and held when people can come.',
    { cost: 0.5, ind: { trust: 1.2 }, m: { openness: 5, fairness: 1 }, appeal: { workers: 0.3 } }, [
      multi('parts', 'What changes', [
        { label: 'Live streaming', w: 1 },
        { label: 'Evening meetings', w: 1 },
        { label: 'Public comment by video', w: 0.6 },
      ]),
    ]),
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
