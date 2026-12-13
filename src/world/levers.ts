// The policy dials: 34 in 11 areas. Each option says what it does to the model, what it costs,
// where it sits politically and who it pleases directly.
import type { AreaId, FundId, Lever, Option } from './types';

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
  x: { econ?: [number, number]; soc?: [number, number]; hint?: string; business?: number[] } = {},
): Lever {
  const options: Option[] = FUND_LEVELS.map((lv, i) => {
    const t = i / 4;
    const o: Option = { label: FUND_LABELS[i]!, fund: lv };
    if (x.econ) o.econ = lerp(x.econ[0], x.econ[1], t);
    if (x.soc) o.soc = lerp(x.soc[0], x.soc[1], t);
    if (x.business) o.appeal = { business: x.business[i]! };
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

export const leverDef = (id: string): Lever => {
  const l = LEVERS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown dial ${id}`);
  return l;
};
