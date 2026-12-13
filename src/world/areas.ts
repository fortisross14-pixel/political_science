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

export interface MetricDef {
  id: string;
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

  m('service', 'transit', 'Routes and frequency', 'Where the buses go and how often', mix(['transit', 1])),
  m('reliability', 'transit', 'On time and clean', 'Whether the bus comes, and what state it is in', mix(['transit', 0.8], ['roads', 0.2])),
  m('riderSafety', 'transit', 'Rider safety', 'How safe waiting at a stop feels', mix(['transit', 0.4], ['safety', 0.6])),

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

export const metricDef = (id: string): MetricDef => {
  const x = METRICS.find((k) => k.id === id);
  if (!x) throw new Error(`Unknown score ${id}`);
  return x;
};
export const metricsOf = (area: AreaId): MetricDef[] => METRICS.filter((k) => k.area === area);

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
