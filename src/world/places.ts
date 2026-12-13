// Five states and eleven places. States are real; towns, cities and people are fictional.
import { NATION } from './nation';
import { STATE_PLACES } from './statehouses';
import type { DistrictDef, GroupId, IndicatorId, PlaceDef, StateDef } from './types';

export const STATES: StateDef[] = [
  {
    id: 'NY', name: 'New York', region: 'Northeast', lean: -0.3, aid: 260,
    line: 'High taxes, generous state aid, strong local government.',
    locks: {},
  },
  {
    id: 'OH', name: 'Ohio', region: 'Midwest', lean: 0.2, aid: 150,
    line: 'Old industry, tight budgets, a statehouse that keeps cities on a short leash.',
    locks: {
      rent: { max: 0, why: 'Ohio law forbids local rent control.' },
      minWage: { max: 0, why: 'Ohio law forbids a local minimum wage.' },
    },
  },
  {
    id: 'GA', name: 'Georgia', region: 'South', lean: 0.25, aid: 110,
    line: 'Fast growth, low taxes, and state law that overrides local choices.',
    locks: {
      rent: { max: 0, why: 'Georgia law forbids local rent control.' },
      minWage: { max: 0, why: 'Georgia law forbids a local minimum wage.' },
      sanctuary: { max: 1, why: 'Georgia law bans sanctuary policies.' },
      cannabis: { max: 1, why: 'Georgia allows medical use only.' },
    },
  },
  {
    id: 'WA', name: 'Washington', region: 'West', lean: -0.25, aid: 180,
    line: 'Tech money, no income tax, big ambitions on climate and housing.',
    locks: { rent: { max: 1, why: 'Washington law allows stabilization but not strict rent control.' } },
  },
  {
    id: 'VT', name: 'Vermont', region: 'Small state', lean: -0.35, aid: 220,
    line: 'Small towns, town meetings, old people and old roads.',
    locks: {},
  },
];

type Ind = Record<IndicatorId, number>;
const ind = (economy: number, safety: number, health: number, schools: number, roads: number, parks: number, transit: number, environment: number, safetyNet: number, cohesion: number, trust: number): Ind =>
  ({ economy, safety, health, schools, roads, parks, transit, environment, safetyNet, cohesion, trust, standing: 50 });
const mix = (workers: number, middle: number, affluent: number, seniors: number, young: number, business: number): Record<GroupId, number> =>
  ({ workers, middle, affluent, seniors, young, business });
const d = (name: string, weight: number, skew: Partial<Record<GroupId, number>>, member: string): DistrictDef =>
  ({ id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, weight, skew, member });

export const PLACES: PlaceDef[] = [
  {
    id: 'maple-hollow', name: 'Maple Hollow', state: 'NY', kind: 'town', title: 'Town Supervisor',
    archetype: 'Small suburban town', difficulty: 1, pop: 9400, lean: -0.05,
    blurb: 'Tree-lined streets forty minutes from the city. Good schools, a train station, a diner everyone knows.',
    tension: 'It works. The danger is breaking it, and the neighbors fight every new building.',
    shares: mix(0.14, 0.36, 0.2, 0.2, 0.05, 0.05),
    districts: [
      d('Station Village', 0.22, { young: 2.2, workers: 1.6, business: 1.6 }, 'Carol Whitman'),
      d('Orchard Hill', 0.2, { affluent: 2, seniors: 1.1, workers: 0.3 }, 'Peter Lindholm'),
      d('Maple Street', 0.2, { middle: 1.4 }, 'Janet Okonkwo'),
      d('Brookside', 0.2, { seniors: 1.6, middle: 1.1 }, 'Frank Castellano'),
      d('Mill Pond', 0.18, { workers: 1.9, middle: 1 }, 'Denise Abrams'),
    ],
    ind: ind(60, 72, 62, 74, 58, 64, 38, 66, 55, 66, 58),
    price: 118, homeless: 4, demandTrend: 0.4, trends: {}, value: 95000, costFactor: 1.1, needs: {},
    balance: 0.01, reserve: 0.16, mood: 60,
    settings: { propertyTax: 4, zoning: 1 },
    mayor: { name: 'Supervisor Helen Brandt', party: 'D', econ: 0.1, soc: 0 },
    tags: ['snow', 'suburb'],
  },
  {
    id: 'ashford-heights', name: 'Ashford Heights', state: 'NY', kind: 'town', title: 'Town Supervisor',
    archetype: 'Large suburban town', difficulty: 2, pop: 52000, lean: -0.15,
    blurb: 'An inner suburb that filled up in the 1960s. Strip malls, apartment blocks by the parkway, split-levels behind them.',
    tension: 'More people want in every year. Traffic, taxes and old pipes are what everyone talks about.',
    shares: mix(0.22, 0.32, 0.14, 0.16, 0.1, 0.06),
    districts: [
      d('Parkway Corridor', 0.24, { workers: 1.9, young: 1.7, middle: 0.6 }, 'Luis Ferreira'),
      d('Ashford Center', 0.2, { business: 1.8, young: 1.3 }, 'Rachel Stein'),
      d('The Heights', 0.18, { affluent: 2.4, workers: 0.3 }, 'Douglas Avery'),
      d('Fairview', 0.2, { middle: 1.4, seniors: 1.2 }, 'Maureen Doyle'),
      d('South Ashford', 0.18, { seniors: 1.5, middle: 1.2 }, 'Anthony Russo'),
    ],
    ind: ind(62, 64, 60, 66, 50, 55, 46, 56, 52, 56, 50),
    price: 125, homeless: 9, demandTrend: 1.2, trends: { roads: -0.5 }, value: 85000, costFactor: 1.1, needs: { roads: 1.1 },
    balance: 0, reserve: 0.1, mood: 55,
    settings: { propertyTax: 4, zoning: 1 },
    mayor: { name: 'Supervisor Tom Gallagher', party: 'D', econ: -0.1, soc: -0.1 },
    tags: ['snow', 'suburb'],
  },
  {
    id: 'pine-notch', name: 'Pine Notch', state: 'NY', kind: 'town', title: 'Town Supervisor',
    archetype: 'Rural mountain town', difficulty: 2, pop: 3600, lean: 0.35,
    blurb: 'A crossroads in the Adirondacks: a general store, a volunteer fire company, ninety miles of town road.',
    tension: 'Too few people, too many miles of road. The young leave and the clinic is failing.',
    shares: mix(0.3, 0.22, 0.06, 0.26, 0.08, 0.08),
    districts: [
      d('The Notch', 0.26, { business: 1.8, workers: 1.2 }, 'Earl Tibbetts'),
      d('Lake Road', 0.18, { affluent: 3, seniors: 1.2 }, 'Margaret Voss'),
      d('Sawmill Flats', 0.2, { workers: 1.7, young: 1.3 }, 'Dale Kimball'),
      d('North Hollow', 0.18, { seniors: 1.5 }, 'Ruth Haskins'),
      d('Blue Ridge Road', 0.18, { middle: 1.5, seniors: 1.1 }, 'Wayne Purdy'),
    ],
    ind: ind(40, 66, 42, 50, 44, 70, 15, 80, 42, 68, 55),
    price: 88, homeless: 3, demandTrend: -0.3, trends: { economy: -0.5, health: -0.6 }, value: 55000, costFactor: 1.15, needs: { roads: 1.5, fire: 1.3, transit: 0.4 },
    balance: -0.01, reserve: 0.08, mood: 53,
    settings: { propertyTax: 3, regulation: 3, green: 0, transit: 1, social: 1 },
    mayor: { name: 'Supervisor Hank Dufresne', party: 'R', econ: 0.4, soc: 0.5 },
    tags: ['snow', 'rural'],
  },
  {
    id: 'millhaven', name: 'Millhaven', state: 'OH', kind: 'city', title: 'Mayor',
    archetype: 'Industrial city', difficulty: 3, pop: 140000, lean: 0,
    blurb: 'Steel and auto parts built it. Half the plants are gone; the ones left run two shifts instead of three.',
    tension: 'Jobs and people are leaving, the tax base shrinks every year, and the budget is in the red.',
    shares: mix(0.36, 0.24, 0.06, 0.18, 0.1, 0.06),
    districts: [
      d('Downtown', 0.12, { young: 2, business: 2 }, 'Marcus Bell'),
      d('Foundry Row', 0.16, { workers: 1.7 }, 'Teresa Kowalczyk'),
      d('East Yards', 0.16, { workers: 1.8, young: 1.1 }, 'Darnell Price'),
      d('Polish Hill', 0.14, { seniors: 1.7, workers: 1.1 }, 'Stan Wisniewski'),
      d('Lakeview', 0.14, { middle: 1.6 }, 'Karen Pruitt'),
      d('University Park', 0.12, { young: 2.2, affluent: 1.4 }, 'Amira Haddad'),
      d('Ridgewood', 0.16, { middle: 1.4, affluent: 2.2, workers: 0.5 }, 'Bill Hargrove'),
    ],
    ind: ind(38, 42, 46, 44, 40, 44, 44, 40, 44, 46, 40),
    price: 78, homeless: 16, demandTrend: -0.9, trends: { economy: -1 }, value: 42000, costFactor: 0.95, needs: { police: 1.15, social: 1.15 },
    balance: -0.03, reserve: 0.04, mood: 47,
    moods: { workers: 43, business: 44 },
    settings: { propertyTax: 4, businessTax: 3, policing: 2, econdev: 1, parks: 1 },
    mayor: { name: 'Mayor Ron Pavlik', party: 'D', econ: -0.3, soc: 0.2 },
    tags: ['snow', 'urban'],
  },
  {
    id: 'oberfield', name: 'Oberfield', state: 'OH', kind: 'city', title: 'Mayor',
    archetype: 'College town', difficulty: 2, pop: 31000, lean: -0.3,
    blurb: 'A brick main street, a liberal arts college on the hill, and landlords who rent every porch by the room.',
    tension: 'Students against homeowners: rentals, noise, nightlife, and who the town is really for.',
    shares: mix(0.16, 0.22, 0.1, 0.12, 0.34, 0.06),
    districts: [
      d('College Hill', 0.24, { young: 2.2, middle: 0.4, seniors: 0.3 }, 'Noah Feldman'),
      d('Main Street', 0.18, { business: 2.2, young: 1.2 }, 'Linda Marsh'),
      d('Elmwood', 0.2, { middle: 1.8, affluent: 1.6, young: 0.4 }, 'Gregory Tate'),
      d('Southgate', 0.2, { workers: 2, young: 0.8 }, 'Yolanda Brooks'),
      d('Prairie View', 0.18, { seniors: 2.2, middle: 1.3, young: 0.3 }, 'Harold Jensen'),
    ],
    ind: ind(56, 64, 60, 68, 52, 62, 55, 62, 54, 54, 52),
    price: 108, homeless: 6, demandTrend: 0.8, trends: {}, value: 60000, costFactor: 0.95, needs: {},
    balance: 0, reserve: 0.1, mood: 54,
    moods: { young: 50, seniors: 50 },
    settings: { green: 2, streets: 2, str: 0, culture: 3 },
    mayor: { name: 'Mayor Ellen Sorkin', party: 'D', econ: -0.4, soc: -0.5 },
    tags: ['snow', 'urban'],
  },
  {
    id: 'oakmont', name: 'Oakmont', state: 'GA', kind: 'city', title: 'Mayor',
    archetype: 'Southern city', difficulty: 2, pop: 210000, lean: 0.05,
    blurb: 'A river city growing in every direction: new subdivisions, a logistics hub, a downtown that empties at six.',
    tension: 'Low taxes and thin services. Growth pays the bills until the roads, schools and clinics can’t keep up.',
    shares: mix(0.32, 0.26, 0.1, 0.14, 0.12, 0.06),
    districts: [
      d('Downtown', 0.1, { business: 2.4, young: 1.8 }, 'Renee Carter'),
      d('Riverside', 0.16, { workers: 1.8 }, 'James Whitfield'),
      d('Westgate', 0.16, { workers: 1.6, young: 1.2 }, 'Latoya Simmons'),
      d('Magnolia Park', 0.12, { affluent: 3, seniors: 1.2, workers: 0.3 }, 'Charles Beaumont'),
      d('North Pines', 0.16, { middle: 1.6 }, 'Brad Tolliver'),
      d('Old Mill', 0.14, { seniors: 1.7, workers: 1.1 }, 'Dorothy Hayes'),
      d('Lakeshore', 0.16, { middle: 1.5, affluent: 1.4 }, 'Kevin Driscoll'),
    ],
    ind: ind(62, 48, 46, 48, 44, 50, 28, 50, 40, 50, 46),
    price: 104, homeless: 12, demandTrend: 2.2, trends: { roads: -0.6, schools: -0.4 }, value: 58000, costFactor: 0.9, needs: { transit: 0.7 },
    balance: 0.01, reserve: 0.08, mood: 52,
    settings: { propertyTax: 2, salesTax: 3, regulation: 3, zoning: 3, social: 1, transit: 1, health: 1, policing: 2, streets: 0, green: 0, sanctuary: 0 },
    mayor: { name: 'Mayor Calvin Reeves', party: 'R', econ: 0.5, soc: 0.3 },
    tags: ['heat', 'urban'],
  },
  {
    id: 'twin-forks', name: 'Twin Forks', state: 'GA', kind: 'town', title: 'Mayor',
    archetype: 'Segregated town', difficulty: 3, pop: 18000, lean: 0.15,
    blurb: 'The railroad cuts it in two. West of the tracks: brick homes, the country club, the good school. East: the mostly Black and Latino side, with unpaved alleys and a clinic open two days a week.',
    tension: 'Two towns with one budget. Decades of money spent on one side, and almost no trust across the tracks.',
    shares: mix(0.4, 0.22, 0.08, 0.18, 0.07, 0.05),
    districts: [
      d('East Side', 0.26, { workers: 1.9, young: 1.4, affluent: 0.05, middle: 0.4 }, 'Rev. Samuel Greer'),
      d('Depot Flats', 0.2, { workers: 1.7, seniors: 0.9, affluent: 0.1 }, 'Rosa Delgado'),
      d('Courthouse Square', 0.16, { business: 2.6, middle: 1.2 }, 'Walter Boone'),
      d('West End', 0.2, { middle: 2, seniors: 1.3, workers: 0.3 }, 'Nancy Crawford'),
      d('Pecan Grove', 0.18, { affluent: 4, seniors: 1.5, workers: 0.1 }, 'Thomas Ashby'),
    ],
    ind: ind(44, 46, 44, 42, 46, 44, 20, 54, 38, 24, 34),
    price: 86, homeless: 8, demandTrend: 0, trends: {}, value: 40000, costFactor: 0.88, needs: {},
    balance: 0, reserve: 0.07, mood: 46,
    moods: { workers: 36, young: 40, affluent: 60, middle: 54 },
    settings: { propertyTax: 2, equity: 0, policing: 2, social: 1, health: 1, transit: 0, sanctuary: 0, curfew: 1, open: 0, green: 0, fees: 2 },
    mayor: { name: 'Mayor Buddy Langston', party: 'R', econ: 0.6, soc: 0.7 },
    tags: ['heat', 'rural'],
  },
  {
    id: 'port-sterling', name: 'Port Sterling', state: 'WA', kind: 'city', title: 'Mayor',
    archetype: 'Tech city', difficulty: 3, pop: 380000, lean: -0.55,
    blurb: 'Glass towers by the harbor, software money, light rail, and tents under the freeway.',
    tension: 'The jobs boom never stops and almost nothing gets built. Rents are pushing out everyone who isn’t in tech.',
    shares: mix(0.2, 0.2, 0.2, 0.1, 0.24, 0.06),
    districts: [
      d('Harbor District', 0.12, { business: 2.2, affluent: 1.5, young: 1.2 }, 'Priya Venkataraman'),
      d('Capitol Heights', 0.16, { young: 2, workers: 1 }, 'Jesse Morales'),
      d('Southport', 0.16, { workers: 2.2, young: 1 }, 'Angela Tran'),
      d('Queen’s Hill', 0.14, { affluent: 2.2, seniors: 1.4, workers: 0.3 }, 'Margaret Lowell'),
      d('Greenlake', 0.14, { middle: 1.8, affluent: 1.3 }, 'David Sorensen'),
      d('Industrial Flats', 0.14, { workers: 1.8, business: 1.5 }, 'Ray Castillo'),
      d('Northgate', 0.14, { middle: 1.5, seniors: 1.5 }, 'Susan Hale'),
    ],
    ind: ind(78, 52, 64, 62, 50, 66, 62, 64, 50, 44, 46),
    price: 158, homeless: 46, demandTrend: 2.6, trends: {}, value: 150000, costFactor: 1.25, needs: { social: 1.2, transit: 1.3 },
    balance: 0.02, reserve: 0.12, mood: 51,
    moods: { workers: 40, young: 44, affluent: 60, business: 58 },
    settings: { propertyTax: 2, salesTax: 3, businessTax: 3, zoning: 1, green: 2, minWage: 1, sanctuary: 2, streets: 2, regulation: 1, policing: 0, cannabis: 2, addiction: 1, transit: 3, homeless: 3, inclusion: 1 },
    mayor: { name: 'Mayor Dana Whitlock', party: 'D', econ: -0.5, soc: -0.7 },
    tags: ['urban', 'coast'],
  },
  {
    id: 'juniper-flats', name: 'Juniper Flats', state: 'WA', kind: 'city', title: 'Mayor',
    archetype: 'Booming exurb', difficulty: 2, pop: 44000, lean: 0.2,
    blurb: 'High desert east of the mountains. Ten years ago it was ranches; now it is cul-de-sacs to the horizon.',
    tension: 'Growing faster than its roads and schools. The old-timers want it to stop; the builders have only started.',
    shares: mix(0.26, 0.34, 0.1, 0.14, 0.1, 0.06),
    districts: [
      d('Old Town', 0.18, { seniors: 1.7, business: 1.6 }, 'Bud Larkin'),
      d('Sage Meadows', 0.22, { middle: 1.6 }, 'Stephanie Novak'),
      d('Canyon Rim', 0.16, { affluent: 2.6, middle: 1.1, workers: 0.4 }, 'Craig Mercer'),
      d('Eastgate', 0.24, { workers: 1.7, young: 1.4 }, 'Maria Gutierrez'),
      d('Ranchlands', 0.2, { seniors: 1.3, middle: 1.2, business: 1.3 }, 'Tom Riddell'),
    ],
    ind: ind(58, 64, 50, 52, 42, 48, 18, 56, 46, 56, 50),
    price: 112, homeless: 5, demandTrend: 3, trends: { roads: -0.8, schools: -0.6 }, value: 70000, costFactor: 1, needs: { roads: 1.15 },
    balance: 0.02, reserve: 0.1, mood: 54,
    settings: { propertyTax: 2, zoning: 3, regulation: 3, transit: 0, green: 0, streets: 0 },
    mayor: { name: 'Mayor Gary Holbrook', party: 'R', econ: 0.6, soc: 0.3 },
    tags: ['fire', 'suburb'],
  },
  {
    id: 'granite-falls', name: 'Granite Falls', state: 'VT', kind: 'city', title: 'Mayor',
    archetype: 'Tiny state capital', difficulty: 1, pop: 8200, lean: -0.45,
    blurb: 'A gold dome, a river through the middle, a bookshop, a food co-op. Half the town works for the state.',
    tension: 'Careful, ageing and well run, with very little money to spare. The river floods.',
    shares: mix(0.18, 0.28, 0.12, 0.22, 0.12, 0.08),
    districts: [
      d('State Street', 0.2, { business: 1.8, young: 1.5 }, 'Abigail Thorne'),
      d('The Meadow', 0.2, { middle: 1.5 }, 'Jonas Whitcomb'),
      d('Hill Street', 0.2, { affluent: 2, seniors: 1.2 }, 'Eleanor Pratt'),
      d('River Flats', 0.2, { workers: 2, young: 1.2 }, 'Silas Greenough'),
      d('North Branch', 0.2, { seniors: 1.6, middle: 1.1 }, 'Martha Coolidge'),
    ],
    ind: ind(54, 70, 62, 66, 46, 66, 40, 74, 60, 66, 60),
    price: 110, homeless: 6, demandTrend: 0.3, trends: { roads: -0.3 }, value: 72000, costFactor: 1.05, needs: {},
    balance: 0, reserve: 0.09, mood: 58,
    settings: { propertyTax: 4, green: 2, open: 2, streets: 2, addiction: 1, social: 3 },
    mayor: { name: 'Mayor Ben Aldrich', party: 'D', econ: -0.3, soc: -0.5 },
    tags: ['snow', 'flood'],
  },
  {
    id: 'sugar-gap', name: 'Sugar Gap', state: 'VT', kind: 'town', title: 'Town Manager',
    archetype: 'Ski resort town', difficulty: 2, pop: 4900, lean: -0.2,
    blurb: 'Two ski mountains, one main street, and a thousand houses that are dark from April to November.',
    tension: 'Second homes and nightly rentals own the town. The people who run the lifts and kitchens can’t afford to live in it.',
    shares: mix(0.34, 0.14, 0.18, 0.12, 0.12, 0.1),
    districts: [
      d('The Village', 0.22, { business: 2.2, young: 1.4 }, 'Heidi Brenner'),
      d('Mountain Road', 0.2, { affluent: 2.6, workers: 0.3 }, 'Richard Vanderhoef'),
      d('Lower Gap', 0.22, { workers: 1.9, young: 1.2 }, 'Tyler Marsh'),
      d('Notch Brook', 0.18, { seniors: 2, middle: 1.6 }, 'Agnes Fairbanks'),
      d('Moss Hollow', 0.18, { workers: 1.5, middle: 1.4 }, 'Luke Pelkey'),
    ],
    ind: ind(66, 68, 48, 54, 52, 80, 30, 76, 44, 46, 48),
    price: 150, homeless: 8, demandTrend: 1.5, trends: {}, value: 190000, costFactor: 1.2, needs: { fire: 1.2, roads: 1.2 },
    balance: 0.02, reserve: 0.14, mood: 52,
    moods: { workers: 40, affluent: 62, business: 60 },
    settings: { propertyTax: 1, str: 0, zoning: 1, nightlife: 2, salesTax: 3, green: 2 },
    mayor: { name: 'Manager Paul Estes', party: 'I', econ: 0.4, soc: -0.2 },
    tags: ['snow', 'rural', 'resort'],
  },
];

export const placeDef = (id: string): PlaceDef => {
  const p = PLACES.find((x) => x.id === id) ?? STATE_PLACES.find((x) => x.id === id) ?? (id === NATION.id ? NATION : undefined);
  if (!p) throw new Error(`Unknown place ${id}`);
  return p;
};
export const stateDef = (id: string): StateDef => STATES.find((s) => s.id === id)!;
/** The state as a place you can govern. */
export const statePlace = (stateId: string): PlaceDef => STATE_PLACES.find((x) => x.state === stateId)!;
export const nationPlace = (): PlaceDef => NATION;
export type Tier = 'local' | 'state' | 'nation';
export const tierOf = (p: PlaceDef): Tier => p.level ?? 'local';
/** Bigger than a town: a state or the nation. */
export const isState = (p: PlaceDef) => !!p.level;
export const isNation = (p: PlaceDef) => p.level === 'nation';
const word = (p: PlaceDef, local: string, state: string, nation: string) => (p.level === 'nation' ? nation : p.level === 'state' ? state : local);
/** Words that differ between a town, a state and the nation. */
export const bodyName = (p: PlaceDef) => word(p, 'council', 'legislature', 'Congress');
/** With its article: "the council", "the legislature", "Congress". */
export const theBody = (p: PlaceDef) => (p.level === 'nation' ? 'Congress' : `the ${bodyName(p)}`);
export const memberTitle = (p: PlaceDef) => word(p, 'Council Member', 'Senator', 'Senator');
export const unitName = (p: PlaceDef) => word(p, 'district', 'region', 'state');
export const hallName = (p: PlaceDef) => word(p, 'City Hall', 'the Capitol', 'the White House');
export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const placeWord = (p: PlaceDef) => word(p, 'City', 'State', 'Nation');
