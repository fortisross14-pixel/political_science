// The United States as a place you can govern. The 50 states and DC are the constituencies
// (and the Electoral College); Congress is six caucuses. The president and caucus leaders are fictional.
import type { DistrictDef, GroupId, PlaceDef } from './types';

type Kind = 'u' | 's' | 'r' | 'o' | 'y';
const SKEW: Record<Kind, Partial<Record<GroupId, number>>> = {
  u: { young: 1.4, affluent: 1.2, workers: 1.1, seniors: 0.8 },
  s: {},
  r: { seniors: 1.2, workers: 1.2, business: 1.2, young: 0.8, affluent: 0.7 },
  o: { seniors: 1.5, young: 0.8 },
  y: { young: 1.2, middle: 1.1 },
};

/** code, name, electoral votes, tilt (-1 left .. +1 right), kind. */
export const STATES_51: [string, string, number, number, Kind][] = [
  ['AL', 'Alabama', 9, 0.45, 'r'], ['AK', 'Alaska', 3, 0.25, 'r'], ['AZ', 'Arizona', 11, 0.05, 'y'], ['AR', 'Arkansas', 6, 0.5, 'r'],
  ['CA', 'California', 54, -0.45, 'u'], ['CO', 'Colorado', 10, -0.2, 'y'], ['CT', 'Connecticut', 7, -0.3, 's'], ['DE', 'Delaware', 3, -0.3, 's'],
  ['DC', 'Washington, D.C.', 3, -0.9, 'u'], ['FL', 'Florida', 30, 0.15, 'o'], ['GA', 'Georgia', 16, 0.03, 'y'], ['HI', 'Hawaii', 4, -0.5, 's'],
  ['ID', 'Idaho', 4, 0.6, 'r'], ['IL', 'Illinois', 19, -0.3, 'u'], ['IN', 'Indiana', 11, 0.3, 's'], ['IA', 'Iowa', 6, 0.2, 'r'],
  ['KS', 'Kansas', 6, 0.3, 'r'], ['KY', 'Kentucky', 8, 0.5, 'r'], ['LA', 'Louisiana', 8, 0.4, 'r'], ['ME', 'Maine', 4, -0.1, 'o'],
  ['MD', 'Maryland', 10, -0.5, 'u'], ['MA', 'Massachusetts', 11, -0.5, 'u'], ['MI', 'Michigan', 15, 0, 's'], ['MN', 'Minnesota', 10, -0.1, 's'],
  ['MS', 'Mississippi', 6, 0.35, 'r'], ['MO', 'Missouri', 10, 0.3, 's'], ['MT', 'Montana', 4, 0.3, 'r'], ['NE', 'Nebraska', 5, 0.35, 'r'],
  ['NV', 'Nevada', 6, 0, 'y'], ['NH', 'New Hampshire', 4, -0.05, 's'], ['NJ', 'New Jersey', 14, -0.2, 'u'], ['NM', 'New Mexico', 5, -0.15, 's'],
  ['NY', 'New York', 28, -0.3, 'u'], ['NC', 'North Carolina', 16, 0.05, 'y'], ['ND', 'North Dakota', 3, 0.6, 'r'], ['OH', 'Ohio', 17, 0.2, 's'],
  ['OK', 'Oklahoma', 7, 0.6, 'r'], ['OR', 'Oregon', 8, -0.25, 's'], ['PA', 'Pennsylvania', 19, 0, 's'], ['RI', 'Rhode Island', 4, -0.3, 's'],
  ['SC', 'South Carolina', 9, 0.3, 's'], ['SD', 'South Dakota', 3, 0.5, 'r'], ['TN', 'Tennessee', 11, 0.45, 's'], ['TX', 'Texas', 40, 0.2, 'y'],
  ['UT', 'Utah', 6, 0.4, 'y'], ['VT', 'Vermont', 3, -0.5, 'r'], ['VA', 'Virginia', 13, -0.1, 's'], ['WA', 'Washington', 12, -0.3, 'u'],
  ['WV', 'West Virginia', 4, 0.65, 'r'], ['WI', 'Wisconsin', 10, 0, 's'], ['WY', 'Wyoming', 3, 0.7, 'r'],
];

/** What kind of state each one is: urban, mixed, rural, older, or young and growing. */
export const STATE_KIND: Record<string, Kind> = Object.fromEntries(STATES_51.map(([code, , , , kind]) => [`us-${code.toLowerCase()}`, kind]));
export type StateKind = Kind;

/** The five states you can also govern in this game. */
const PLAYABLE = new Set(['NY', 'OH', 'GA', 'WA', 'VT']);

const states: DistrictDef[] = STATES_51.map(([code, name, ev, tilt, kind]) => ({
  id: `us-${code.toLowerCase()}`, name, weight: ev / 538, ev, tilt, skew: SKEW[kind], member: `Governor of ${name}`,
  town: PLAYABLE.has(code) ? `state-${code}` : undefined,
}));

const caucus = (id: string, name: string, seats: number, econ: number, soc: number, party: 'D' | 'R' | 'I', skew: Partial<Record<GroupId, number>>, member: string): DistrictDef =>
  ({ id, name, weight: seats / 535, seats, econ, soc, party, skew, member });

export const NATION: PlaceDef = {
  id: 'usa', name: 'the United States', state: '', kind: 'nation', level: 'nation', title: 'President',
  archetype: 'The whole country', difficulty: 3, pop: 335_000_000, lean: 0,
  blurb: 'Fifty states, 535 members of Congress, and a budget that spends a third more than it collects.',
  tension: 'A divided country and a divided Congress. The debt grows every year, and every dial you touch is somebody’s red line.',
  shares: { workers: 0.3, middle: 0.27, affluent: 0.11, seniors: 0.17, young: 0.1, business: 0.05 },
  districts: states,
  caucuses: [
    caucus('c-prog', 'The Progressive Caucus', 100, -0.85, -0.85, 'D', { young: 2.2, workers: 1.5, seniors: 0.5, business: 0.3 }, 'Rep. Alma Reyes'),
    caucus('c-dem', 'Mainstream Democrats', 140, -0.4, -0.4, 'D', { middle: 1.1, affluent: 1.2, young: 1.2 }, 'Sen. Howard Lin'),
    caucus('c-bluedog', 'The Blue Dogs', 28, 0, 0.1, 'D', { workers: 1.3, seniors: 1.2 }, 'Rep. Jolene Mabry'),
    caucus('c-solvers', 'The Problem Solvers', 32, 0.15, 0, 'I', { middle: 1.3, affluent: 1.2 }, 'Rep. Tom Fitzhugh'),
    caucus('c-gop', 'Mainstream Republicans', 160, 0.6, 0.45, 'R', { middle: 1.2, business: 1.8, seniors: 1.2, young: 0.6 }, 'Sen. Margaret Colby'),
    caucus('c-freedom', 'The Freedom Caucus', 75, 0.9, 0.9, 'R', { seniors: 1.5, workers: 1.2, business: 1.3, young: 0.4 }, 'Rep. Clay Harkness'),
  ],
  ind: { economy: 62, safety: 55, health: 55, schools: 52, roads: 48, parks: 60, transit: 35, environment: 52, safetyNet: 50, cohesion: 38, trust: 30, standing: 60 },
  price: 120, homeless: 22, demandTrend: 0.5, trends: {}, value: 42000, costFactor: 1, needs: {},
  // Payroll taxes come in whatever you do; they are shown as a line of their own.
  aid: 5000,
  // Before interest. With interest on the debt, the deficit is close to a third of revenue.
  balance: -0.08, reserve: -6, mood: 48, moods: { workers: 45, young: 44, affluent: 55, business: 54 },
  settings: {},
  mayor: { name: 'President Daniel Reeve', party: 'R', econ: 0.4, soc: 0.3 },
  tags: ['nation'],
};
