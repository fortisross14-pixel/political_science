// The policy dials. The core ones are here; a town's finer measures are in measures.ts. Each option says what it does to the model, what it costs,
// where it sits politically and who it pleases directly.
import { NATION_EXTRA, NATION_MEASURES } from './nationDepth';
import { STATE_EXTRA, STATE_MEASURES } from './stateDepth';
import { STATE_MORE } from './stateDepth2';
import { NATION_MORE } from './nationDepth2';
import { GROUP_IDS } from './groups';
import { changeLever, isChange, parseChange } from './designs';
import { MEASURES } from './measures';
import { MORE_MEASURES } from './measures2';
import { MORE_MEASURES_3 } from './measures3';
import { NATION } from './nation';
import { PLACES } from './places';
import { STATE_PLACES } from './statehouses';
import type { AreaId, DistrictDef, FundId, GroupId, IndicatorId, Lever, Mode, Option, OptionSet, PlaceDef, PlanSpec } from './types';

export const AREAS: { id: AreaId; name: string; line: string }[] = [
  { id: 'taxes', name: 'Taxes & fees', line: 'Who pays, and how much.' },
  { id: 'safety', name: 'Public safety', line: 'Police, fire, and how the law is enforced.' },
  { id: 'health', name: 'Health', line: 'Clinics, ambulances, addiction.' },
  { id: 'social', name: 'Social', line: 'The safety net, wages, who the place welcomes.' },
  { id: 'housing', name: 'Housing', line: 'What gets built, what rent costs, who can stay.' },
  { id: 'education', name: 'Education & youth', line: 'Schools and what young people do after them.' },
  { id: 'parks', name: 'Parks & culture', line: 'Parks, libraries, nightlife.' },
  { id: 'streets', name: 'Streets & utilities', line: 'Roads, water, and who the street is for.' },
  { id: 'transit', name: 'Transit', line: 'Buses, trains and what a ride costs.' },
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
  choice('homeless', 'housing', 'Homelessness', 'What happens to people living on the street.', [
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
  funding('transit', 'transit', 'transit', 'Transit funding', 'Buses, shuttles, stations.', { econ: [0.7, -0.7], soc: [0.3, -0.3] }),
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
    { label: 'Licensed shops', soc: -0.8, rev: 22, ind: { economy: 1, safety: -1.5 }, appeal: { young: 2, seniors: -1.5 } },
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
    { label: 'Vouchers for private schools', econ: 0.9, cost: 40, ind: { schools: -1.5, cohesion: -2 }, appeal: { affluent: 3, middle: 2.5, seniors: 1, business: 1 } },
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

// ---------- the nation's dials ----------

export const NATION_AREAS: { id: AreaId; name: string; line: string }[] = [
  { id: 'taxes', name: 'Taxes & trade', line: 'Income tax, corporate tax, tariffs.' },
  { id: 'safety', name: 'Defense & the world', line: 'The military, alliances, the border.' },
  { id: 'health', name: 'Health', line: 'Medicare, Medicaid, and who is covered.' },
  { id: 'social', name: 'Work & retirement', line: 'Social Security, wages, immigration.' },
  { id: 'housing', name: 'Housing', line: 'What Washington can do about the cost of a home.' },
  { id: 'education', name: 'Education & science', line: 'Schools, college, research.' },
  { id: 'parks', name: 'Public lands', line: 'National parks and federal land.' },
  { id: 'streets', name: 'Infrastructure', line: 'Roads, bridges, rail.' },
  { id: 'economy', name: 'Economy', line: 'Rules, industry, what is legal.' },
  { id: 'environment', name: 'Energy & climate', line: 'Where the country’s power comes from.' },
  { id: 'civic', name: 'Government', line: 'Voting, openness, money for the states.' },
];

const FED_RATES = [6, 8, 10, 12, 14, 16, 19];

export const NATION_LEVERS: Lever[] = [
  // ---------- taxes & trade ----------
  slider('n-income', 'taxes', 'Federal income tax', 'What the average household pays on what it earns.',
    FED_RATES.map((r, i) => ({ label: `${r}%`, set: { taxIncome: r }, econ: lerp(1, -1, i / 6) })),
    3, { purse: true, hint: 'The government’s main source of money. Every step is felt in every paycheck and, slowly, in the economy.' }),
  choice('n-incomeShape', 'taxes', 'Who pays', 'How the income tax is shared.', [
    { label: 'Flatter', econ: 0.8, rev: -150, appeal: { affluent: 3, business: 2, workers: -1.5 } },
    { label: 'As it is', econ: 0 },
    { label: 'Tax the rich', note: 'Higher rates at the top, and a tax on great fortunes.', econ: -0.9, rev: 350, ind: { economy: -1 }, appeal: { affluent: -5, business: -3, workers: 2, young: 1 } },
  ], 1, { purse: true }),
  slider('n-corporate', 'taxes', 'Corporate tax', 'The tax on company profits.',
    [0.5, 0.75, 1, 1.25, 1.5].map((r, i) => ({ label: ['Very low', 'Low', 'Standard', 'High', 'Very high'][i]!, set: { taxBusiness: r }, econ: lerp(1, -1, i / 4) })),
    2, { purse: true, hint: 'Companies can book profits abroad. Raise it and some will.' }),
  choice('n-tariffs', 'taxes', 'Trade', 'Taxes on what the country imports.', [
    { label: 'Free trade', econ: 0.6, rev: 60, ind: { economy: 2, standing: 3 }, appeal: { business: 2, workers: -1.5 } },
    { label: 'Targeted tariffs', econ: 0, rev: 250 },
    { label: 'Tariffs on everything', note: 'Money for the Treasury and for some factories. Prices rise, and trading partners hit back.', econ: -0.4, rev: 900, ind: { economy: -3, standing: -6 }, appeal: { business: -3, workers: 1.5, middle: -1.5 } },
  ], 1, { purse: true }),

  // ---------- defense & the world ----------
  funding('n-defense', 'safety', 'police', 'Defense funding', 'The armed forces, veterans, intelligence.', { soc: [-0.7, 0.7], hint: 'Strength abroad, and one of the two biggest things the government buys.' }),
  choice('n-posture', 'safety', 'Foreign policy', 'How the country deals with the rest of the world.', [
    { label: 'America first', note: 'Fewer commitments. Allies start making other plans.', soc: 0.6, cost: -200, ind: { standing: -8 }, appeal: { workers: 1 } },
    { label: 'Lead the alliances', soc: 0, ind: { standing: 4 } },
    { label: 'Confront rivals everywhere', note: 'Bases, sanctions and aid on every front.', soc: 0.3, cost: 350, ind: { standing: 2, safety: -1 }, appeal: { young: -1.5 } },
  ], 1),
  choice('n-border', 'safety', 'The border', 'How the border is run.', [
    { label: 'Fast lanes to asylum and work', soc: -0.9, ind: { economy: 1.5, cohesion: -1 }, set: { demand: 0.2 } },
    { label: 'Orderly and enforced', soc: 0.1, cost: 60 },
    { label: 'Wall and mass deportation', note: 'Popular with some, brutal for others, and farms and builders lose workers.', soc: 1, cost: 300, ind: { economy: -2.5, cohesion: -4, standing: -2 }, set: { demand: -0.3 }, appeal: { business: -2 } },
  ], 1),
  choice('n-guns', 'safety', 'Gun laws', 'Federal rules on firearms.', [
    { label: 'Loosen federal rules', soc: 1 },
    { label: 'Background checks', soc: 0, ind: { safety: 0.5 } },
    { label: 'Ban assault weapons', soc: -1, ind: { safety: 1.5 } },
  ], 1),

  // ---------- health ----------
  funding('n-health', 'health', 'health', 'Medicare & Medicaid funding', 'Health care for the old and the poor.', { econ: [0.8, -0.8], appeal: { seniors: [-5, -2.5, 0, 1.5, 2.5] } }),
  choice('n-coverage', 'health', 'Health coverage', 'Who the government makes sure is insured.', [
    { label: 'Repeal the subsidies', econ: 0.9, cost: -250, ind: { health: -5, safetyNet: -3 }, appeal: { workers: -3 } },
    { label: 'Subsidized private plans', econ: 0 },
    { label: 'A public option', econ: -0.6, cost: 350, ind: { health: 5, safetyNet: 2 }, appeal: { workers: 2, business: -1 } },
    { label: 'Medicare for all', note: 'Everyone is covered and private insurance ends. The biggest change to the budget in a century.', econ: -1, cost: 1800, ind: { health: 11, safetyNet: 5, economy: -1 }, appeal: { workers: 4, young: 2, business: -3, affluent: -2 } },
  ], 1),
  choice('n-abortion', 'health', 'Abortion law', 'What federal law says.', [
    { label: 'A national ban', soc: 1, ind: { health: -2, cohesion: -3 }, appeal: { young: -3 } },
    { label: 'Leave it to the states', soc: 0.2 },
    { label: 'A national right', soc: -0.8, ind: { cohesion: -1 } },
  ], 1),

  // ---------- work & retirement ----------
  funding('n-social', 'social', 'social', 'Social Security & welfare funding', 'Pensions, disability, food aid, child credits.', { econ: [0.9, -0.9], appeal: { seniors: [-6, -3, 0, 2, 3] }, hint: 'The biggest line in the budget, and the one retirees watch.' }),
  choice('n-retirement', 'social', 'Retirement age', 'When people may claim Social Security.', [
    { label: 'Raise it to 70', note: 'Saves a fortune. Nothing angers retirees and near-retirees more.', econ: 0.8, cost: -450, appeal: { seniors: -6, workers: -3, middle: -2 } },
    { label: 'Keep it at 67', econ: 0 },
    { label: 'Lower it to 65', econ: -0.8, cost: 400, appeal: { seniors: 3, workers: 2 } },
  ], 1),
  choice('n-minWage', 'social', 'Federal minimum wage', 'The lowest legal wage anywhere in the country.', [
    { label: '$7.25', econ: 0.8 },
    { label: '$12', econ: -0.1, ind: { economy: -0.8, safetyNet: 2 }, appeal: { workers: 2, business: -1.5 } },
    { label: '$17', econ: -0.9, ind: { economy: -2.5, safetyNet: 5 }, appeal: { workers: 4, young: 2, business: -4 } },
  ], 0),
  choice('n-immigration', 'social', 'Legal immigration', 'How many people may come to live and work.', [
    { label: 'Cut it in half', soc: 0.9, ind: { economy: -2 }, set: { demand: -0.3 }, appeal: { business: -2 } },
    { label: 'About a million a year', soc: 0 },
    { label: 'Open the doors wider', soc: -0.8, ind: { economy: 2.5, cohesion: -1.5 }, set: { demand: 0.4 }, appeal: { business: 2 } },
  ], 1, { hint: 'More workers grow the economy. More people need more homes.' }),

  // ---------- housing ----------
  funding('n-housing', 'housing', 'housing', 'Housing funding', 'Vouchers, public housing, tax credits for builders.', { econ: [0.8, -0.8] }),
  choice('n-zoning', 'housing', 'Federal housing push', 'How hard Washington leans on towns to build.', [
    { label: 'Stay out of it', set: { build: -1 }, appeal: { owners: 0.5 } },
    { label: 'Grants for towns that build', set: { build: 0 }, cost: 30 },
    { label: 'No highway money without new homes', note: 'Towns that block housing lose federal road funds.', set: { build: 1 }, appeal: { owners: -2, renters: 2, business: 1 } },
  ], 0, { hint: 'Zoning is local. The only lever a president has is money.' }),

  // ---------- education & science ----------
  funding('n-schools', 'education', 'schools', 'Education funding', 'Federal aid to schools in poor districts.', { econ: [0.5, -0.5] }),
  funding('n-science', 'education', 'culture', 'Science & research funding', 'Laboratories, medical research, space.', { econ: [0.4, -0.4], ind: { economy: [-3, -1.5, 0, 1.5, 3], standing: [-2, -1, 0, 1, 2] } }),
  choice('n-college', 'education', 'College', 'Who pays for it.', [
    { label: 'Loans only', econ: 0.8 },
    { label: 'Grants and cheap loans', econ: 0, cost: 60, appeal: { young: 1 } },
    { label: 'Free public college', econ: -0.9, cost: 280, ind: { schools: 3, economy: 1 }, appeal: { young: 5, middle: 1.5, affluent: -1 } },
  ], 1),

  // ---------- public lands ----------
  funding('n-parks', 'parks', 'parks', 'Public lands funding', 'National parks, forests, wildlife.', { econ: [0.4, -0.4] }),

  // ---------- infrastructure ----------
  funding('n-roads', 'streets', 'roads', 'Infrastructure funding', 'Highways, bridges, ports, water, broadband.', { econ: [0.3, -0.3] }),
  funding('n-transit', 'streets', 'transit', 'Rail & transit funding', 'Passenger rail and city transit.', { econ: [0.7, -0.7], soc: [0.3, -0.3] }),

  // ---------- economy ----------
  slider('n-regulation', 'economy', 'Regulation', 'Rules on banks, workplaces, products and pollution.',
    ['Strict rules', 'Careful', 'Standard', 'Light touch', 'Hands off'].map((label, i) => ({
      label, econ: lerp(-1, 1, i / 4),
      ind: { economy: [-5, -2.5, 0, 2.5, 5][i]!, environment: [4, 2, 0, -2.5, -5][i]!, safetyNet: [2, 1, 0, -1, -2][i]! },
      appeal: { business: [-4, -2, 0, 2, 4][i]! },
    })), 2, { hint: 'Looser rules grow the economy and cost you air, water and worker protections.' }),
  funding('n-industry', 'economy', 'econ', 'Industrial policy funding', 'Subsidies for factories, chips and energy.', { business: [-2, -1, 0, 1, 1.5], appeal: { workers: [-1.5, -0.8, 0, 0.8, 1.5] } }),
  choice('n-cannabis', 'economy', 'Cannabis', 'What federal law says.', [
    { label: 'Illegal', soc: 0.9 },
    { label: 'Leave it to the states', soc: 0 },
    { label: 'Legal and taxed', soc: -0.8, rev: 40, appeal: { young: 2, seniors: -1.5 } },
  ], 0),

  // ---------- energy & climate ----------
  slider('n-energy', 'environment', 'Energy policy', 'Where the country’s power comes from.', [
    { label: 'Drill everywhere', soc: 0.7, ind: { economy: 2, environment: -5 } },
    { label: 'All of the above', soc: 0.1 },
    { label: 'Clean energy subsidies', soc: -0.5, cost: 150, ind: { environment: 6, economy: 0.5 }, appeal: { young: 1.5 } },
    { label: 'Carbon tax and a 2040 deadline', note: 'The fastest way to cut emissions, and a tax everyone pays at the pump.', soc: -0.9, rev: 300, ind: { environment: 12, economy: -4, standing: 2 }, appeal: { business: -4, young: 3, middle: -2, workers: -2 } },
  ], 1),

  // ---------- government ----------
  slider('n-stateAid', 'civic', 'Aid to the states', 'Money Washington sends to governors.',
    ['Almost none', 'Thin', 'Standard', 'Generous', 'Lavish'].map((label, i) => ({
      label, cost: [100, 300, 500, 700, 950][i]!, econ: lerp(0.6, -0.6, i / 4),
      ind: { roads: [-3, -1.5, 0, 1.5, 3][i]!, schools: [-2, -1, 0, 1, 2][i]!, trust: [-1.5, -0.8, 0, 0.8, 1.2][i]! },
    })), 2, { purse: true, hint: 'Governors spend it on schools and roads. Every governor wants more.' }),
  choice('n-voting', 'civic', 'Voting rules', 'Federal rules for elections.', [
    { label: 'Strict ID nationwide', soc: 0.9, ind: { trust: -2, cohesion: -2 } },
    { label: 'Leave it to the states', soc: 0 },
    { label: 'A national voting rights law', soc: -0.9, cost: 5, ind: { trust: 2 } },
  ], 1),
  choice('n-open', 'civic', 'Open government', 'How much the public may see.', [
    { label: 'Closed doors', ind: { trust: -6 } },
    { label: 'Standard' },
    { label: 'Open books', note: 'Visitor logs, contracts and tax returns, all public.', cost: 2, ind: { trust: 7 } },
  ], 1),
];

// ---------- districts: offsets, need, and a district's own version of a measure ----------

/** How well-served each group's neighborhoods tend to be. */
const SERVED: Record<GroupId, number> = { affluent: 1, middle: 0.45, business: 0.3, seniors: 0.25, young: -0.35, workers: -0.9 };
/** How strongly that shows up in each indicator. Transit runs the other way: dense, poorer districts have more of it. */
const OFFSET_SCALE: Record<IndicatorId, number> = { economy: 0.8, safety: 1, health: 0.7, schools: 1, roads: 0.6, parks: 0.8, transit: -0.5, environment: 0.6, safetyNet: 0.5, cohesion: 0.3, trust: 0.3, standing: 0 };
const INDS = Object.keys(OFFSET_SCALE) as IndicatorId[];

const offsetCache = new Map<string, Record<string, Record<IndicatorId, number>>>();
/** How far each district starts from the place's average on each indicator. The weighted mean is zero. */
export function districtOffsets(place: PlaceDef): Record<string, Record<IndicatorId, number>> {
  const hit = offsetCache.get(place.id);
  if (hit) return hit;
  const served = (d: DistrictDef) => {
    const raw = GROUP_IDS.map((g) => place.shares[g] * (d.skew[g] ?? 1));
    const sum = raw.reduce((a, b) => a + b, 0);
    return GROUP_IDS.reduce((a, g, i) => a + (raw[i]! / sum) * SERVED[g], 0);
  };
  const W = place.districts.reduce((a, d) => a + d.weight, 0);
  const mean = place.districts.reduce((a, d) => a + d.weight * served(d), 0) / W;
  const out: Record<string, Record<IndicatorId, number>> = {};
  for (const d of place.districts) {
    const x = 22 * (served(d) - mean);
    out[d.id] = Object.fromEntries(INDS.map((i) => [i, Math.max(-14, Math.min(14, x * OFFSET_SCALE[i]))])) as Record<IndicatorId, number>;
  }
  offsetCache.set(place.id, out);
  return out;
}

/** The indicator a measure mostly moves. */
export function primaryInd(l: Lever): IndicatorId | undefined {
  const o = l.options[l.options.length - 1]!;
  let best: IndicatorId | undefined;
  for (const [k, v] of Object.entries(o.ind ?? {})) if (best === undefined || Math.abs(v) > Math.abs(o.ind![best]!)) best = k as IndicatorId;
  return best;
}

/** The same program does more where things are worse. Weighted over the districts this averages 1. */
export function needFactor(place: PlaceDef, districtId: string, ind?: IndicatorId): number {
  if (!ind) return 1;
  const off = districtOffsets(place);
  const raw = (id: string) => Math.max(0.6, Math.min(1.5, 1 - off[id]![ind]! / 22));
  const W = place.districts.reduce((a, d) => a + d.weight, 0);
  const mean = place.districts.reduce((a, d) => a + d.weight * raw(d.id), 0) / W;
  return raw(districtId) / mean;
}

export const zoneId = (base: string, place: PlaceDef, districtId: string) => `${base}@${place.id}:${districtId}`;
export function parseZone(id: string): { base: string; placeId: string; districtId: string } | undefined {
  const at = id.indexOf('@');
  if (at < 0) return undefined;
  const colon = id.indexOf(':', at);
  return { base: id.slice(0, at), placeId: id.slice(at + 1, colon), districtId: id.slice(colon + 1) };
}

/** An option's effects scaled: `e` for what it does, `c` for what it costs. Positions are dropped. */
function scaled(o: Option, e: number, c: number, label: string): Option {
  const mul = <K extends string>(r: Partial<Record<K, number>> | undefined, k: number) => (r ? (Object.fromEntries(Object.entries(r).map(([key, v]) => [key, (v as number) * k])) as Record<K, number>) : undefined);
  return {
    label, ind: mul(o.ind, e), set: mul(o.set as Record<string, number> | undefined, e) as OptionSet | undefined, m: mul(o.m, e), appeal: mul(o.appeal, e),
    stake: mul(o.stake, Math.sign(e) * Math.max(Math.abs(e), 0.35)), cost: o.cost ? o.cost * c : undefined, rev: o.rev ? o.rev * c : undefined, local: o.local,
  };
}

/** How a facility is spread over a place at the start: sites per step, the share of the place one step serves, and each district's steps. */
export function sitePlan(place: PlaceDef, base: Lever) {
  const total = Math.max(1, Math.round(place.pop / base.per!));
  const unit = Math.max(1, Math.round(total / (place.districts.length * 2)));
  const steps = Math.max(1, Math.round(total / unit));
  const W = place.districts.reduce((a, d) => a + d.weight, 0);
  // Largest remainders, so the steps add up exactly.
  const exact = place.districts.map((d) => (d.weight / W) * steps);
  const levels = exact.map(Math.floor);
  const order = exact.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r);
  for (let k = 0, left = steps - levels.reduce((a, b) => a + b, 0); k < left; k++) levels[order[k]!.i]!++;
  return { unit, share: Math.min(0.5, (unit * base.per!) / place.pop), levels: Object.fromEntries(place.districts.map((d, i) => [d.id, levels[i]!])) as Record<string, number> };
}

/** How much of the full effect, and of the full cost, a level of scope brings: level k of n. */
export const levelEffect = (k: number, n: number) => (k <= 0 ? 0 : (k / n) ** 0.7);
export const levelCost = (k: number, n: number) => (k <= 0 ? 0 : k / n);

function zoneLever(place: PlaceDef, base: Lever, d: DistrictDef): Lever {
  const W = place.districts.reduce((a, x) => a + x.weight, 0);
  const w = d.weight / W;
  const nf = needFactor(place, d.id, primaryInd(base));
  const on = base.options[1]!;
  const common = { id: zoneId(base.id, place, d.id), area: base.area, name: `${base.name} in ${d.name}`, line: base.line, hint: base.hint, purse: base.purse, base: base.id, districtId: d.id, months: base.months };
  if (base.kind === 'initiative') {
    // Each level of scope: the first steps do the most good for the money.
    const N = base.scope!.length;
    const options: Option[] = [{ label: 'None' }];
    for (let k = 1; k <= N; k++) options.push({ ...scaled(on, levelEffect(k, N) * w * nf, levelCost(k, N) * w, base.scope![k - 1]!), local: (on.local ?? 0) * levelEffect(k, N) });
    return {
      // One step of scope costs its share of the whole job.
      ...common, kind: 'initiative', options, def: 0, scope: base.scope, capital: ((base.capital ?? 0) * w) / N, modes: base.modes, needs: base.needs,
      needKey: base.needs ? zoneId(base.needs.base, place, d.id) : undefined, feeds: tierLevers(place).some((x) => x.needs?.base === base.id),
    };
  }
  if (base.kind === 'facility') {
    const plan = sitePlan(place, base);
    const start = plan.levels[d.id]!;
    const top = Math.max(start + 1, Math.min(6, Math.max(2, start + 2)));
    const options: Option[] = [];
    for (let k = 0; k <= top; k++) options.push(scaled(on, (k - start) * plan.share * nf, (k - start) * plan.share, String(k * plan.unit)));
    return { ...common, kind: 'facility', options, def: start, unit: plan.unit, capital: (base.capital ?? 0) * plan.share };
  }
  return { ...common, kind: 'program', options: [{ label: 'No' }, scaled(on, w * nf, w, 'Yes')], def: 0 };
}

/** Whether a place can use a measure at all (size, geography). Returns the reason it cannot. */
export function unavailable(place: PlaceDef, l: Lever): string | undefined {
  const b = l.base ? leverDef(l.base) : l;
  if (b.minPop && place.pop < b.minPop) return `${place.name} is too small for this (it takes about ${b.minPop.toLocaleString()} people)`;
  if (b.maxPop && place.pop > b.maxPop) return `${place.name} is too big for this`;
  if (b.tags && !b.tags.some((t) => place.tags.includes(t))) return `Not something ${place.name} needs`;
  return undefined;
}

/** The older dials of a state or the nation also move its own finer scores and headline numbers. */
function extend(levers: Lever[], extra: Record<string, (Record<string, number> | undefined)[]>): Lever[] {
  return levers.map((l) => {
    const x = extra[l.id];
    if (!x) return l;
    if (x.length !== l.options.length) throw new Error(`${l.id}: ${x.length} extras for ${l.options.length} options`);
    return { ...l, options: l.options.map((o, i) => (x[i] ? { ...o, m: { ...o.m, ...x[i] } } : o)) };
  });
}

const LOCAL: Lever[] = [...LEVERS, ...MEASURES, ...MORE_MEASURES, ...MORE_MEASURES_3];
/** Everything a state can do, and everything Washington can. */
export const STATE_ALL: Lever[] = [...extend(STATE_LEVERS, STATE_EXTRA), ...STATE_MEASURES, ...STATE_MORE];
export const NATION_ALL: Lever[] = [...extend(NATION_LEVERS, NATION_EXTRA), ...NATION_MEASURES, ...NATION_MORE];
const tierLevers = (place: PlaceDef): Lever[] => (place.level === 'nation' ? NATION_ALL : place.level === 'state' ? STATE_ALL : LOCAL);
const byId = new Map<string, Lever>();
for (const l of [...LOCAL, ...STATE_ALL, ...NATION_ALL]) byId.set(l.id, l);

const settingCache = new Map<string, Lever[]>();
/** Every dial a place keeps a setting for: its measures, and each district's version of the zoned ones. */
export function leversOf(place: PlaceDef): Lever[] {
  let out = settingCache.get(place.id);
  if (!out) {
    out = [];
    // The nation has no districts of its own to target: fifty states are not neighborhoods.
    const zones = place.level !== 'nation';
    for (const l of tierLevers(place)) {
      if (unavailable(place, l) && (l.tags || l.maxPop)) continue;
      // Facilities and initiatives exist only district by district.
      if (l.kind !== 'facility' && l.kind !== 'initiative') out.push(l);
      if (l.zoned && zones) for (const d of place.districts) out.push(leverDef(zoneId(l.id, place, d.id)));
    }
    settingCache.set(place.id, out);
  }
  return out;
}

/** The measures as the player sees them: one entry each, districts folded in. */
export const measuresOf = (place: PlaceDef): Lever[] =>
  tierLevers(place).filter((l) => !(unavailable(place, l) && (l.tags || l.maxPop)));
/** A zoned measure's district versions. */
export const zonesOf = (place: PlaceDef, baseId: string): Lever[] => place.districts.map((d) => leverDef(zoneId(baseId, place, d.id)));
export const areasOf = (place: PlaceDef) => (place.level === 'nation' ? NATION_AREAS : place.level === 'state' ? STATE_AREAS : AREAS);

export function leverDef(id: string): Lever {
  let l = byId.get(id);
  if (l) return l;
  if (id.startsWith(PLAN_MARK)) {
    l = planLever(parsePlan(id));
    byId.set(id, l);
    return l;
  }
  if (isChange(id)) {
    const c = parseChange(id);
    const base = byId.get(c.base);
    const place = anyPlace(c.placeId);
    if (!base?.design || !place) throw new Error(`Unknown design change ${id}`);
    l = changeLever(base, place, c.from, c.to);
    byId.set(id, l);
    return l;
  }
  const z = parseZone(id);
  const base = z && byId.get(z.base);
  const place = z ? [...PLACES, ...STATE_PLACES].find((p) => p.id === z.placeId) : undefined;
  const district = place?.districts.find((d) => d.id === z!.districtId);
  if (!base || !place || !district) throw new Error(`Unknown dial ${id}`);
  l = zoneLever(place, base, district);
  byId.set(id, l);
  return l;
}

// ---------- plans: one decision that moves an initiative in several districts at once ----------

const PLAN_MARK = '~';
export const isPlan = (id: string) => id.startsWith(PLAN_MARK);

/** How well it is built: what it achieves and what it costs, next to the standard job. */
export const QUALITY = [
  { name: 'Basic', note: 'The cheapest version that counts. It wears out faster and people can tell.', e: 0.78, c: 0.8 },
  { name: 'Standard', note: 'What most places build.', e: 1, c: 1 },
  { name: 'Premium', note: 'Built to last and to be noticed. A third dearer to set up and to run.', e: 1.18, c: 1.3 },
];
/** How fast it is built: the time it takes and what the whole job costs, next to the normal pace. */
export const PACE = [
  { name: 'Rush it', note: 'Overtime and night shifts. Done sooner, at a premium.', months: 0.6, total: 1.15 },
  { name: 'Normal pace', note: '', months: 1, total: 1 },
  { name: 'Spread it out', note: 'Less out of each month’s budget; a little more in the end.', months: 1.6, total: 1.07 },
];
const OWN: Mode = { name: 'Do it ourselves', note: '', capital: 1, cost: 1, effect: 1 };
export const modesOf = (base: Lever): Mode[] => base.modes ?? [OWN];

/** The id a plan goes by. Everything about it is in the id, so it means the same in any saved game. */
export function planId(spec: PlanSpec): string {
  const steps = [...spec.steps].sort((a, b) => a.d.localeCompare(b.d)).map((s) => `${s.d}:${s.from}>${s.to}${s.eff !== undefined && s.eff < 0.995 ? `@${Math.round(s.eff * 100)}` : ''}`);
  return [PLAN_MARK + spec.base, spec.placeId, steps.join(','), `${spec.mode}${spec.quality}${spec.pace}`].join(PLAN_MARK);
}
export function parsePlan(id: string): PlanSpec {
  const [, base, placeId, steps, terms] = id.split(PLAN_MARK);
  if (!base || !placeId || steps === undefined || !terms) throw new Error(`Unknown plan ${id}`);
  return {
    base, placeId, mode: Number(terms[0]), quality: Number(terms[1]), pace: Number(terms[2]),
    steps: steps.split(',').filter(Boolean).map((t) => {
      const m = /^(.+):(\d+)>(\d+)(?:@(\d+))?$/.exec(t);
      if (!m) throw new Error(`Unknown plan step ${t}`);
      return { d: m[1]!, from: Number(m[2]), to: Number(m[3]), eff: m[4] ? Number(m[4]) / 100 : undefined };
    }),
  };
}

/** The setting a step of a plan moves. */
export const stepKey = (spec: PlanSpec, place: PlaceDef, d: string) => (d === '*' ? spec.base : zoneId(spec.base, place, d));
export const anyPlace = (id: string) => (id === NATION.id ? NATION : [...PLACES, ...STATE_PLACES].find((p) => p.id === id));

function addInto(into: Option, o: Option, e: number, c: number) {
  const num = <K extends string>(a: Partial<Record<K, number>> | undefined, b: Partial<Record<K, number>> | undefined, k: number) => {
    if (!b) return a;
    const out = { ...a } as Record<string, number>;
    for (const [key, v] of Object.entries(b)) out[key] = (out[key] ?? 0) + (v as number) * k;
    return out as Partial<Record<K, number>>;
  };
  into.ind = num(into.ind, o.ind, e);
  into.m = num(into.m, o.m, e) as Record<string, number> | undefined;
  into.appeal = num(into.appeal, o.appeal, e);
  into.stake = num(into.stake, o.stake, e) as Record<string, number> | undefined;
  into.set = num(into.set as Record<string, number> | undefined, o.set as Record<string, number> | undefined, e) as OptionSet | undefined;
  if (o.cost) into.cost = (into.cost ?? 0) + o.cost * c;
  if (o.rev) into.rev = (into.rev ?? 0) + o.rev * c;
}

/** What a plan says, in a few words: "main streets and connectors in Downtown and Riverside". */
export function planSummary(spec: PlanSpec): string {
  const place = anyPlace(spec.placeId);
  const base = leverDef(spec.base);
  if (!place) return '';
  const label = (d: string, k: number) => leverDef(stepKey(spec, place, d)).options[k]?.label ?? String(k);
  const name = (d: string) => place.districts.find((x) => x.id === d)?.name ?? d;
  const list = (ds: string[]) => (ds.length === place.districts.length && ds.length > 1 ? 'everywhere' : ds.length > 3 ? `in ${ds.length} ${place.level === 'state' ? 'regions' : 'districts'}` : `in ${ds.map(name).join(', ').replace(/, ([^,]*)$/, ' and $1')}`);
  if (spec.steps.length === 1 && spec.steps[0]!.d === '*') return spec.steps[0]!.to > spec.steps[0]!.from ? 'build it' : 'close it';
  const byTo = new Map<number, string[]>();
  for (const s of spec.steps) byTo.set(s.to, [...(byTo.get(s.to) ?? []), s.d]);
  const parts = [...byTo.entries()].sort((a, b) => b[0] - a[0]).map(([to, ds]) => {
    if (to === 0) return `end it ${list(ds)}`;
    if (base.kind === 'facility') return `${ds.map((d) => `${label(d, to)} in ${name(d)}`).join(', ')}`;
    return `${label(ds[0]!, to).toLowerCase()} ${list(ds)}`;
  });
  return parts.join('; ');
}

/** A plan as a single dial with two positions: as things are, and as planned. */
function planLever(spec: PlanSpec): Lever {
  const place = anyPlace(spec.placeId);
  const base = byId.get(spec.base);
  if (!place || !base) throw new Error(`Unknown plan for ${spec.base} in ${spec.placeId}`);
  const q = QUALITY[spec.quality] ?? QUALITY[1]!;
  const mode = modesOf(base)[spec.mode] ?? OWN;
  const pace = PACE[spec.pace] ?? PACE[1]!;
  const planned: Option = { label: 'As planned' };
  let capital = 0;
  let grows = 0;
  let net = 0;
  for (const s of spec.steps) {
    const l = leverDef(stepKey(spec, place, s.d));
    const a = l.options[s.from];
    const b = l.options[s.to];
    if (!a || !b) throw new Error(`Plan step out of range: ${l.id} ${s.from}>${s.to}`);
    const up = s.to > s.from;
    net += s.to - s.from;
    // What is added is built to this plan's terms; what is taken away goes as it was.
    const e = up ? q.e * mode.effect * (s.eff ?? 1) : 1;
    const c = up ? q.c * mode.cost : 1;
    addInto(planned, b, e, c);
    addInto(planned, a, -e, -c);
    if (up) {
      grows++;
      capital += (l.capital ?? 0) * (s.to - s.from) * q.c * mode.capital * pace.total;
    }
  }
  const on = base.options[base.options.length - 1]!;
  const sign = Math.sign(net) || 1;
  if (on.econ !== undefined) planned.econ = sign * on.econ;
  if (on.soc !== undefined) planned.soc = sign * on.soc;
  const asIs: Option = { label: 'As it is', econ: on.econ !== undefined ? -0.5 * sign * on.econ : undefined, soc: on.soc !== undefined ? -0.5 * sign * on.soc : undefined };
  return {
    id: planId(spec), area: base.area, name: `${base.name}: ${planSummary(spec)}`, line: base.line, hint: base.hint, kind: 'program', options: [asIs, planned], def: 0,
    purse: base.purse, capital: grows ? capital : undefined, months: grows && base.months ? Math.max(1, Math.round(base.months * pace.months)) : undefined, plan: spec,
  };
}
