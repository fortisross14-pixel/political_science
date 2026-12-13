// What only Washington does: trade, the armed forces, the dollar, programs measured in
// hundreds of dollars per American, and projects that outlast a presidency.
// Money is $ per resident of the country per year (`cost`, `rev`) or one time (`capital`).
// `m` moves the nation's finer scores (`n.<id>`) and its headline numbers (`x.<id>`, see macro.ts).
import { choice, prog, project } from './measures';
import type { Lever } from './types';

export const NATION_MEASURES: Lever[] = [
  // ---------- taxes & trade ----------
  choice('n-tradeDeals', 'taxes', 'Trade agreements', 'The deals that set the terms of trade with allies and rivals.', [
    { label: 'Walk away from them', note: 'Factories cheer. Farmers and exporters lose their markets.', econ: -0.3, soc: 0.4, ind: { standing: -4 }, m: { 'x.gdp': -0.3, 'x.inflation': 0.3, 'x.trade': 0.5, 'n.trade': -12, 'n.industry': 5 }, appeal: { workers: 1.5, business: -2.5 }, stake: { labor: 4, chamber: -5, farm: -6 } },
    { label: 'As they are' },
    { label: 'Sign new ones', note: 'Cheaper goods and bigger markets. Some towns lose their plant.', econ: 0.5, ind: { economy: 1.5, standing: 3 }, m: { 'x.gdp': 0.2, 'x.inflation': -0.2, 'x.trade': -0.3, 'n.trade': 10, 'n.industry': -4 }, appeal: { workers: -2, business: 2.5 }, stake: { labor: -5, chamber: 5, farm: 4 } },
  ], 1),
  prog('n-buyAmerican', 'taxes', 'Buy American rules', 'Federal money buys American steel, ships and chips.',
    { cost: 60, ind: { standing: -1.5 }, m: { 'n.industry': 8, 'x.trade': 0.3, 'x.inflation': 0.15 }, appeal: { workers: 2 }, stake: { labor: 4, chamber: -2, defense: 2 } }, { pos: { econ: -0.3 } }),
  prog('n-exportBank', 'taxes', 'Export financing', 'Loans and guarantees for companies selling abroad.',
    { cost: 20, m: { 'x.trade': 0.4, 'n.trade': 4 }, stake: { chamber: 3, farm: 3 } }),
  prog('n-carbonTariff', 'taxes', 'Carbon border tax', 'A tariff on goods from countries that pollute freely.',
    { rev: 120, ind: { environment: 1.5, standing: -1.5 }, m: { 'x.trade': 0.3, 'x.inflation': 0.2, 'n.trade': -5 }, stake: { greens: 4, chamber: -3 } }, { pos: { econ: -0.4 }, purse: true }),
  prog('n-irs', 'taxes', 'Fund tax enforcement', 'More auditors for the returns that hide the most.',
    { cost: 30, rev: 190, ind: { trust: 1 }, appeal: { affluent: -2, business: -1.5 }, stake: { patron: -5, chamber: -2 } }, { pos: { econ: -0.4 }, purse: true }),
  prog('n-childCredit', 'taxes', 'Expanded child tax credit', 'A monthly payment for every child.',
    { cost: 330, ind: { safetyNet: 4 }, m: { 'n.poverty': 12 }, appeal: { workers: 3.5, young: 2, middle: 1.5 }, stake: { labor: 2 } }, { pos: { econ: -0.7 }, purse: true }),

  // ---------- defense & the world ----------
  project('n-fleet', 'safety', 'Naval shipbuilding program', 'Sixty new ships over a decade.',
    { cost: 90, ind: { standing: 2 }, m: { 'x.military': 8, 'n.readiness': 10, 'n.industry': 4 }, stake: { defense: 6, labor: 3 } }, { capital: 900, months: 60, pos: { soc: 0.4 } }),
  project('n-missileDefense', 'safety', 'Missile defense shield', 'Interceptors and the radars to guide them.',
    { cost: 50, m: { 'x.military': 5, 'n.readiness': 6 }, stake: { defense: 5 } }, { capital: 600, months: 48, pos: { soc: 0.5 } }),
  prog('n-nuclearModern', 'safety', 'Modernize the nuclear arsenal', 'New missiles, bombers and submarines for the deterrent.',
    { cost: 110, ind: { standing: -1 }, m: { 'x.military': 5 }, stake: { defense: 5, greens: -3 } }, { pos: { soc: 0.6 } }),
  prog('n-cyber', 'safety', 'Cyber command', 'Defending the grid, the banks and the ballot from attack.',
    { cost: 45, ind: { safety: 1 }, m: { 'x.military': 4, 'n.readiness': 6 }, stake: { defense: 3 } }),
  choice('n-troopsAbroad', 'safety', 'Forces overseas', 'How many Americans in uniform are stationed abroad.', [
    { label: 'Bring them home', note: 'Money saved. Allies start hedging.', soc: 0.4, cost: -180, ind: { standing: -5 }, m: { 'x.military': -3, 'n.alliances': -10 }, appeal: { young: 1.5, workers: 1 }, stake: { defense: -4 } },
    { label: 'As deployed' },
    { label: 'Forward bases everywhere', note: 'Rivals think twice. The forces are stretched thin.', soc: 0.3, cost: 220, ind: { standing: 3 }, m: { 'x.military': 3, 'n.alliances': 6, 'n.readiness': -3 }, stake: { defense: 4 } },
  ], 1),
  prog('n-foreignAid', 'safety', 'Double foreign aid', 'Food, vaccines and development money abroad.',
    { cost: 90, ind: { standing: 6 }, m: { 'n.alliances': 10 }, appeal: { workers: -1 } }, { pos: { soc: -0.5 } }),
  prog('n-veteransCare', 'safety', 'Veterans’ health overhaul', 'Shorter waits, more clinics, private care when the wait is long.',
    { cost: 70, ind: { health: 1 }, m: { 'n.veterans': 16 }, appeal: { seniors: 2 } }),
  prog('n-borderTech', 'safety', 'Border technology and judges', 'Scanners at the crossings and enough judges to hear cases in weeks.',
    { cost: 40, ind: { safety: 1, cohesion: 1 }, m: { 'n.border': 10 } }),
  prog('n-surveillance', 'safety', 'Wider surveillance powers', 'More authority to read and listen, at home and abroad.',
    { cost: 30, ind: { safety: 1.5, trust: -3 }, m: { 'n.readiness': 3, 'n.trust': -5 }, appeal: { young: -1.5 } }, { pos: { soc: 0.8 } }),

  // ---------- health ----------
  prog('n-drugPrices', 'health', 'Negotiate drug prices', 'Medicare bargains for what it buys.',
    { cost: -120, ind: { health: 1.5 }, m: { 'n.costs': 10, 'n.medicare': 6 }, appeal: { seniors: 4, workers: 2 }, stake: { hospital: -6, seniorsCouncil: 6 } }, { pos: { econ: -0.6 } }),
  prog('n-medicareDental', 'health', 'Dental and vision in Medicare', 'Teeth, eyes and ears covered for retirees.',
    { cost: 180, m: { 'n.medicare': 10 }, appeal: { seniors: 5 }, stake: { seniorsCouncil: 6 } }, { pos: { econ: -0.6 }, purse: true }),
  prog('n-mentalHealth', 'health', 'Mental health and addiction', 'Clinics and crisis lines in every county.',
    { cost: 60, ind: { health: 2, safety: 0.8 }, m: { 'n.coverage': 3 } }, { pos: { soc: -0.2 } }),
  prog('n-pandemic', 'health', 'Pandemic preparedness', 'Stockpiles, labs and a plan.',
    { cost: 40, ind: { health: 1.5 }, m: { 'n.disaster': 5 } }),
  prog('n-ruralHospitals', 'health', 'Keep rural hospitals open', 'Federal payments to hospitals that would otherwise close.',
    { cost: 50, ind: { health: 2 }, m: { 'n.coverage': 4 }, stake: { farm: 3, hospital: 3 } }),

  // ---------- work & retirement ----------
  choice('n-ssFix', 'social', 'Social Security’s shortfall', 'The fund pays out more than it takes in.', [
    { label: 'Leave it for later' },
    { label: 'Lift the cap on the payroll tax', note: 'High earners pay on all their wages.', econ: -0.7, rev: 320, m: { 'n.retirement': 10 }, appeal: { affluent: -4, seniors: 2 }, stake: { seniorsCouncil: 5, chamber: -4, patron: -4 } },
    { label: 'Trim benefits for high earners', econ: 0.5, cost: -200, m: { 'n.retirement': 6 }, appeal: { affluent: -2, seniors: -2.5 }, stake: { seniorsCouncil: -4 } },
  ], 0, { purse: true, hint: 'Either choice makes an enemy. Doing nothing makes none, yet.' }),
  prog('n-paidLeave', 'social', 'National paid leave', 'Twelve paid weeks for a new child or a sick parent.',
    { cost: 200, ind: { safetyNet: 3, economy: -0.8 }, appeal: { workers: 3.5, young: 2.5, business: -3 }, stake: { chamber: -5, labor: 6 } }, { pos: { econ: -0.8 }, purse: true }),
  prog('n-jobsProgram', 'social', 'Public jobs guarantee', 'Anyone who wants work gets a job on a public project.',
    { cost: 400, ind: { safetyNet: 3 }, m: { 'x.jobless': -0.9, 'x.inflation': 0.3, 'n.wages': 8 }, appeal: { workers: 4, business: -3 }, stake: { labor: 6, chamber: -5 } }, { pos: { econ: -1 }, purse: true }),
  prog('n-unionLaw', 'social', 'Make organizing easier', 'Card check, and penalties for firing organizers.',
    { ind: { economy: -0.6 }, m: { 'n.wages': 8 }, appeal: { workers: 3, business: -3.5 }, stake: { labor: 7, chamber: -6 } }, { pos: { econ: -0.8 } }),
  prog('n-childcare', 'social', 'Child care for working families', 'No family pays more than a tenth of its income.',
    { cost: 260, ind: { safetyNet: 2.5, economy: 1.2 }, m: { 'x.jobless': -0.2, 'n.poverty': 5 }, appeal: { young: 3, middle: 2 }, stake: { labor: 2 } }, { pos: { econ: -0.6 }, purse: true }),
  prog('n-retrain', 'social', 'Retraining for laid-off workers', 'Tuition and a wage while learning the next trade.',
    { cost: 50, m: { 'x.jobless': -0.25, 'n.wages': 3, 'n.industry': 3 }, stake: { labor: 3, chamber: 2 } }),

  // ---------- housing ----------
  prog('n-vouchers', 'housing', 'Housing vouchers for all who qualify', 'Rent help stops being a lottery.',
    { cost: 160, set: { homeless: -2 }, ind: { safetyNet: 2 }, m: { 'n.poverty': 4 } }, { pos: { econ: -0.6 }, purse: true }),
  project('n-millionHomes', 'housing', 'Build a million homes', 'Federal land, federal loans, and a deadline.',
    { set: { build: 0.6 }, m: { 'n.supply': 18 }, appeal: { young: 2, renters: 1.5 }, stake: { builders: 6, labor: 3 } }, { capital: 700, months: 48, pos: { econ: -0.3 } }),
  prog('n-downPayment', 'housing', 'First-home down payment aid', 'A grant toward a first home.',
    { cost: 90, set: { demand: 0.2 }, appeal: { young: 3, middle: 1 }, stake: { builders: 3 } }, { hint: 'Where homes are scarce, it mostly raises prices.' }),

  // ---------- education & science ----------
  prog('n-preK', 'education', 'Universal pre-K', 'A free place for every three- and four-year-old in the country.',
    { cost: 240, ind: { schools: 4, safetyNet: 1.5 }, m: { 'n.schools': 8 }, appeal: { young: 2.5, middle: 2 }, stake: { teachers: 5 } }, { pos: { econ: -0.6 }, purse: true }),
  prog('n-loanRelief', 'education', 'Student debt relief', 'Cancel part of what graduates owe.',
    { cost: 220, m: { 'n.collegeCost': 12 }, appeal: { young: 5, middle: -1, seniors: -1.5 } }, { pos: { econ: -0.8 }, purse: true }),
  prog('n-pell', 'education', 'Double Pell grants', 'Bigger grants for students from poorer families.',
    { cost: 110, m: { 'n.collegeCost': 10 }, appeal: { young: 3, workers: 1.5 } }, { pos: { econ: -0.5 } }),
  prog('n-tradeSchools', 'education', 'Trade schools and apprenticeships', 'A path that is not a four-year degree.',
    { cost: 50, ind: { schools: 1 }, m: { 'n.industry': 5, 'x.jobless': -0.15 }, stake: { labor: 3, chamber: 3 } }),
  project('n-moonshot', 'education', 'A research moonshot', 'Cancer, fusion and the next generation of chips.',
    { cost: 60, ind: { economy: 3, schools: 1, standing: 2 }, m: { 'n.research': 20, 'n.innovation': 14, 'x.gdp': 0.25 } }, { capital: 500, months: 60 }),
  project('n-moon', 'education', 'Return to the Moon', 'Americans on the lunar surface again, and a base to stay.',
    { ind: { standing: 3, cohesion: 1.5 }, m: { 'n.research': 8, 'n.unity': 4 }, stake: { defense: 3 } }, { capital: 300, months: 72 }),

  // ---------- public lands ----------
  choice('n-drilling', 'parks', 'Drilling on federal land', 'Oil, gas and mining leases on land the country owns.', [
    { label: 'No new leases', soc: -0.5, ind: { environment: 3 }, m: { 'n.lands': 10, 'n.energyPrice': -6, 'x.inflation': 0.15 }, stake: { greens: 6, chamber: -3 } },
    { label: 'As it is' },
    { label: 'Open it up', soc: 0.5, rev: 60, ind: { environment: -4 }, m: { 'n.lands': -12, 'n.energyPrice': 8, 'x.trade': 0.3, 'x.inflation': -0.2 }, stake: { greens: -7, chamber: 4 } },
  ], 1),
  prog('n-parksFund', 'parks', 'Fix the national parks', 'Roads, lodges and trails that have waited forty years.',
    { cost: 12, ind: { parks: 4 }, m: { 'n.parks': 12 }, stake: { greens: 3 } }),

  // ---------- infrastructure ----------
  project('n-roadsBill', 'streets', 'Rebuild the interstates', 'Every interstate bridge and the worst of the pavement.',
    { ind: { roads: 8, economy: 2.5 }, m: { 'n.roads': 22, 'x.gdp': 0.2 }, stake: { builders: 6, labor: 5 } }, { capital: 1200, months: 60 }),
  project('n-hsr', 'streets', 'National high-speed rail', 'Fast trains on the busiest corridors, coast to coast.',
    { ind: { transit: 14, economy: 3, environment: 3 }, m: { 'n.rail': 40 }, appeal: { young: 2 }, stake: { labor: 6, greens: 5 } }, { capital: 2500, months: 120, pos: { econ: -0.6 } }),
  project('n-gridUp', 'streets', 'Rebuild the power grid', 'New lines, storage and protection against storms.',
    { ind: { economy: 2, environment: 2.5 }, m: { 'n.grid': 20, 'n.energyPrice': 8, 'n.disaster': 6 }, stake: { labor: 4, greens: 3 } }, { capital: 900, months: 60 }),
  project('n-ports', 'streets', 'Modernize the ports', 'Automation, dredging and rail links.',
    { ind: { economy: 1.5 }, m: { 'x.trade': 0.4, 'n.grid': 8, 'n.trade': 4 }, stake: { labor: -2, chamber: 4, farm: 2 } }, { capital: 400, months: 36 }),
  prog('n-broadband', 'streets', 'Broadband for every home', 'A fast connection in every county.',
    { cost: 35, ind: { economy: 1 }, m: { 'n.grid': 8 }, stake: { farm: 4 } }),

  // ---------- economy ----------
  choice('n-fed', 'economy', 'The central bank', 'How hard you lean on the people who set interest rates.', [
    { label: 'Demand lower rates', note: 'Growth and jobs now. Prices later, and the markets stop trusting the bank.', ind: { trust: -3 }, m: { 'x.gdp': 0.6, 'x.jobless': -0.4, 'x.inflation': 1.3 }, appeal: { business: 1 } },
    { label: 'Hands off' },
    { label: 'Back a hard fight on inflation', note: 'Prices cool. So does everything else.', m: { 'x.gdp': -0.6, 'x.jobless': 0.5, 'x.inflation': -1.2 }, appeal: { seniors: 1 } },
  ], 1, { hint: 'The one dial that moves growth, jobs and prices at once, in opposite directions.' }),
  prog('n-chips', 'economy', 'Bring chip making home', 'Subsidies for factories built here.',
    { cost: 130, ind: { economy: 2, standing: 1 }, m: { 'n.industry': 14, 'n.innovation': 8, 'x.trade': 0.3 }, stake: { chamber: 4, labor: 3, defense: 2 } }, { pos: { econ: -0.2 } }),
  prog('n-antitrust', 'economy', 'Break up monopolies', 'Lawsuits against the biggest companies in tech, food and medicine.',
    { ind: { economy: 0.5 }, m: { 'n.innovation': 6, 'x.inflation': -0.2 }, appeal: { business: -3.5, workers: 1.5, young: 1.5 }, stake: { chamber: -6, patron: -4, farm: 2 } }, { pos: { econ: -0.7 } }),
  prog('n-smallBiz', 'economy', 'Small business lending', 'Federal guarantees for loans banks will not make.',
    { cost: 40, m: { 'n.innovation': 4, 'x.jobless': -0.1 }, appeal: { business: 1.5 }, stake: { chamber: 3 } }),
  prog('n-farmBill', 'economy', 'Bigger farm supports', 'Crop insurance and price floors.',
    { cost: 70, m: { 'x.trade': 0.15 }, appeal: { business: 0.5 }, stake: { farm: 7 } }, { pos: { econ: -0.1 } }),

  // ---------- energy & climate ----------
  project('n-cleanPower', 'environment', 'Clean power build-out', 'Wind, solar, storage and the lines between them.',
    { cost: 40, ind: { environment: 8, economy: 1.5 }, m: { 'n.emissions': 22, 'n.energyPrice': -3 }, stake: { greens: 7, chamber: -2, labor: 3 } }, { capital: 1100, months: 72, pos: { econ: -0.5 } }),
  project('n-nuclear', 'environment', 'A new generation of reactors', 'Carbon-free power around the clock.',
    { ind: { environment: 5, economy: 1 }, m: { 'n.emissions': 12, 'n.energyPrice': 8 }, stake: { labor: 4, greens: -2, chamber: 3 } }, { capital: 700, months: 96 }),
  prog('n-carbonTax', 'environment', 'A national price on carbon', 'Polluters pay per ton.',
    { rev: 380, ind: { environment: 6, economy: -2 }, m: { 'n.emissions': 14, 'n.energyPrice': -14, 'x.inflation': 0.5, 'x.gdp': -0.2 }, appeal: { young: 3, business: -3.5, workers: -2.5, seniors: -1.5 }, stake: { greens: 8, chamber: -6, farm: -4 } }, { pos: { econ: -0.9 }, purse: true }),
  prog('n-evCredits', 'environment', 'Electric vehicle credits', 'Money off an electric car built here.',
    { cost: 80, ind: { environment: 2 }, m: { 'n.emissions': 6, 'n.industry': 3 }, appeal: { affluent: 1, young: 1 }, stake: { greens: 3, labor: 2 } }, { pos: { econ: -0.4 } }),
  prog('n-fema', 'environment', 'Disaster resilience fund', 'Levees, firebreaks and buyouts before the disaster, not after.',
    { cost: 45, ind: { environment: 0.5 }, m: { 'n.disaster': 14 } }),

  // ---------- government ----------
  prog('n-stockBan', 'civic', 'Ban stock trading by Congress', 'Members and their families may not trade individual stocks.',
    { ind: { trust: 4 }, m: { 'n.trust': 8 } }, { hint: 'Nearly every voter is for it. Nearly every member finds a reason to wait.' }),
  prog('n-campaignFinance', 'civic', 'Public campaign financing', 'Small donations matched with public money.',
    { cost: 20, ind: { trust: 3 }, m: { 'n.trust': 6 }, stake: { patron: -6, chamber: -3 } }, { pos: { soc: -0.4 } }),
  prog('n-statesFund', 'civic', 'Rainy-day grants to the states', 'Automatic help to state budgets when the economy turns.',
    { cost: 150, m: { 'n.states': 14 }, appeal: { middle: 1 } }, { pos: { econ: -0.4 }, purse: true }),
  prog('n-shrink', 'civic', 'Shrink the federal workforce', 'A hiring freeze and one job cut in ten.',
    { cost: -90, ind: { trust: -1, safetyNet: -1 }, m: { 'n.trust': -2 }, appeal: { business: 1.5 }, stake: { cityWorkers: -7 } }, { pos: { econ: 0.8 } }),
  prog('n-service', 'civic', 'National service year', 'A paid year of service open to every eighteen-year-old.',
    { cost: 60, ind: { cohesion: 4 }, m: { 'n.unity': 10 }, appeal: { young: 1 } }),
];

/** What the nation's older dials do to its headline numbers and finer scores, option by option. */
export const NATION_EXTRA: Record<string, (Record<string, number> | undefined)[]> = {
  'n-income': [{ 'x.gdp': 0.5, 'x.inflation': 0.3 }, { 'x.gdp': 0.35, 'x.inflation': 0.2 }, { 'x.gdp': 0.18, 'x.inflation': 0.1 }, undefined, { 'x.gdp': -0.18, 'x.inflation': -0.1 }, { 'x.gdp': -0.35, 'x.inflation': -0.2 }, { 'x.gdp': -0.55, 'x.inflation': -0.3 }],
  'n-corporate': [{ 'x.gdp': 0.3, 'x.trade': 0.2 }, { 'x.gdp': 0.15, 'x.trade': 0.1 }, undefined, { 'x.gdp': -0.15, 'x.trade': -0.1 }, { 'x.gdp': -0.3, 'x.trade': -0.2 }],
  'n-tariffs': [{ 'x.trade': -0.5, 'x.inflation': -0.3, 'x.gdp': 0.2, 'n.trade': 8 }, undefined, { 'x.trade': 0.9, 'x.inflation': 1, 'x.gdp': -0.5, 'x.jobless': 0.2, 'n.trade': -14, 'n.industry': 6 }],
  'n-posture': [{ 'n.alliances': -12 }, undefined, { 'x.military': 3, 'n.alliances': 4, 'n.readiness': -4 }],
  'n-border': [{ 'n.border': -8, 'x.gdp': 0.1 }, undefined, { 'n.border': 6, 'x.gdp': -0.25, 'x.inflation': 0.2 }],
  'n-immigration': [{ 'x.gdp': -0.3, 'x.inflation': 0.2 }, undefined, { 'x.gdp': 0.3 }],
  'n-minWage': [undefined, { 'n.wages': 6, 'x.jobless': 0.1, 'x.inflation': 0.1 }, { 'n.wages': 14, 'x.jobless': 0.35, 'x.inflation': 0.3 }],
  'n-regulation': [{ 'x.gdp': -0.3 }, { 'x.gdp': -0.15 }, undefined, { 'x.gdp': 0.15 }, { 'x.gdp': 0.3 }],
  'n-energy': [{ 'n.energyPrice': 8, 'n.emissions': -10, 'x.inflation': -0.2 }, undefined, { 'n.energyPrice': -3, 'n.emissions': 8 }, { 'n.energyPrice': -10, 'n.emissions': 18, 'x.inflation': 0.3 }],
  'n-coverage': [{ 'n.coverage': -10 }, undefined, { 'n.coverage': 8 }, { 'n.coverage': 18, 'n.costs': 6 }],
  'n-retirement': [{ 'n.retirement': -8 }, undefined, { 'n.retirement': 6 }],
  'n-college': [{ 'n.collegeCost': -8 }, undefined, { 'n.collegeCost': 14 }],
  'n-stateAid': [{ 'n.states': -12 }, { 'n.states': -6 }, undefined, { 'n.states': 6 }, { 'n.states': 12 }],
  'n-voting': [undefined, undefined, { 'n.trust': 3 }],
  'n-open': [{ 'n.trust': -6 }, undefined, { 'n.trust': 6 }],
};
