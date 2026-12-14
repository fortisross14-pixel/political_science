// What each policy area is judged by: a headline score, and two to four finer scores.
// A finer score follows its indicator, and the area's programs push it up or down on top.
import type { AreaId, IndicatorId } from './types';

/** The few facts a score is computed from. A rival town has these too, so it can be ranked the same way. */
export interface View {
  ind: Record<IndicatorId, number>;
  /** Home price index (100 is affordable) and rent index. */
  price: number;
  rent: number;
  homeless: number;
  taxProperty: number;
  taxSales: number;
  taxBusiness: number;
  taxIncome: number;
}

/** Which level of government a score belongs to. Each level is judged on its own things. */
export type Tier = 'local' | 'state' | 'nation';

export interface MetricDef {
  id: string;
  /** Left out for a town or city. */
  tier?: 'state' | 'nation';
  area: AreaId;
  name: string;
  line: string;
  /** Where the score sits before programs move it. */
  base: (v: View) => number;
}

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const mix = (...parts: [IndicatorId, number][]) => (v: View) => parts.reduce((a, [i, w]) => a + w * v.ind[i], 0);
const m = (id: string, area: AreaId, name: string, line: string, base: (v: View) => number): MetricDef => ({ id, area, name, line, base });

export const affordability = (v: View) => clamp(100 - (v.rent - 50) * 0.6, 2, 98);
export const lowTaxes = (v: View) => clamp(100 - 30 * v.taxProperty - 8 * v.taxSales - 12 * (v.taxBusiness - 1) - 6 * v.taxIncome, 2, 98);

export const METRICS: MetricDef[] = [
  m('lowTaxes', 'taxes', 'Low taxes', 'How light the tax bill is next to other places', lowTaxes),

  m('response', 'safety', 'Emergency response', 'How fast help arrives', mix(['safety', 0.7], ['health', 0.3])),
  m('street', 'safety', 'Street safety', 'Crime and how safe a walk home feels', mix(['safety', 1])),
  m('policeTrust', 'safety', 'Trust in the police', 'Whether people call them, and believe them', mix(['safety', 0.3], ['cohesion', 0.4], ['trust', 0.3])),

  m('access', 'health', 'Access to care', 'Whether you can see a doctor this week', mix(['health', 1])),
  m('mental', 'health', 'Mental health and addiction', 'Help for the problems nobody sees', mix(['health', 0.7], ['safetyNet', 0.3])),
  m('prevention', 'health', 'Prevention', 'Check-ups, vaccines, clean kitchens', mix(['health', 0.8], ['environment', 0.2])),

  m('food', 'social', 'Food security', 'Whether anyone goes hungry', mix(['safetyNet', 0.8], ['economy', 0.2])),
  m('childcare', 'social', 'Child care', 'Whether parents can find and afford it', mix(['safetyNet', 0.6], ['schools', 0.2], ['economy', 0.2])),
  m('seniorCare', 'social', 'Senior services', 'Company, meals and rides for older people', mix(['safetyNet', 0.6], ['health', 0.4])),

  m('affordability', 'housing', 'Affordability', 'What a home costs next to what people earn', affordability),
  m('supply', 'housing', 'New homes', 'Whether enough homes get built, and how fast', (v) => clamp(0.4 * v.ind.economy + 70 - 0.3 * v.price)),
  m('homeQuality', 'housing', 'Housing quality', 'Heat, wiring, roofs: the state of the homes people have', mix(['economy', 0.5], ['safetyNet', 0.3], ['health', 0.2])),
  m('shelter', 'housing', 'Homeless services', 'Beds and a way back for people on the street', (v) => clamp(0.5 * v.ind.safetyNet + 55 - 2.2 * v.homeless, 2, 98)),

  m('elementary', 'education', 'Elementary schools', 'Reading and maths by age eleven', mix(['schools', 1])),
  m('secondary', 'education', 'Middle and high schools', 'Graduation, test scores, what comes after', mix(['schools', 0.9], ['safety', 0.1])),
  m('college', 'education', 'College and careers', 'Degrees, trades and first jobs', mix(['schools', 0.5], ['economy', 0.5])),
  m('charter', 'education', 'Charter and private schools', 'The alternatives to the district schools', mix(['schools', 0.6], ['economy', 0.4])),

  m('green', 'parks', 'Parks and playgrounds', 'Green space within a short walk', mix(['parks', 0.8], ['environment', 0.2])),
  m('libraries', 'parks', 'Libraries', 'Branches, hours and what is on the shelves', mix(['parks', 0.6], ['schools', 0.4])),
  m('arts', 'parks', 'Arts and events', 'Things to do on a Saturday', mix(['parks', 0.7], ['economy', 0.3])),

  m('pavement', 'streets', 'Pavement', 'Potholes, sidewalks and plowing', mix(['roads', 1])),
  m('water', 'streets', 'Water and sewers', 'Pipes, pressure and what happens in a storm', mix(['roads', 0.7], ['environment', 0.3])),
  m('traffic', 'streets', 'Traffic', 'How long the drive takes', (v) => clamp(0.6 * v.ind.roads + 0.2 * v.ind.transit + 30 - 0.12 * v.ind.economy)),

  m('bus', 'transit', 'Buses', 'Where they go, how often, and whether they come', mix(['transit', 1])),
  m('rail', 'transit', 'Rail', 'Trains, trams and the stations they stop at', (v) => clamp(0.55 * v.ind.transit + 0.15 * v.ind.economy - 2)),
  m('bikes', 'transit', 'Bikes and walking', 'Lanes, docks and getting around without a car', mix(['transit', 0.35], ['parks', 0.3], ['environment', 0.2], ['roads', 0.15])),
  m('stations', 'transit', 'Stops and stations', 'How safe and how clean waiting for a ride is', mix(['transit', 0.5], ['safety', 0.5])),

  m('jobs', 'economy', 'Jobs', 'Work that pays, close to home', mix(['economy', 1])),
  m('smallBiz', 'economy', 'Small business', 'How easy it is to open a shop and keep it open', mix(['economy', 0.8], ['trust', 0.2])),
  m('downtown', 'economy', 'Downtown', 'Full storefronts and people on the street', mix(['economy', 0.6], ['parks', 0.2], ['safety', 0.2])),

  m('air', 'environment', 'Air quality', 'What people breathe', mix(['environment', 1])),
  m('cleanWater', 'environment', 'Clean water', 'Rivers, lakes and what comes out of the tap', mix(['environment', 0.7], ['roads', 0.3])),
  m('climate', 'environment', 'Storm and heat readiness', 'How the place copes with floods, fires and heat waves', mix(['environment', 0.5], ['roads', 0.3], ['safety', 0.2])),

  m('openness', 'civic', 'Open government', 'What residents can see and question', mix(['trust', 1])),
  m('services', 'civic', 'City services', 'Getting a permit, a pothole fixed, an answer', mix(['trust', 0.5], ['roads', 0.5])),
  m('fairness', 'civic', 'Fairness', 'Whether every neighborhood gets its share', mix(['cohesion', 0.8], ['safetyNet', 0.2])),
];

const st = (id: string, area: AreaId, name: string, line: string, base: (v: View) => number): MetricDef => ({ id: `s.${id}`, tier: 'state', area, name, line, base });
const na = (id: string, area: AreaId, name: string, line: string, base: (v: View) => number): MetricDef => ({ id: `n.${id}`, tier: 'nation', area, name, line, base });

/** What a state is judged by. None of this is a mayor's business, and little of it is the president's. */
export const STATE_METRICS: MetricDef[] = [
  st('lowTaxes', 'taxes', 'Tax burden', 'What a household pays the state, next to other states', lowTaxes),
  st('bizClimate', 'taxes', 'Business tax climate', 'Whether a company would rather be here or one state over', (v) => clamp(0.5 * v.ind.economy + 50 - 40 * (v.taxBusiness - 1) - 2 * v.taxIncome)),

  st('crime', 'safety', 'Violent crime', 'How safe the state is, town by town', mix(['safety', 1])),
  st('prisons', 'safety', 'Prisons and re-entry', 'Who is locked up, and whether they come back', mix(['safety', 0.4], ['safetyNet', 0.3], ['cohesion', 0.3])),
  st('troopers', 'safety', 'State police', 'Highways, rural patrols and the crime lab', mix(['safety', 0.7], ['roads', 0.3])),

  st('coverage', 'health', 'Health coverage', 'How many people have insurance', mix(['health', 0.7], ['safetyNet', 0.3])),
  st('ruralCare', 'health', 'Rural hospitals', 'Whether there is an emergency room within an hour', mix(['health', 0.8], ['economy', 0.2])),
  st('publicHealth', 'health', 'Public health', 'Overdoses, vaccines, clean water', mix(['health', 0.7], ['environment', 0.3])),

  st('poverty', 'social', 'Out of poverty', 'How few families are below the line', mix(['safetyNet', 0.6], ['economy', 0.4])),
  st('wages', 'social', 'Wages', 'What an hour of work pays', mix(['economy', 0.6], ['safetyNet', 0.4])),
  st('families', 'social', 'Families and child care', 'Leave, care and help for parents', mix(['safetyNet', 0.7], ['schools', 0.3])),

  st('affordability', 'housing', 'Affordability', 'What a home costs next to what people earn', affordability),
  st('supply', 'housing', 'Homes being built', 'Whether the state lets enough be built', (v) => clamp(0.4 * v.ind.economy + 70 - 0.3 * v.price)),
  st('homeless', 'housing', 'Homelessness', 'People without a home, and what is done about it', (v) => clamp(0.5 * v.ind.safetyNet + 55 - 2.2 * v.homeless, 2, 98)),

  st('k12', 'education', 'Public schools', 'Reading, maths and graduation across every district', mix(['schools', 1])),
  st('university', 'education', 'Public universities', 'The state system: its standing and its price', mix(['schools', 0.5], ['economy', 0.3], ['parks', 0.2])),
  st('workforce', 'education', 'Community colleges and trades', 'Two-year degrees and apprenticeships', mix(['schools', 0.5], ['economy', 0.5])),

  st('stateParks', 'parks', 'State parks', 'Trails, beaches and campgrounds', mix(['parks', 1])),
  st('farmland', 'parks', 'Farms and working land', 'Whether the land stays in farms and forests', mix(['parks', 0.5], ['environment', 0.5])),
  st('tourism', 'parks', 'Tourism', 'Visitors and what they spend', mix(['parks', 0.5], ['economy', 0.5])),

  st('highways', 'streets', 'Highways', 'Pavement, congestion and winter', mix(['roads', 1])),
  st('bridges', 'streets', 'Bridges', 'How many are rated poor', mix(['roads', 0.8], ['trust', 0.2])),
  st('rail', 'streets', 'Rail and transit', 'Trains and buses between and inside cities', mix(['transit', 1])),

  st('jobs', 'economy', 'Jobs', 'Work that pays, across the state', mix(['economy', 1])),
  st('newBiz', 'economy', 'New business', 'Companies started and companies that move in', mix(['economy', 0.8], ['schools', 0.2])),
  st('rural', 'economy', 'The rural economy', 'Main streets far from the big city', mix(['economy', 0.6], ['roads', 0.2], ['health', 0.2])),

  st('power', 'environment', 'Power: cheap and reliable', 'The bill, and whether the lights stay on', mix(['economy', 0.4], ['roads', 0.4], ['environment', 0.2])),
  st('cleanEnergy', 'environment', 'Clean energy', 'How much of the power is carbon-free', mix(['environment', 1])),
  st('water', 'environment', 'Water and air', 'Rivers, aquifers and what people breathe', mix(['environment', 0.7], ['health', 0.3])),

  st('towns', 'civic', 'Health of town budgets', 'Whether cities and towns can pay their way', mix(['trust', 0.5], ['roads', 0.25], ['schools', 0.25])),
  st('openness', 'civic', 'Open government', 'What the public can see and question', mix(['trust', 1])),
  st('elections', 'civic', 'Elections', 'Whether voting is easy and trusted', mix(['trust', 0.6], ['cohesion', 0.4])),
];

/** What a country is judged by. */
export const NATION_METRICS: MetricDef[] = [
  na('lowTaxes', 'taxes', 'Tax burden', 'What Washington takes from a paycheck', lowTaxes),
  na('trade', 'taxes', 'Trade relations', 'Whether the world buys what the country makes', mix(['economy', 0.6], ['standing', 0.4])),

  na('readiness', 'safety', 'Military readiness', 'Whether the forces could fight tomorrow', mix(['standing', 0.5], ['safety', 0.5])),
  na('alliances', 'safety', 'Alliances', 'Who would stand with the country', mix(['standing', 1])),
  na('border', 'safety', 'The border', 'Order at the border', mix(['safety', 0.5], ['cohesion', 0.5])),
  na('veterans', 'safety', 'Veterans’ care', 'What the country does for those who served', mix(['health', 0.5], ['safetyNet', 0.5])),

  na('coverage', 'health', 'Health coverage', 'How many people are insured', mix(['health', 0.7], ['safetyNet', 0.3])),
  na('costs', 'health', 'Cost of care', 'What a prescription or a hospital stay costs', mix(['health', 0.5], ['economy', 0.5])),
  na('medicare', 'health', 'Medicare', 'Care for the old, and how long the fund lasts', mix(['health', 0.6], ['safetyNet', 0.4])),

  na('retirement', 'social', 'Retirement security', 'Social Security and what people have saved', mix(['safetyNet', 1])),
  na('wages', 'social', 'Wages', 'What an hour of work pays', mix(['economy', 0.6], ['safetyNet', 0.4])),
  na('poverty', 'social', 'Out of poverty', 'How few families are below the line', mix(['safetyNet', 0.6], ['economy', 0.4])),

  na('affordability', 'housing', 'Affordability', 'What a home costs next to what people earn', affordability),
  na('supply', 'housing', 'Homes being built', 'Whether the country builds enough', (v) => clamp(0.4 * v.ind.economy + 70 - 0.3 * v.price)),

  na('schools', 'education', 'Schools', 'How American children do next to the world’s', mix(['schools', 1])),
  na('collegeCost', 'education', 'Cost of college', 'Tuition and what graduates owe', mix(['schools', 0.5], ['safetyNet', 0.5])),
  na('research', 'education', 'Science and research', 'Laboratories, patents, the next industry', mix(['schools', 0.5], ['economy', 0.5])),

  na('parks', 'parks', 'National parks', 'The parks and how well they are kept', mix(['parks', 1])),
  na('lands', 'parks', 'Public lands', 'What is drilled, grazed, logged and protected', mix(['parks', 0.6], ['environment', 0.4])),

  na('roads', 'streets', 'Roads and bridges', 'The interstates and what holds them up', mix(['roads', 1])),
  na('rail', 'streets', 'Rail', 'Passenger and freight', mix(['transit', 1])),
  na('grid', 'streets', 'Ports, grid and broadband', 'What everything else runs on', mix(['roads', 0.5], ['economy', 0.5])),

  na('jobs', 'economy', 'Jobs', 'Whether there is work', mix(['economy', 1])),
  na('industry', 'economy', 'Manufacturing', 'What the country still makes', mix(['economy', 0.7], ['standing', 0.3])),
  na('innovation', 'economy', 'New industries', 'Start-ups, chips, the things that come next', mix(['economy', 0.6], ['schools', 0.4])),

  na('emissions', 'environment', 'Emissions', 'What the country puts in the air', mix(['environment', 1])),
  na('energyPrice', 'environment', 'Energy prices', 'Gasoline and the power bill', mix(['economy', 0.6], ['roads', 0.4])),
  na('disaster', 'environment', 'Disaster readiness', 'Fires, floods, hurricanes and what happens after', mix(['environment', 0.4], ['roads', 0.3], ['safety', 0.3])),

  na('trust', 'civic', 'Trust in government', 'Whether people believe Washington', mix(['trust', 1])),
  na('unity', 'civic', 'National unity', 'Whether the country still feels like one', mix(['cohesion', 1])),
  na('states', 'civic', 'Health of state budgets', 'Whether the states can pay their way', mix(['trust', 0.5], ['safetyNet', 0.5])),
];

const ALL = new Map<string, MetricDef>([...METRICS, ...STATE_METRICS, ...NATION_METRICS].map((k) => [k.id, k]));
export const metricDef = (id: string): MetricDef => {
  const x = ALL.get(id);
  if (!x) throw new Error(`Unknown score ${id}`);
  return x;
};
export const isMetric = (id: string) => ALL.has(id);
/** The finer scores a level of government answers for. */
export const metricsFor = (tier: Tier): MetricDef[] => (tier === 'nation' ? NATION_METRICS : tier === 'state' ? STATE_METRICS : METRICS);
export const metricsOf = (area: AreaId, tier: Tier = 'local'): MetricDef[] => metricsFor(tier).filter((k) => k.area === area);

/** The indicators an area answers for, and its headline score. */
export const AREA_IND: Record<AreaId, IndicatorId[]> = {
  taxes: [], safety: ['safety'], health: ['health'], social: ['safetyNet'], housing: [], education: ['schools'], parks: ['parks'],
  streets: ['roads'], transit: ['transit'], economy: ['economy'], environment: ['environment'], civic: ['trust', 'cohesion'],
};

export function areaScore(area: AreaId, v: View): number {
  if (area === 'taxes') return lowTaxes(v);
  if (area === 'housing') return affordability(v);
  const inds = AREA_IND[area];
  return inds.reduce((a, i) => a + v.ind[i], 0) / inds.length;
}

/** A stable number in -1..1 from a name: how a place differs from the pattern, for no reason anyone remembers. */
export function quirk(...parts: string[]): number {
  let h = 2166136261;
  for (const ch of parts.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
