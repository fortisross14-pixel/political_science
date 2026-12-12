// Watertown, NY: seven wards (Chronicle's neighborhoods), a seven-seat council and a mayor.
// The people are fictional.
import type { CouncilMember, IndicatorId, IssueId, Mayor, Ward } from '../engine/types';

export const ISSUES: { id: IssueId; name: string; neg: string; pos: string; indicator: IndicatorId }[] = [
  { id: 'spending', name: 'City spending', neg: 'Cut spending', pos: 'Invest more', indicator: 'roads' },
  { id: 'housing', name: 'Housing', neg: 'Protect neighborhoods', pos: 'Build more homes', indicator: 'affordability' },
  { id: 'policing', name: 'Policing', neg: 'Reform policing', pos: 'More police', indicator: 'safety' },
  { id: 'business', name: 'Business', neg: 'Regulate business', pos: 'Help business', indicator: 'jobs' },
  { id: 'environment', name: 'Environment', neg: 'Jobs first', pos: 'Green city', indicator: 'quality' },
];

export const INDICATORS: { id: IndicatorId; name: string; line: string }[] = [
  { id: 'jobs', name: 'Jobs', line: 'Local employment and business openings' },
  { id: 'safety', name: 'Safety', line: 'Crime, response times, trust' },
  { id: 'roads', name: 'Roads & services', line: 'Potholes, plowing, water mains' },
  { id: 'affordability', name: 'Affordability', line: 'Rents and home prices' },
  { id: 'quality', name: 'Quality of life', line: 'Parks, the river, downtown' },
];

const s = (spending: number, housing: number, policing: number, business: number, environment: number) => ({
  spending,
  housing,
  policing,
  business,
  environment,
});

export const WARDS: Ward[] = [
  {
    id: 'downtown',
    name: 'Public Square',
    blurb: 'Downtown apartments over the old storefronts.',
    population: 4000,
    lean: 0.15,
    opinion: s(1, 1.5, -0.5, 0.5, 1),
    salience: s(0.5, 0.9, 0.4, 0.6, 0.5),
  },
  {
    id: 'thompson',
    name: 'Thompson Park',
    blurb: 'Big porches and old money by the park.',
    population: 3500,
    lean: 0.35,
    opinion: s(-0.5, -1.5, 0.5, 0.5, 1),
    salience: s(0.6, 0.9, 0.4, 0.3, 0.7),
  },
  {
    id: 'drum',
    name: 'Fort Drum Gate',
    blurb: 'Military families, new duplexes and a lot of moving trucks.',
    population: 5000,
    lean: 0.6,
    opinion: s(-0.5, 1, 1.5, 1, -0.5),
    salience: s(0.4, 0.7, 0.8, 0.5, 0.2),
  },
  {
    id: 'mill',
    name: 'Mill Street',
    blurb: 'The old paper-mill blocks along the Black River.',
    population: 3500,
    lean: 0.45,
    opinion: s(1, 0.5, 0.5, 1.5, -1),
    salience: s(0.7, 0.6, 0.5, 0.9, 0.4),
  },
  {
    id: 'arsenal',
    name: 'Arsenal Street',
    blurb: 'Strip malls, ranch houses and the high school.',
    population: 4000,
    lean: 0.4,
    opinion: s(0, -0.5, 1, 1, 0),
    salience: s(0.8, 0.5, 0.6, 0.6, 0.3),
  },
  {
    id: 'ives',
    name: 'Ives Hill',
    blurb: 'Doctors, lawyers and the country club.',
    population: 2500,
    lean: 0.2,
    opinion: s(-1, -1, 0.5, 1, 0.5),
    salience: s(0.9, 0.7, 0.3, 0.6, 0.4),
  },
  {
    id: 'northside',
    name: 'North Side',
    blurb: 'Retirees, churches and the VFW hall.',
    population: 3000,
    lean: 0.5,
    opinion: s(-1, -1, 1.5, 0, -0.5),
    salience: s(0.8, 0.6, 0.9, 0.3, 0.3),
  },
];

type MemberSeed = Omit<CouncilMember, 'stances' | 'relationship'> & { tilt: Partial<Record<IssueId, number>> };

/** One member per ward; the player takes their ward's seat and that member steps aside. */
export const MEMBER_SEEDS: MemberSeed[] = [
  { id: 'okafor', name: 'Grace Okafor', wardId: 'downtown', party: 'D', bloc: 'progressive', mayorLoyalty: 0.4, tilt: { policing: -1, environment: 0.5 } },
  { id: 'whitcomb', name: 'Edward Whitcomb', wardId: 'thompson', party: 'R', bloc: 'neighborhood', mayorLoyalty: 0.5, tilt: { housing: -0.5 } },
  { id: 'reyes', name: 'Tony Reyes', wardId: 'drum', party: 'R', bloc: 'business', mayorLoyalty: 0.7, tilt: { business: 0.5 } },
  { id: 'kowalski', name: 'Dana Kowalski', wardId: 'mill', party: 'D', bloc: 'business', mayorLoyalty: 0.6, tilt: { spending: 0.5 } },
  { id: 'brennan', name: 'Pat Brennan', wardId: 'arsenal', party: 'R', bloc: 'neighborhood', mayorLoyalty: 0.5, tilt: {} },
  { id: 'lindqvist', name: 'Erik Lindqvist', wardId: 'ives', party: 'D', bloc: 'business', mayorLoyalty: 0.6, tilt: { environment: 0.5 } },
  { id: 'mosher', name: 'Ruth Mosher', wardId: 'northside', party: 'R', bloc: 'neighborhood', mayorLoyalty: 0.4, tilt: { spending: -0.5 } },
];

export const MAYOR: Mayor = {
  name: 'Mayor Frank DeLuca',
  party: 'R',
  stances: s(0, 0.5, 1, 1.5, -0.5),
};

export const BLOC_NAMES: Record<string, string> = {
  progressive: 'Progressive',
  business: 'Growth & business',
  neighborhood: 'Neighborhood',
};
