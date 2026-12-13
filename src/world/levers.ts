// The policy dials: 34 in 11 areas. Each option says what it does to the model, what it costs,
// where it sits politically and who it pleases directly.
import type { AreaId, FundId, GroupId, IndicatorId, Lever, Option, PlaceDef } from './types';

export const AREAS: { id: AreaId; name: string; line: string }[] = [
  { id: 'taxes', name: 'Taxes & fees', line: 'Who pays, and how much.' },
  { id: 'safety', name: 'Public safety', line: 'Police, fire, and how the law is enforced.' },
  { id: 'health', name: 'Health', line: 'Clinics, ambulances, addiction.' },
  { id: 'social', name: 'Social', line: 'The safety net, wages, who the place welcomes.' },
  { id: 'housing', name: 'Housing', line: 'What gets built, what rent costs, who can stay.' },
  { id: 'education', name: 'Education & youth', line: 'Schools and what young people do after them.' },
  { id: 'parks', name: 'Parks & culture', line: 'Parks, libraries, nightlife.' },
  { id: 'streets', name: 'Streets & transit', line: 'Roads, buses, and who the street is for.' },
  { id: 'economy', name: 'Economy', line: 'Rules, incentives and what may be sold.' },
  { id: 'environment', name: 'Environment', line: 'Air, water and the climate.' },
  { id: 'civic', name: 'Civic & edicts', line: 'Curfews, fairness and open government.' },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const FUND_LEVELS = [0.7, 0.85, 1, 1.15, 1.3];
const FUND_LABELS = ['Bare bones', 'Lean', 'Standard', 'Generous', 'Lavish'];

function funding(
  id: string, area: AreaId, fund: FundId, name: string, line: string,
  x: { econ?: [number, number]; soc?: [number, number]; hint?: string; business?: number[]; ind?: Partial<Record<IndicatorId, number[]>>; appeal?: Partial<Record<GroupId, number[]>> } = {},
): Lever {
  const options: Option[] = FUND_LEVELS.map((lv, i) => {
    const t = i / 4;
    const o: Option = { label: FUND_LABELS[i]!, fund: lv };
    if (x.econ) o.econ = lerp(x.econ[0], x.econ[1], t);
    if (x.soc) o.soc = lerp(x.soc[0], x.soc[1], t);
    if (x.business) o.appeal = { business: x.business[i]! };
    if (x.ind) o.ind = Object.fromEntries(Object.entries(x.ind).map(([k, v]) => [k, v[i]!]));
    if (x.appeal) o.appeal = { ...o.appeal, ...Object.fromEntries(Object.entries(x.appeal).map(([k, v]) => [k, v[i]!])) };
    return o;
  });
  return { id, area, name, line, hint: x.hint, kind: 'slider', options, fund, purse: true, def: 2 };
}

const slider = (id: string, area: AreaId, name: string, line: string, options: Option[], def: number, x: Partial<Lever> = {}): Lever =>
  ({ id, area, name, line, kind: 'slider', options, def, ...x });
const choice = (id: string, area: AreaId, name: string, line: string, options: Option[], def: number, x: Partial<Lever> = {}): Lever =>
  ({ id, area, name, line, kind: 'choice', options, def, ...x });

const PROP_RATES = [0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0];
const PROP_LABELS = ['Rock bottom', 'Very low', 'Low', 'Moderate', 'High', 'Very high', 'Punishing'];

export const LEVERS: Lever[] = [
  // ---------- taxes ----------
  slider('propertyTax', 'taxes', 'Property tax', 'The yearly tax on homes and land. Your biggest source of money.',
    PROP_RATES.map((r, i) => ({ label: PROP_LABELS[i]!, note: `${r.toFixed(1)}% of value a year`, set: { taxProperty: r }, econ: lerp(0.9, -0.9, i / 6) })),
    3, { purse: true, hint: 'Lower taxes pull in buyers, so housing demand rises. If homes can’t be built, prices follow. Revenue grows with home values.' }),
  slider('salesTax', 'taxes', 'Local sales tax', 'A tax on what people buy in town.',
    [0, 0.5, 1, 1.5, 2].map((r, i) => ({ label: r ? `${r}%` : 'None', set: { taxSales: r }, ind: { economy: [1, 0.5, 0, -1, -2][i]! } })),
    2, { purse: true, hint: 'Hits renters and working families hardest. Above 1%, shoppers drift to the next town.' }),
  slider('businessTax', 'taxes', 'Business tax', 'Licenses and taxes on local firms.',
    [0.5, 0.75, 1, 1.25, 1.5].map((r, i) => ({ label: ['Tax haven', 'Low', 'Standard', 'High', 'Very high'][i]!, set: { taxBusiness: r }, econ: lerp(1, -1, i / 4) })),
    2, { purse: true, hint: 'Firms weigh it when they choose where to open. The economy answers slowly, over a year or two.' }),
  choice('fees', 'taxes', 'Fines and fees', 'Parking tickets, permits, court fees.', [
    { label: 'Light', rev: 40, appeal: { workers: 1 } },
    { label: 'Normal', rev: 70 },
    { label: 'Squeeze every fine', note: 'Easy money that lands on the people least able to pay.', rev: 130, ind: { trust: -3, cohesion: -2 }, appeal: { workers: -3, young: -2 } },
  ], 1, { purse: true }),

  // ---------- public safety ----------
  funding('police', 'safety', 'police', 'Police funding', 'Officers, detectives, patrol cars.', { soc: [-0.8, 0.8] }),
  funding('fire', 'safety', 'fire', 'Fire & EMS funding', 'Firefighters and ambulances.', { econ: [0.3, -0.3] }),
  choice('policing', 'safety', 'Policing style', 'How officers do the job.', [
    { label: 'Community policing', note: 'Officers on foot who know the block. Builds trust; results come slowly.', soc: -0.7, ind: { cohesion: 4, trust: 2 } },
    { label: 'Balanced', soc: 0 },
    { label: 'Proactive enforcement', note: 'More stops, more arrests. Crime falls; so does goodwill.', soc: 0.5, ind: { safety: 3, cohesion: -3 } },
    { label: 'Zero tolerance', note: 'Every offense, every time. Fast results and deep resentment.', soc: 1, ind: { safety: 5, cohesion: -7, trust: -3 }, appeal: { young: -3, workers: -2, seniors: 1 } },
  ], 1),
  choice('cameras', 'safety', 'Surveillance cameras', 'Cameras in public places.', [
    { label: 'No cameras', soc: -0.5 },
    { label: 'Downtown only', soc: 0.2, cost: 6, ind: { safety: 1.5 } },
    { label: 'Citywide', soc: 0.8, cost: 22, ind: { safety: 3.5, trust: -3 }, appeal: { young: -2 } },
  ], 0),

  // ---------- health ----------
  funding('health', 'health', 'health', 'Public health funding', 'Clinics, nurses, inspections.', { econ: [0.7, -0.7] }),
  choice('addiction', 'health', 'Drugs and addiction', 'How the town answers addiction.', [
    { label: 'Arrest and prosecute', soc: 0.9, ind: { health: -2, safety: 1, cohesion: -1 } },
    { label: 'Treatment on demand', soc: -0.2, cost: 14, ind: { health: 3, safety: 1 } },
    { label: 'Harm reduction sites', note: 'Saves lives. Neighbors hate having one nearby.', soc: -1, cost: 9, ind: { health: 4, safety: -1 }, appeal: { seniors: -2, middle: -1 } },
  ], 0),

  // ---------- social ----------
  funding('social', 'social', 'social', 'Social services funding', 'Food aid, child care help, emergency rent.', { econ: [0.9, -0.9] }),
  choice('homeless', 'social', 'Homelessness', 'What happens to people living on the street.', [
    { label: 'Ban camping and enforce', note: 'Out of sight, not housed.', soc: 0.9, set: { homeless: -6 }, ind: { cohesion: -2, safetyNet: -2, parks: 1 } },
    { label: 'Shelters first', soc: 0.1, cost: 12, set: { homeless: -4 }, ind: { safetyNet: 1 } },
    { label: 'Housing first', note: 'Give people a home, then services. Expensive, and it works.', soc: -0.8, cost: 38, set: { homeless: -14 }, ind: { safetyNet: 3 } },
    { label: 'Hands off', soc: -0.3, set: { homeless: 6 }, ind: { parks: -2, safety: -1 } },
  ], 1),
  choice('minWage', 'social', 'Local minimum wage', 'A wage floor above the state’s.', [
    { label: 'State minimum', econ: 0.6 },
    { label: '$2 above the state', econ: -0.3, ind: { economy: -1, safetyNet: 2 }, appeal: { workers: 2, young: 1, business: -2 } },
    { label: 'Living wage', note: 'A real raise for the lowest paid. Some small firms cut hours or close.', econ: -1, ind: { economy: -3, safetyNet: 4 }, appeal: { workers: 4, young: 2, business: -5 } },
  ], 0),
  choice('sanctuary', 'social', 'Immigration stance', 'How local police deal with federal immigration agents.', [
    { label: 'Cooperate with ICE', soc: 1, ind: { cohesion: -2, trust: -1 } },
    { label: 'Stay out of it', soc: 0 },
    { label: 'Sanctuary policy', soc: -1, ind: { cohesion: 1 } },
  ], 1),

  // ---------- housing ----------
  slider('zoning', 'housing', 'Zoning', 'What may be built, and where.', [
    { label: 'Building moratorium', note: 'Nothing new gets built.', set: { build: -2 }, appeal: { owners: 2, renters: -2, business: -3 } },
    { label: 'Single-family only', set: { build: -1 }, appeal: { owners: 1, renters: -1, business: -1 } },
    { label: 'Case by case', set: { build: 0 } },
    { label: 'Apartments near centers', set: { build: 1 }, appeal: { owners: -1.5, renters: 1.5, business: 1 } },
    { label: 'Build by right', note: 'Anyone may build homes on their land.', set: { build: 2 }, appeal: { owners: -3, renters: 2.5, business: 2 } },
  ], 2, { hint: 'More homes means lower prices over years: renters gain, owners see values flatten. Builders build most where prices are already high.' }),
  choice('rent', 'housing', 'Rent rules', 'Limits on how fast rents may rise.', [
    { label: 'No rent rules', econ: 0.7, set: { rentCap: 0 } },
    { label: 'Rent stabilization', econ: -0.4, set: { rentCap: 1 }, appeal: { renters: 3, owners: -1, business: -2 } },
    { label: 'Strict rent control', econ: -1, set: { rentCap: 2 }, appeal: { renters: 5, owners: -2, business: -4 } },
  ], 0, { hint: 'Tenants pay less now and are pushed out less. Builders build less, so the shortage grows.' }),
  choice('inclusion', 'housing', 'Affordable-unit mandate', 'New buildings must include below-market homes.', [
    { label: 'No mandate', econ: 0.5, set: { inclusion: 0 } },
    { label: '10% affordable', econ: -0.3, set: { inclusion: 1 }, appeal: { workers: 1.5, business: -1 } },
    { label: '25% affordable', econ: -0.9, set: { inclusion: 2 }, appeal: { workers: 3, business: -3 } },
  ], 0, { hint: 'Keeps some working families in town. Each step makes projects a little less worth building.' }),
  funding('housingFund', 'housing', 'housing', 'Housing programs funding', 'Public and subsidized homes, repairs, vouchers.', { econ: [0.8, -0.8], hint: 'Builds a steady trickle of homes whatever the market does, and eases homelessness.' }),
  choice('str', 'housing', 'Short-term rentals', 'Homes rented by the night to visitors.', [
    { label: 'Unrestricted', econ: 0.6, rev: 12, set: { demand: 0.5 }, ind: { economy: 1.5, cohesion: -2 }, appeal: { business: 1.5 } },
    { label: 'Registered and taxed', econ: 0, rev: 8, set: { demand: 0.2 }, ind: { economy: 0.5 } },
    { label: 'Banned', econ: -0.5, set: { demand: -0.3 }, ind: { economy: -1.5 }, appeal: { business: -2, renters: 1 } },
  ], 1, { hint: 'Every home rented to visitors is one fewer for residents: demand for the rest rises.' }),

  // ---------- education ----------
  funding('schools', 'education', 'schools', 'Schools funding', 'The local share of the school budget.', { econ: [0.5, -0.5] }),
  choice('youth', 'education', 'Youth programs', 'What the town offers children outside class.', [
    { label: 'None', econ: 0.5 },
    { label: 'After-school and summer jobs', econ: -0.2, cost: 16, ind: { schools: 2, safety: 2 }, appeal: { workers: 1 } },
    { label: 'Add universal pre-K', econ: -0.8, cost: 48, ind: { schools: 5, safety: 2, safetyNet: 2, economy: 1 }, appeal: { workers: 2.5, young: 1 } },
  ], 0),

  // ---------- parks & culture ----------
  funding('parks', 'parks', 'parks', 'Parks funding', 'Parks, pools, playgrounds, trails.', { econ: [0.4, -0.4] }),
  funding('culture', 'parks', 'culture', 'Libraries & culture funding', 'Libraries, museums, festivals.', { econ: [0.5, -0.5] }),
  choice('nightlife', 'parks', 'Nightlife', 'Closing times, music, festivals.', [
    { label: 'Quiet town', note: 'Bars close at midnight.', soc: 0.7, set: { demand: -0.2 }, ind: { parks: -2, economy: -1.5, safety: 1 }, appeal: { young: -4, seniors: 1.5 } },
    { label: 'Normal hours', soc: 0 },
    { label: 'Entertainment district', note: 'Open until 4 am, street festivals.', soc: -0.7, set: { demand: 0.3 }, ind: { parks: 3, economy: 2.5, safety: -2 }, appeal: { young: 4, seniors: -2.5, middle: -1, business: 1.5 } },
  ], 1),

  // ---------- streets & transit ----------
  funding('roads', 'streets', 'roads', 'Roads & utilities funding', 'Paving, plowing, water and sewer.', { econ: [0.3, -0.3] }),
  funding('transit', 'streets', 'transit', 'Transit funding', 'Buses, shuttles, stations.', { econ: [0.7, -0.7], soc: [0.3, -0.3] }),
  choice('streets', 'streets', 'Street design', 'Who the street is built for.', [
    { label: 'Cars first', note: 'Wider roads, more parking.', soc: 0.5, ind: { roads: 2, transit: -3, environment: -2 }, appeal: { seniors: 1, business: 1, young: -1.5 } },
    { label: 'Balanced', soc: 0 },
    { label: 'People first', note: 'Bike lanes, bus lanes, fewer parking spaces.', soc: -0.7, cost: 10, ind: { transit: 4, environment: 3, roads: -1.5, parks: 1.5 }, appeal: { young: 2.5, seniors: -1.5, business: -1.5 } },
  ], 1),

  // ---------- economy ----------
  slider('regulation', 'economy', 'Business regulation', 'Permits, inspections, worker and environmental rules.',
    ['Strict rules', 'Careful', 'Standard', 'Light touch', 'Hands off'].map((label, i) => ({
      label, econ: lerp(-1, 1, i / 4),
      ind: { economy: [-5, -2.5, 0, 2.5, 5][i]!, environment: [4, 2, 0, -2.5, -5][i]!, safetyNet: [2, 1, 0, -1, -2][i]! },
      appeal: { business: [-4, -2, 0, 2, 4][i]! },
    })), 2, { hint: 'Looser rules grow the economy and cost you air, water and worker protections.' }),
  funding('econdev', 'economy', 'econ', 'Business incentives funding', 'Recruiting employers, downtown grants.', { business: [-2, -1, 0, 1, 1.5] }),
  choice('cannabis', 'economy', 'Cannabis', 'Whether it may be sold in town.', [
    { label: 'Banned', soc: 0.9 },
    { label: 'Medical only', soc: 0, rev: 3 },
    { label: 'Licensed shops', soc: -0.8, rev: 22, ind: { economy: 1 }, appeal: { young: 2, seniors: -1.5 } },
  ], 0),

  // ---------- environment ----------
  slider('green', 'environment', 'Climate and green rules', 'Building codes, city vehicles, tree cover.', [
    { label: 'No rules', soc: 0.6 },
    { label: 'The basics', soc: 0.1, cost: 6, ind: { environment: 3 } },
    { label: 'Climate plan', soc: -0.5, cost: 20, ind: { environment: 7, economy: -1.5 }, appeal: { business: -1.5, young: 1.5 } },
    { label: 'Net-zero mandate', note: 'Every new building and city vehicle. Costly for firms.', soc: -0.9, cost: 44, ind: { environment: 12, economy: -4 }, appeal: { business: -4, young: 3, middle: -1 } },
  ], 1),

  // ---------- civic & edicts ----------
  choice('curfew', 'civic', 'Youth curfew', 'Whether under-17s must be off the street at night.', [
    { label: 'No curfew', soc: -0.4 },
    { label: 'Curfew at 10 pm', soc: 0.7, ind: { safety: 2, cohesion: -2 }, appeal: { young: -4, seniors: 1.5 } },
  ], 0),
  choice('equity', 'civic', 'Where the money goes', 'How services are shared between neighborhoods.', [
    { label: 'Where the taxes come from', note: 'Rich neighborhoods get the best streets and parks.', econ: 0.7, ind: { cohesion: -6, safetyNet: -3 }, appeal: { affluent: 2.5, middle: 1, workers: -3 } },
    { label: 'Equal for every neighborhood', econ: 0 },
    { label: 'By need', note: 'The worst-off blocks get fixed first.', econ: -0.7, ind: { cohesion: 5, safetyNet: 3, safety: 1 }, appeal: { affluent: -2.5, middle: -1, workers: 3 } },
  ], 1),
  choice('open', 'civic', 'Open government', 'How much the public may see.', [
    { label: 'Closed doors', ind: { trust: -6 } },
    { label: 'Standard' },
    { label: 'Open books', note: 'Every contract and meeting online.', cost: 5, ind: { trust: 7 } },
  ], 1),
];

// ---------- the state's dials ----------

export const STATE_AREAS: { id: AreaId; name: string; line: string }[] = [
  { id: 'taxes', name: 'Taxes', line: 'Income, sales and business taxes.' },
  { id: 'safety', name: 'Crime & justice', line: 'State police, prisons, sentencing, guns.' },
  { id: 'health', name: 'Health', line: 'Medicaid, hospitals, and what the law allows.' },
  { id: 'social', name: 'Work & welfare', line: 'The safety net, wages and unions.' },
  { id: 'housing', name: 'Housing', line: 'What the state lets towns block, and what it builds.' },
  { id: 'education', name: 'Education', line: 'School aid, universities, school choice.' },
  { id: 'parks', name: 'Parks & land', line: 'State parks, forests and public land.' },
  { id: 'streets', name: 'Transportation', line: 'Highways, transit and the gas tax.' },
  { id: 'economy', name: 'Economy', line: 'Rules, incentives, and what may be sold.' },
  { id: 'environment', name: 'Energy & climate', line: 'Where the power comes from.' },
  { id: 'civic', name: 'Government', line: 'Aid to towns, voting, openness, immigration.' },
];

const INCOME_RATES = [0, 2, 3.5, 5, 6.5, 8, 10];
const STATE_SALES = [0, 2, 4, 5, 6, 7];

export const STATE_LEVERS: Lever[] = [
  // ---------- taxes ----------
  slider('s-income', 'taxes', 'Income tax', 'The tax on what people earn. In most states, the biggest source of money.',
    INCOME_RATES.map((r, i) => ({ label: r ? `${r}%` : 'None', set: { taxIncome: r }, econ: lerp(1, -1, i / 6) })),
    3, { purse: true, hint: 'High earners and firms weigh it when they choose a state: the economy and the number of people moving in both answer, slowly.' }),
  choice('s-incomeShape', 'taxes', 'Who pays the income tax', 'How the burden is shared.', [
    { label: 'Flat rate', econ: 0.8, appeal: { affluent: 2, business: 1, workers: -1.5 } },
    { label: 'Graduated', econ: 0 },
    { label: 'Millionaires’ surcharge', note: 'Real money from very few people, some of whom can move.', econ: -0.9, rev: 120, set: { demand: -0.1 }, ind: { economy: -1 }, appeal: { affluent: -4, business: -2, workers: 1.5 } },
  ], 1, { purse: true }),
  slider('s-sales', 'taxes', 'State sales tax', 'A tax on what people buy.',
    STATE_SALES.map((r, i) => ({ label: r ? `${r}%` : 'None', set: { taxSales: r }, ind: { economy: [1.5, 0.8, 0, -0.5, -1, -1.6][i]! } })),
    2, { purse: true, hint: 'Steady money that falls hardest on people who spend all they earn.' }),
  slider('s-business', 'taxes', 'Corporate tax', 'The tax on company profits.',
    [0.5, 0.75, 1, 1.25, 1.5].map((r, i) => ({ label: ['Tax haven', 'Low', 'Standard', 'High', 'Very high'][i]!, set: { taxBusiness: r }, econ: lerp(1, -1, i / 4) })),
    2, { purse: true, hint: 'Companies compare states. The economy answers over a year or two.' }),

  // ---------- crime & justice ----------
  funding('s-police', 'safety', 'police', 'State police & prisons funding', 'Troopers, prisons, parole.', { soc: [-0.8, 0.8] }),
  choice('s-sentencing', 'safety', 'Sentencing', 'How long people go to prison, and for what.', [
    { label: 'Tough on crime', note: 'Long sentences, full prisons.', soc: 0.9, cost: 30, ind: { safety: 3, cohesion: -3 } },
    { label: 'Balanced', soc: 0 },
    { label: 'Reform', note: 'Shorter sentences for minor crimes, more parole. Saves money; critics will blame you for every headline.', soc: -0.8, cost: -15, ind: { safety: -1, cohesion: 3, safetyNet: 1 } },
  ], 1),
  choice('s-guns', 'safety', 'Gun laws', 'Who may carry, and how.', [
    { label: 'Permitless carry', soc: 1 },
    { label: 'Background checks', soc: 0, ind: { safety: 0.5 } },
    { label: 'Strict gun laws', soc: -1, ind: { safety: 1.5 } },
  ], 1),

  // ---------- health ----------
  funding('s-health', 'health', 'health', 'Hospitals & public health funding', 'State hospitals, clinics, mental health.', { econ: [0.7, -0.7] }),
  choice('s-medicaid', 'health', 'Medicaid', 'Who the state insures.', [
    { label: 'The bare minimum', econ: 0.8 },
    { label: 'Expanded to the working poor', econ: -0.3, cost: 90, ind: { health: 5, safetyNet: 3 }, appeal: { workers: 2 } },
    { label: 'A public option for all', note: 'Anyone may buy in. The most expensive thing a state can do.', econ: -1, cost: 260, ind: { health: 9, safetyNet: 5 }, appeal: { workers: 3, business: -2 } },
  ], 1),
  choice('s-abortion', 'health', 'Abortion law', 'What state law allows.', [
    { label: 'Banned with narrow exceptions', soc: 1, set: { demand: -0.2 }, ind: { health: -2 }, appeal: { young: -3 } },
    { label: 'Legal until 15 weeks', soc: 0.3 },
    { label: 'Legal until viability', soc: -0.8 },
  ], 2),

  // ---------- work & welfare ----------
  funding('s-social', 'social', 'social', 'Welfare & child care funding', 'Cash aid, food aid, child care.', { econ: [0.9, -0.9] }),
  choice('s-minWage', 'social', 'Minimum wage', 'The lowest legal wage in the state.', [
    { label: 'Federal minimum', econ: 0.8 },
    { label: '$12 an hour', econ: 0.1, ind: { economy: -0.5, safetyNet: 2 }, appeal: { workers: 1.5, business: -1 } },
    { label: '$15 an hour', econ: -0.5, ind: { economy: -1.5, safetyNet: 4 }, appeal: { workers: 3, young: 1.5, business: -2.5 } },
    { label: '$18, rising with prices', note: 'The highest floor in the country. Rural employers feel it most.', econ: -1, ind: { economy: -3.5, safetyNet: 6 }, appeal: { workers: 4.5, young: 2, business: -5 } },
  ], 1),
  choice('s-labor', 'social', 'Unions', 'The law between workers and employers.', [
    { label: 'Right to work', econ: 0.9, ind: { economy: 2, safetyNet: -2 }, appeal: { business: 3, workers: -2 } },
    { label: 'Neutral', econ: 0 },
    { label: 'Union friendly', econ: -0.8, ind: { economy: -1.5, safetyNet: 2.5 }, appeal: { workers: 3, business: -3 } },
  ], 1),

  // ---------- housing ----------
  choice('s-zoningLaw', 'housing', 'State housing law', 'How much say towns keep over what gets built.', [
    { label: 'Leave it to towns', note: 'Every town may block what it likes.', set: { build: -1 }, appeal: { owners: 1, renters: -1 } },
    { label: 'Incentives to build', set: { build: 0 }, cost: 12 },
    { label: 'Housing targets for every town', set: { build: 1 }, appeal: { owners: -1.5, renters: 1.5, business: 1 } },
    { label: 'Override local zoning', note: 'Apartments are legal near every station and main street, whatever the town says.', set: { build: 2 }, appeal: { owners: -3, renters: 2.5, business: 2 } },
  ], 0, { hint: 'Homes are blocked town by town. Only the state can unblock them all, and the suburbs will fight it.' }),
  choice('s-rent', 'housing', 'Rent control law', 'What towns may do about rents.', [
    { label: 'Towns may not control rents', econ: 0.8, set: { rentCap: 0 } },
    { label: 'Towns may decide', econ: -0.2, set: { rentCap: 0.5 }, appeal: { renters: 1.5, business: -1 } },
    { label: 'A statewide rent cap', econ: -0.9, set: { rentCap: 1.5 }, appeal: { renters: 4, owners: -1.5, business: -3 } },
  ], 0, { hint: 'Tenants pay less now. Builders build less.' }),
  funding('s-housing', 'housing', 'housing', 'Housing programs funding', 'Subsidized homes, vouchers, shelters.', { econ: [0.8, -0.8] }),

  // ---------- education ----------
  funding('s-schools', 'education', 'schools', 'School aid', 'The state’s share of every school budget.', { econ: [0.5, -0.5], hint: 'More state aid means better schools and lower local property taxes.', appeal: { middle: [-2, -1, 0, 1, 1.5] } }),
  funding('s-university', 'education', 'culture', 'Public universities funding', 'State colleges and tuition.', { econ: [0.5, -0.5], ind: { economy: [-3, -1.5, 0, 1.5, 3] }, appeal: { young: [-3, -1.5, 0, 1.5, 3] } }),
  choice('s-schoolChoice', 'education', 'School choice', 'Where public money may follow a child.', [
    { label: 'Public schools only', econ: -0.6 },
    { label: 'Charter schools', econ: 0.2, ind: { schools: 0.5 } },
    { label: 'Vouchers for private schools', econ: 0.9, cost: 40, ind: { schools: -1.5, cohesion: -2 }, appeal: { affluent: 2, middle: 1 } },
  ], 1),

  // ---------- parks & land ----------
  funding('s-parks', 'parks', 'parks', 'State parks & land funding', 'Parks, forests, trails, fish and game.', { econ: [0.4, -0.4] }),

  // ---------- transportation ----------
  funding('s-roads', 'streets', 'roads', 'Highways & bridges funding', 'Building and fixing the state’s roads.', { econ: [0.3, -0.3] }),
  funding('s-transit', 'streets', 'transit', 'Transit aid', 'Money for buses, trains and commuter rail.', { econ: [0.7, -0.7], soc: [0.3, -0.3] }),
  choice('s-gasTax', 'streets', 'Gas tax', 'Cents a gallon at the pump.', [
    { label: 'Low', econ: 0.6, rev: 40, appeal: { workers: 1, middle: 1 } },
    { label: 'Average', econ: 0, rev: 90 },
    { label: 'High', econ: -0.6, rev: 160, ind: { environment: 1.5 }, appeal: { workers: -2, middle: -2, seniors: -1 } },
  ], 1, { purse: true }),

  // ---------- economy ----------
  slider('s-regulation', 'economy', 'Business regulation', 'Permits, inspections, worker and environmental rules.',
    ['Strict rules', 'Careful', 'Standard', 'Light touch', 'Hands off'].map((label, i) => ({
      label, econ: lerp(-1, 1, i / 4),
      ind: { economy: [-5, -2.5, 0, 2.5, 5][i]!, environment: [4, 2, 0, -2.5, -5][i]!, safetyNet: [2, 1, 0, -1, -2][i]! },
      appeal: { business: [-4, -2, 0, 2, 4][i]! },
    })), 2, { hint: 'Looser rules grow the economy and cost you air, water and worker protections.' }),
  funding('s-econdev', 'economy', 'econ', 'Business incentives funding', 'Tax credits and grants to land employers.', { business: [-2, -1, 0, 1, 1.5] }),
  choice('s-cannabis', 'economy', 'Cannabis', 'Whether it is legal in the state.', [
    { label: 'Illegal', soc: 0.9 },
    { label: 'Medical only', soc: 0, rev: 6 },
    { label: 'Legal and taxed', soc: -0.8, rev: 45, ind: { economy: 1 }, appeal: { young: 2, seniors: -1.5 } },
  ], 1),
  choice('s-gambling', 'economy', 'Gambling', 'What the state allows, and taxes.', [
    { label: 'Banned', soc: 0.8 },
    { label: 'Lottery only', soc: 0.1, rev: 50 },
    { label: 'Casinos and sports betting', soc: -0.6, rev: 130, ind: { safetyNet: -1.5, economy: 1 }, appeal: { seniors: -1, business: 1 } },
  ], 1),

  // ---------- energy & climate ----------
  slider('s-energy', 'environment', 'Energy policy', 'Where the state’s power comes from.', [
    { label: 'Drill and burn', soc: 0.7, ind: { economy: 2, environment: -5 } },
    { label: 'All of the above', soc: 0.1 },
    { label: 'Clean energy standard', soc: -0.5, cost: 25, ind: { environment: 6, economy: -1.5 }, appeal: { business: -1.5, young: 1.5 } },
    { label: 'Carbon-free by 2040', note: 'The most ambitious target in the country, with bills to match.', soc: -0.9, cost: 60, ind: { environment: 11, economy: -4 }, appeal: { business: -4, young: 3, middle: -1 } },
  ], 1),

  // ---------- government ----------
  slider('s-localAid', 'civic', 'Aid to cities and towns', 'Money the state shares with local governments.',
    ['Almost none', 'Thin', 'Standard', 'Generous', 'Lavish'].map((label, i) => ({
      label, cost: [40, 110, 180, 250, 330][i]!, econ: lerp(0.6, -0.6, i / 4),
      ind: { roads: [-3, -1.5, 0, 1.5, 3][i]!, safety: [-2, -1, 0, 1, 2][i]!, trust: [-2, -1, 0, 1, 1.5][i]! },
      appeal: { owners: [-2, -1, 0, 1, 2][i]! },
    })), 2, { purse: true, hint: 'Mayors spend it on streets and police, and it holds local property taxes down. Every mayor wants more.' }),
  choice('s-voting', 'civic', 'Voting rules', 'How easy it is to cast a ballot.', [
    { label: 'Strict ID, fewer polling places', soc: 0.9, ind: { trust: -2, cohesion: -2 } },
    { label: 'Standard', soc: 0 },
    { label: 'Automatic registration, mail ballots', soc: -0.9, cost: 4, ind: { trust: 2 } },
  ], 1),
  choice('s-open', 'civic', 'Open government', 'How much the public may see.', [
    { label: 'Closed doors', ind: { trust: -6 } },
    { label: 'Standard' },
    { label: 'Open books', note: 'Every contract and meeting online.', cost: 3, ind: { trust: 7 } },
  ], 1),
  choice('s-immigration', 'civic', 'Immigration stance', 'How state agencies deal with federal immigration agents.', [
    { label: 'Cooperate with ICE', soc: 1, ind: { cohesion: -2, trust: -1 } },
    { label: 'Stay out of it', soc: 0 },
    { label: 'Sanctuary state', soc: -1, ind: { cohesion: 1 } },
  ], 1),
];

export const leversOf = (place: PlaceDef): Lever[] => (place.level === 'state' ? STATE_LEVERS : LEVERS);
export const areasOf = (place: PlaceDef) => (place.level === 'state' ? STATE_AREAS : AREAS);

export const leverDef = (id: string): Lever => {
  const l = LEVERS.find((x) => x.id === id) ?? STATE_LEVERS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown dial ${id}`);
  return l;
};
