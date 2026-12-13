// City Hall: departments, people who could run them, and mayoral directives. People are fictional.
import type { DeptId, IndicatorId, Stances } from '../engine/types';

export interface DeptDef {
  id: DeptId;
  name: string;
  indicator: IndicatorId;
  /** What it costs to keep the service steady, $k a year. Funding below this wears the indicator down. */
  need: number;
  line: string;
}

export const DEPTS: DeptDef[] = [
  { id: 'police', name: 'Police', indicator: 'safety', need: 9200, line: 'Patrols, detectives, 911 response.' },
  { id: 'works', name: 'Public Works', indicator: 'roads', need: 7400, line: 'Streets, plowing, water and sewer.' },
  { id: 'parks', name: 'Parks & Recreation', indicator: 'quality', need: 2600, line: 'Parks, pools, Thompson Park, the river trail.' },
  { id: 'housing', name: 'Planning & Housing', indicator: 'affordability', need: 1500, line: 'Zoning, permits, code enforcement, housing programs.' },
  { id: 'econ', name: 'Economic Development', indicator: 'jobs', need: 1100, line: 'Business recruitment, downtown, grants.' },
];

export const deptDef = (id: DeptId) => DEPTS.find((d) => d.id === id)!;

/** How each council bloc feels about money for each department (+ wants more), and about the tax rate. */
export const BLOC_BUDGET: Record<string, { depts: Partial<Record<DeptId, number>>; tax: number }> = {
  progressive: { depts: { parks: 1, housing: 1.5, police: -0.5 }, tax: 0.2 },
  business: { depts: { econ: 1.5, works: 0.5 }, tax: -1.2 },
  neighborhood: { depts: { police: 1, works: 1 }, tax: -1 },
};

export const HEAD_NAMES = [
  'Maria Delgado', 'Tom Hennessey', 'Priya Raman', 'Walt Kozlowski', 'Denise Carter', 'Brian Ostrander',
  'Kim Nguyen', 'Ray Thibodeau', 'Angela Ruiz', 'Gary Lamb', 'Nadia Hassan', 'Jim Bouchard',
  'Lori Fitzgerald', 'Marcus Webb', 'Helen Sorensen', 'Dave Ruffo', 'Tasha Greene', 'Paul Ducharme',
];

export interface DirectiveDef {
  id: string;
  name: string;
  line: string;
  pc: number;
  /** Indicator nudges (to the base, permanent). */
  indicators: Partial<Record<IndicatorId, number>>;
  /** Issue push, judged by each ward like a bill. */
  positions: Partial<Stances>;
  /** One-off budget cost, $k. */
  cost: number;
  /** Chance someone sues; a court may strike it. */
  legalRisk: number;
}

export const DIRECTIVES: DirectiveDef[] = [
  { id: 'fast-permits', name: 'Fast-track building permits', line: 'Permits decided in 30 days or approved automatically.', pc: 15, indicators: { affordability: 1.5, jobs: 0.5 }, positions: { housing: 1.5, business: 0.5 }, cost: 0, legalRisk: 0.15 },
  { id: 'snow-ban', name: 'Overnight snow parking ban', line: 'No street parking overnight from December to March, so plows get through.', pc: 10, indicators: { roads: 1.5 }, positions: { spending: 0.3 }, cost: 0, legalRisk: 0.05 },
  { id: 'hiring-freeze-eo', name: 'City hiring freeze', line: 'No new hires without your signature. Saves money, slows services.', pc: 10, indicators: { roads: -1, quality: -0.5 }, positions: { spending: -1.5 }, cost: -400, legalRisk: 0 },
  { id: 'downtown-patrols', name: 'Downtown foot patrols', line: 'Move officers from cars onto Public Square on weekend nights.', pc: 10, indicators: { safety: 1, quality: 0.5 }, positions: { policing: 1 }, cost: 120, legalRisk: 0 },
  { id: 'open-data', name: 'Open the books', line: 'Publish every city contract and expense online.', pc: 10, indicators: {}, positions: { spending: -0.3 }, cost: 30, legalRisk: 0 },
  { id: 'climate-plan', name: 'Watertown climate plan', line: 'City vehicles go electric as they are replaced; LED everywhere.', pc: 15, indicators: { quality: 1 }, positions: { environment: 1.5, spending: 0.3 }, cost: 150, legalRisk: 0 },
  { id: 'rent-registry', name: 'Rental registry', line: 'Every landlord registers units and rents with the city.', pc: 15, indicators: { affordability: 0.5, quality: 0.5 }, positions: { housing: 0.5, business: -1 }, cost: 40, legalRisk: 0.3 },
];

export const directiveDef = (id: string) => DIRECTIVES.find((d) => d.id === id)!;
