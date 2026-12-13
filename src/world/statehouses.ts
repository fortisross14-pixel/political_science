// The five states as places you can govern. Regions are the constituencies; each sends a
// delegation to the legislature. Governors and legislators are fictional.
import type { DistrictDef, GroupId, IndicatorId, PlaceDef } from './types';

const ind = (economy: number, safety: number, health: number, schools: number, roads: number, parks: number, transit: number, environment: number, safetyNet: number, cohesion: number, trust: number): Record<IndicatorId, number> =>
  ({ economy, safety, health, schools, roads, parks, transit, environment, safetyNet, cohesion, trust, standing: 50 });
const mix = (workers: number, middle: number, affluent: number, seniors: number, young: number, business: number): Record<GroupId, number> =>
  ({ workers, middle, affluent, seniors, young, business });
/** How far each region's politics sit from the state's. */
const TILT: Record<string, number> = { 'ny-nyc': -0.2, 'ny-li': 0.3, 'ny-hudson': 0.1, 'ny-capital': 0, 'ny-central': 0.3, 'ny-west': 0.25, 'ny-north': 0.45, 'oh-cleveland': -0.3, 'oh-columbus': -0.3, 'oh-cincinnati': 0.05, 'oh-toledo': -0.05, 'oh-dayton': 0.1, 'oh-appalachia': 0.3, 'oh-farm': 0.35, 'ga-atlanta': -0.6, 'ga-suburbs': 0, 'ga-coast': -0.05, 'ga-east': -0.1, 'ga-middle': 0.1, 'ga-south': 0.25, 'ga-north': 0.4, 'wa-sound': -0.3, 'wa-eastside': -0.05, 'wa-south': 0, 'wa-coast': 0.15, 'wa-central': 0.45, 'wa-east': 0.4, 'vt-chittenden': -0.2, 'vt-central': 0, 'vt-kingdom': 0.35, 'vt-south': 0, 'vt-mountains': 0.15 };
const r = (id: string, name: string, weight: number, seats: number, skew: Partial<Record<GroupId, number>>, member: string, town?: string): DistrictDef =>
  ({ id, name, weight, seats, skew, member, town, tilt: TILT[id] ?? 0 });

const base = { kind: 'state', level: 'state', title: 'Governor', costFactor: 1, needs: {} } as const;

export const STATE_PLACES: PlaceDef[] = [
  {
    ...base, id: 'state-NY', name: 'New York', state: 'NY', archetype: 'Big, rich and divided', difficulty: 3, pop: 19_600_000, lean: -0.3, aid: 2600,
    blurb: 'Wall Street and dairy farms under one government. The city pays most of the bills; upstate has most of the map.',
    tension: 'Rich, expensive and heavily taxed. People are leaving for cheaper states, and the city and upstate want opposite things.',
    shares: mix(0.28, 0.24, 0.14, 0.16, 0.12, 0.06),
    districts: [
      r('ny-nyc', 'New York City', 0.42, 26, { young: 1.5, workers: 1.4, affluent: 1.2, middle: 0.5, seniors: 0.7 }, 'Sen. Yvette Baptiste'),
      r('ny-li', 'Long Island', 0.15, 9, { middle: 1.5, affluent: 1.3, young: 0.7 }, 'Sen. Frank Marino', 'ashford-heights'),
      r('ny-hudson', 'Hudson Valley', 0.12, 8, { middle: 1.3, affluent: 1.4 }, 'Sen. Claire Vandenberg', 'maple-hollow'),
      r('ny-capital', 'Capital Region', 0.06, 4, { middle: 1.2, young: 1.1 }, 'Sen. Robert Hanley'),
      r('ny-central', 'Central New York', 0.08, 5, { workers: 1.2, seniors: 1.2 }, 'Sen. Diane Kowalski'),
      r('ny-west', 'Western New York', 0.11, 7, { workers: 1.4, seniors: 1.2, affluent: 0.6 }, 'Sen. Jerome Whitlow'),
      r('ny-north', 'North Country', 0.06, 4, { seniors: 1.4, workers: 1.2, business: 1.3, young: 0.6 }, 'Sen. Dale Ouellette', 'pine-notch'),
    ],
    ind: ind(64, 58, 62, 60, 46, 58, 60, 58, 60, 48, 40),
    price: 140, homeless: 32, demandTrend: -0.2, trends: {}, value: 42000, balance: -0.01, reserve: 0.07, mood: 50, moods: { workers: 46, young: 46 },
    settings: { 's-income': 5, 's-incomeShape': 2, 's-sales': 2, 's-business': 3, 's-minWage': 2, 's-labor': 2, 's-guns': 2, 's-energy': 2, 's-rent': 1, 's-cannabis': 2, 's-gambling': 2, 's-sentencing': 2, 's-schools': 3, 's-voting': 2, 's-localAid': 3, 's-immigration': 2, 's-transit': 3, 's-social': 3 },
    mayor: { name: 'Governor Patricia Morrow', party: 'D', econ: -0.3, soc: -0.5 },
    tags: ['snow', 'coast'],
  },
  {
    ...base, id: 'state-OH', name: 'Ohio', state: 'OH', archetype: 'The old industrial heartland', difficulty: 2, pop: 11_800_000, lean: 0.2, aid: 2300,
    blurb: 'Three big cities, a dozen mill towns, and farm counties in between.',
    tension: 'The factories went and the cities shrank. The statehouse is run by suburbs and farm counties that don’t trust the cities.',
    shares: mix(0.3, 0.28, 0.08, 0.18, 0.1, 0.06),
    districts: [
      r('oh-cleveland', 'Cleveland & the Lake', 0.22, 7, { workers: 1.4, young: 1.1 }, 'Sen. Marcus Dewitt', 'millhaven'),
      r('oh-columbus', 'Columbus', 0.19, 6, { young: 1.5, affluent: 1.2 }, 'Sen. Anita Rao'),
      r('oh-cincinnati', 'Cincinnati', 0.18, 6, { middle: 1.3, affluent: 1.2 }, 'Sen. Paul Kessler'),
      r('oh-toledo', 'Toledo & the Northwest', 0.1, 4, { workers: 1.3 }, 'Sen. Linda Brzezinski'),
      r('oh-dayton', 'Dayton & the Miami Valley', 0.1, 3, { middle: 1.1, seniors: 1.1 }, 'Sen. Greg Sutter'),
      r('oh-appalachia', 'Appalachian Ohio', 0.1, 3, { seniors: 1.4, workers: 1.3, affluent: 0.4 }, 'Sen. Earl Combs'),
      r('oh-farm', 'The Farm Belt', 0.11, 4, { seniors: 1.3, business: 1.4, middle: 1.2 }, 'Sen. Howard Yoder', 'oberfield'),
    ],
    ind: ind(50, 52, 50, 52, 48, 50, 30, 48, 46, 50, 42),
    price: 85, homeless: 12, demandTrend: -0.2, trends: { economy: -0.3 }, value: 30000, balance: 0.01, reserve: 0.09, mood: 50,
    settings: { 's-income': 2, 's-incomeShape': 0, 's-sales': 4, 's-business': 1, 's-minWage': 0, 's-guns': 0, 's-energy': 0, 's-cannabis': 2, 's-gambling': 2, 's-sentencing': 0, 's-schoolChoice': 2, 's-voting': 0, 's-localAid': 1, 's-transit': 1, 's-university': 1 },
    mayor: { name: 'Governor Dale Hutchins', party: 'R', econ: 0.5, soc: 0.5 },
    tags: ['snow'],
  },
  {
    ...base, id: 'state-GA', name: 'Georgia', state: 'GA', archetype: 'The booming South', difficulty: 2, pop: 11_000_000, lean: 0.25, aid: 2000,
    blurb: 'One giant metropolis, a port, and a hundred rural counties.',
    tension: 'Atlanta booms while the countryside empties. Low taxes, a thin safety net, and rural hospitals closing one by one.',
    shares: mix(0.3, 0.28, 0.1, 0.15, 0.11, 0.06),
    districts: [
      r('ga-atlanta', 'Atlanta', 0.12, 7, { young: 1.6, workers: 1.4, affluent: 1.2, seniors: 0.6 }, 'Sen. Denise Holloway'),
      r('ga-suburbs', 'The Atlanta suburbs', 0.42, 23, { middle: 1.4, affluent: 1.3 }, 'Sen. Brett Callaway'),
      r('ga-coast', 'Savannah & the Coast', 0.08, 5, { business: 1.3 }, 'Sen. Lucille Tanner', 'oakmont'),
      r('ga-east', 'Augusta & the East', 0.08, 4, { workers: 1.2, seniors: 1.1 }, 'Sen. Raymond Pruitt'),
      r('ga-middle', 'Middle Georgia', 0.1, 6, { workers: 1.3, seniors: 1.2 }, 'Sen. Otis Fairley', 'twin-forks'),
      r('ga-south', 'South Georgia', 0.1, 6, { seniors: 1.3, workers: 1.3, business: 1.2, young: 0.6 }, 'Sen. Hoyt Mercer'),
      r('ga-north', 'The North Georgia mountains', 0.1, 5, { seniors: 1.4, middle: 1.2, young: 0.6 }, 'Sen. Carl Dobbins'),
    ],
    ind: ind(62, 50, 44, 48, 50, 52, 24, 50, 38, 48, 44),
    price: 105, homeless: 14, demandTrend: 1.5, trends: { roads: -0.4, health: -0.4 }, value: 31000, balance: 0.03, reserve: 0.14, mood: 52,
    settings: { 's-income': 3, 's-incomeShape': 0, 's-business': 1, 's-medicaid': 0, 's-minWage': 0, 's-labor': 0, 's-guns': 0, 's-abortion': 0, 's-sentencing': 0, 's-schoolChoice': 2, 's-voting': 0, 's-localAid': 1, 's-immigration': 0, 's-transit': 0, 's-social': 1, 's-health': 1 },
    mayor: { name: 'Governor Wade Lanier', party: 'R', econ: 0.6, soc: 0.6 },
    tags: ['heat', 'coast'],
  },
  {
    ...base, id: 'state-WA', name: 'Washington', state: 'WA', archetype: 'Tech wealth, no income tax', difficulty: 3, pop: 7_900_000, lean: -0.25, aid: 2100,
    blurb: 'Software and aircraft west of the mountains, wheat and orchards east of them.',
    tension: 'The state runs on sales taxes that hit the poor hardest, because its constitution bars an income tax. Housing costs are out of control.',
    locks: {
      's-income': { max: 0, why: 'Washington’s constitution bars an income tax.' },
      's-incomeShape': { max: 0, why: 'There is no income tax to shape.' },
    },
    shares: mix(0.24, 0.26, 0.15, 0.14, 0.15, 0.06),
    districts: [
      r('wa-sound', 'The Puget Sound cities', 0.28, 14, { young: 1.5, affluent: 1.4, seniors: 0.7 }, 'Sen. Naomi Fujita', 'port-sterling'),
      r('wa-eastside', 'The Eastside suburbs', 0.2, 10, { affluent: 1.8, middle: 1.2, workers: 0.6 }, 'Sen. Grant Ellsworth'),
      r('wa-south', 'The South Sound', 0.16, 8, { workers: 1.3, middle: 1.1 }, 'Sen. Tanya Briggs'),
      r('wa-coast', 'The Peninsula & Coast', 0.08, 4, { seniors: 1.5, workers: 1.2, young: 0.6 }, 'Sen. Walt Hedstrom'),
      r('wa-central', 'Central Washington', 0.12, 6, { workers: 1.3, business: 1.4 }, 'Sen. Rosa Villareal', 'juniper-flats'),
      r('wa-east', 'Spokane & the East', 0.16, 7, { middle: 1.2, seniors: 1.2, business: 1.2 }, 'Sen. Mike Brandvold'),
    ],
    ind: ind(74, 52, 62, 56, 48, 68, 50, 70, 54, 46, 46),
    price: 150, homeless: 40, demandTrend: 1.4, trends: {}, value: 40000, balance: 0, reserve: 0.08, mood: 50, moods: { workers: 44, young: 45, affluent: 58 },
    settings: { 's-income': 0, 's-incomeShape': 0, 's-sales': 5, 's-business': 3, 's-minWage': 3, 's-labor': 2, 's-guns': 2, 's-energy': 3, 's-zoningLaw': 2, 's-rent': 1, 's-cannabis': 2, 's-sentencing': 2, 's-schoolChoice': 0, 's-voting': 2, 's-immigration': 2, 's-transit': 3, 's-gasTax': 2 },
    mayor: { name: 'Governor Karen Ostlund', party: 'D', econ: -0.4, soc: -0.6 },
    tags: ['fire', 'coast'],
  },
  {
    ...base, id: 'state-VT', name: 'Vermont', state: 'VT', archetype: 'Small, old and rural', difficulty: 2, pop: 650_000, lean: -0.35, aid: 3300,
    blurb: 'One small city, two hundred and fifty towns, and more cows than you’d think.',
    tension: 'Old, rural and expensive to serve. The young leave, the schools empty, and there is nowhere to live for the ones who stay.',
    shares: mix(0.24, 0.26, 0.1, 0.22, 0.1, 0.08),
    districts: [
      r('vt-chittenden', 'Burlington & Chittenden', 0.26, 8, { young: 1.6, affluent: 1.3, seniors: 0.7 }, 'Sen. Hannah Leclair'),
      r('vt-central', 'Central Vermont', 0.2, 6, { middle: 1.2 }, 'Sen. Owen Bartlett', 'granite-falls'),
      r('vt-kingdom', 'The Northeast Kingdom', 0.12, 4, { seniors: 1.4, workers: 1.4, affluent: 0.4 }, 'Sen. Roland Gagnon'),
      r('vt-south', 'Southern Vermont', 0.24, 7, { seniors: 1.3, affluent: 1.2 }, 'Sen. Judith Aiken'),
      r('vt-mountains', 'The mountain towns', 0.18, 5, { business: 1.5, workers: 1.3 }, 'Sen. Kurt Lindahl', 'sugar-gap'),
    ],
    ind: ind(50, 70, 60, 62, 44, 72, 28, 78, 58, 62, 58),
    price: 125, homeless: 16, demandTrend: 0.3, trends: { health: -0.4, schools: -0.3 }, value: 31000, balance: 0, reserve: 0.1, mood: 54,
    settings: { 's-income': 4, 's-sales': 4, 's-minWage': 2, 's-labor': 2, 's-energy': 3, 's-zoningLaw': 1, 's-rent': 1, 's-cannabis': 2, 's-sentencing': 2, 's-voting': 2, 's-localAid': 3, 's-immigration': 2, 's-social': 3 },
    mayor: { name: 'Governor Phil Tremblay', party: 'R', econ: 0.3, soc: -0.2 },
    tags: ['snow', 'flood'],
  },
];
