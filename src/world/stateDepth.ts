// What only a state does: regional programs, the institutions it runs (prisons, campuses,
// hospitals), megaprojects, and the laws that set the terms for every town inside it.
// Money is $ per resident of the state per year (`cost`, `rev`) or one time (`capital`).
// `m` moves the state's finer scores (`s.<id>`) and its headline numbers (`x.<id>`, see macro.ts).
import { choice, contract, facility, prog, project, zoned } from './measures';
import type { Lever } from './types';

export const STATE_MEASURES: Lever[] = [
  // ---------- taxes ----------
  prog('s-groceryExempt', 'taxes', 'No sales tax on groceries', 'Food comes off the sales tax.',
    { cost: 45, appeal: { workers: 2.5, seniors: 1.5 }, m: { 's.lowTaxes': 3, 'x.poverty': -0.3 }, stake: { charities: 3, seniorsCouncil: 2 } }, { pos: { econ: -0.2 }, purse: true }),
  prog('s-propRelief', 'taxes', 'Property tax relief checks', 'The state sends homeowners a check against their local tax bill.',
    { cost: 80, appeal: { seniors: 3, middle: 2.5, young: -0.5 }, m: { 's.lowTaxes': 4 }, stake: { seniorsCouncil: 4 } }, { pos: { econ: 0.2 }, purse: true }),
  choice('s-taxCredits', 'taxes', 'Film and tech tax credits', 'Paying companies to come, and to stay.', [
    { label: 'None', econ: -0.3, stake: { chamber: -3 } },
    { label: 'Modest', econ: 0.2, cost: 20, ind: { economy: 0.8 }, m: { 's.newBiz': 3, 'x.jobs': 0.1 } },
    { label: 'Whatever it takes', note: 'Ribbon cuttings every month. Economists say most of the jobs would have come anyway.', econ: 0.6, cost: 75, ind: { economy: 1.8 }, m: { 's.newBiz': 7, 'x.jobs': 0.25, 's.bizClimate': 5 }, appeal: { business: 2, workers: -0.5 }, stake: { chamber: 5, labor: -2 } },
  ], 1, { purse: true, hint: 'Every neighboring state is bidding for the same companies.' }),
  prog('s-digitalTax', 'taxes', 'Tax streaming and digital goods', 'The sales tax follows what people now buy.',
    { rev: 35, appeal: { young: -1.5, middle: -0.8 }, m: { 's.lowTaxes': -2 } }, { pos: { econ: -0.3 }, purse: true }),
  prog('s-estateTax', 'taxes', 'Estate tax on large fortunes', 'A tax on what the richest leave behind.',
    { rev: 28, appeal: { affluent: -3, workers: 0.8 }, m: { 'x.movers': -0.4, 's.bizClimate': -2 }, stake: { patron: -6, farm: -3 } }, { pos: { econ: -0.8 }, purse: true, hint: 'Some retirees move to a state that has none.' }),

  // ---------- crime & justice ----------
  zoned('s-troopSurge', 'safety', 'State police surge', 'Troopers and investigators sent where local police are overwhelmed.',
    { cost: 14, ind: { safety: 2.2 }, m: { 's.troopers': 6, 's.crime': 3 }, local: 1.2, stake: { police: 4 } }, { pos: { soc: 0.5 } }),
  facility('s-prison', 'safety', 'State prisons', 'How many prisons the state runs, and where.',
    { cost: 55, ind: { safety: 1.2, cohesion: -0.8 }, m: { 's.prisons': -3, 'x.prison': 28 }, local: 0.6, stake: { police: 4, charities: -2 } },
    { per: 2_400_000, capital: 420, months: 30, unit: 1 }),
  prog('s-reentry', 'safety', 'Re-entry and job training', 'A job, a bed and a caseworker for people leaving prison.',
    { cost: 12, ind: { safety: 0.8, cohesion: 1.5, safetyNet: 0.8 }, m: { 's.prisons': 8, 'x.prison': -22 }, stake: { charities: 3, police: -1 } }, { pos: { soc: -0.5 } }),
  prog('s-bail', 'safety', 'End cash bail', 'Nobody waits for trial in jail because they are poor.',
    { ind: { cohesion: 2, safety: -1 }, m: { 's.prisons': 5, 'x.prison': -15, 's.crime': -2 }, appeal: { young: 1.5, seniors: -1.5, middle: -1 }, stake: { police: -5 } }, { pos: { soc: -0.9 } }),
  prog('s-crimeLab', 'safety', 'Crime lab and cold-case unit', 'Evidence tested in weeks, not years.',
    { cost: 8, ind: { safety: 1.2 }, m: { 's.troopers': 5, 's.crime': 2 }, stake: { police: 2 } }),
  contract('s-trooperContract', 'safety', 'Troopers’ contract', 'Pay and staffing for the state police and prison officers.', 'police',
    { cost: -10, ind: { safety: -0.8 }, m: { 's.troopers': -5 } }, { cost: 14, ind: { safety: 0.8 }, m: { 's.troopers': 5 } }, 'Troopers who feel cheated transfer to the next state.'),

  // ---------- health ----------
  facility('s-hospital', 'health', 'Regional hospitals', 'Hospitals the state keeps open where no company would.',
    { cost: 70, ind: { health: 3.5, economy: 0.5 }, m: { 's.ruralCare': 14, 'x.uninsured': -0.3 }, local: 2.5, stake: { hospital: 3 } },
    { per: 900_000, capital: 260, months: 24, unit: 1 }),
  zoned('s-opioid', 'health', 'Addiction treatment network', 'Clinics, medication and recovery housing.',
    { cost: 16, ind: { health: 1.6, safety: 0.8, safetyNet: 0.8 }, m: { 's.publicHealth': 7 }, local: 1, stake: { charities: 3, hospital: 2 } }, { pos: { soc: -0.3 } }),
  prog('s-drugPrices', 'health', 'Cap on insulin and drug prices', 'No more than $35 a month for the drugs people cannot skip.',
    { cost: 10, ind: { health: 1.2 }, appeal: { seniors: 2.5, workers: 1.5 }, m: { 's.coverage': 3 }, stake: { hospital: -5, seniorsCouncil: 4 } }, { pos: { econ: -0.5 } }),
  prog('s-telehealth', 'health', 'Telehealth for rural areas', 'A doctor by video, paid like a visit.',
    { cost: 6, ind: { health: 1 }, m: { 's.ruralCare': 6 }, stake: { farm: 2 } }),
  prog('s-nurseRatios', 'health', 'Nurse staffing law', 'A legal minimum of nurses per patient.',
    { cost: 14, ind: { health: 1.5 }, m: { 's.publicHealth': 3 }, stake: { hospital: -5, labor: 4 } }, { pos: { econ: -0.5 } }),
  prog('s-reinsurance', 'health', 'Reinsurance for cheaper premiums', 'The state covers the costliest patients, so everyone’s premium falls.',
    { cost: 40, m: { 's.coverage': 6, 'x.uninsured': -1.2 }, appeal: { middle: 1.5, business: 0.8 }, stake: { hospital: 3 } }, { pos: { econ: -0.3 } }),

  // ---------- work & welfare ----------
  prog('s-paidLeave', 'social', 'Paid family leave', 'Twelve paid weeks for a new child or a sick parent, funded by a payroll charge.',
    { cost: 20, ind: { safetyNet: 2.5, economy: -0.6 }, m: { 's.families': 10 }, appeal: { workers: 3, young: 2, business: -2.5 }, stake: { chamber: -4, labor: 5 } }, { pos: { econ: -0.7 } }),
  prog('s-childCredit', 'social', 'State child tax credit', 'A yearly payment for every child in a low-income family.',
    { cost: 110, ind: { safetyNet: 3 }, m: { 's.poverty': 8, 'x.poverty': -1.4, 's.families': 5 }, appeal: { workers: 3, young: 1.5 }, stake: { charities: 4 } }, { pos: { econ: -0.6 }, purse: true }),
  prog('s-childcare', 'social', 'Child care subsidies', 'The state pays part of the bill so parents can work.',
    { cost: 90, ind: { safetyNet: 2, economy: 1 }, m: { 's.families': 10, 'x.jobs': 0.1 }, appeal: { young: 2.5, middle: 1.5 }, stake: { parents: 3, chamber: 1 } }, { pos: { econ: -0.5 } }),
  prog('s-workReq', 'social', 'Work requirements for benefits', 'Aid only for those who work, train or look for a job.',
    { cost: -25, ind: { safetyNet: -2.5 }, m: { 'x.poverty': 0.8, 's.poverty': -5 }, appeal: { business: 1, workers: -2, seniors: 0.8 }, stake: { charities: -5, chamber: 2 } }, { pos: { econ: 0.8 } }),
  prog('s-apprentice', 'social', 'Apprenticeships', 'Earn while you learn a trade, with the state paying part of the wage.',
    { cost: 18, ind: { economy: 1.2, schools: 0.5 }, m: { 's.workforce': 7, 's.wages': 3, 'x.jobless': -0.15 }, stake: { labor: 4, chamber: 2 } }),
  prog('s-nonCompete', 'social', 'Ban non-compete contracts', 'Workers may take a better offer down the street.',
    { ind: { economy: 0.8 }, m: { 's.wages': 5, 's.newBiz': 4 }, appeal: { workers: 1.5, business: -1.5 }, stake: { chamber: -4, labor: 3 } }, { pos: { econ: -0.4 } }),
  contract('s-stateContract', 'social', 'State employees’ contract', 'Pay for everyone on the state payroll.', 'cityWorkers',
    { cost: -30, ind: { trust: -0.8 } }, { cost: 40, ind: { trust: 0.5 } }, 'The biggest single contract the state signs.'),

  // ---------- housing ----------
  prog('s-housingTrust', 'housing', 'Housing trust fund', 'State money for homes the market will not build.',
    { cost: 45, set: { homeless: -1.2 }, ind: { safetyNet: 1 }, m: { 's.homeless': 6, 's.supply': 3 }, stake: { builders: 3, tenants: 3 } }, { pos: { econ: -0.5 } }),
  prog('s-transitHomes', 'housing', 'Homes near stations by right', 'Apartments allowed within a walk of any train or bus hub, whatever the town says.',
    { set: { build: 0.5 }, m: { 's.supply': 9, 'x.movers': 0.5 }, appeal: { owners: -1.5, renters: 2, young: 1.5 }, stake: { builders: 5, tenants: 2 } }, { pos: { econ: 0.3, soc: -0.3 }, hint: 'More homes, lower rents in time, and furious town boards now.' }),
  prog('s-firstHome', 'housing', 'First-time buyer help', 'A grant toward the down payment.',
    { cost: 30, set: { demand: 0.15 }, appeal: { young: 2.5, middle: 1 }, stake: { builders: 3 } }, { hint: 'Helps buyers bid. Where little is built, it mostly raises prices.' }),
  prog('s-evictionAid', 'housing', 'Eviction legal aid', 'A lawyer for every tenant in housing court.',
    { cost: 12, set: { homeless: -0.8 }, m: { 's.homeless': 4 }, stake: { tenants: 5, builders: -1 } }, { pos: { econ: -0.4 } }),

  // ---------- education ----------
  facility('s-campus', 'education', 'State university campuses', 'Four-year campuses of the state system.',
    { cost: 110, ind: { schools: 2, economy: 2.5 }, m: { 's.university': 10, 's.newBiz': 4 }, local: 3, stake: { teachers: 2, chamber: 2 } },
    { per: 2_000_000, capital: 600, months: 36, unit: 1 }),
  facility('s-commCollege', 'education', 'Community colleges', 'Two-year colleges within driving distance.',
    { cost: 45, ind: { schools: 1.5, economy: 1.5 }, m: { 's.workforce': 10, 'x.jobless': -0.1 }, local: 2, stake: { teachers: 2, chamber: 2 } },
    { per: 600_000, capital: 180, months: 20, unit: 1 }),
  prog('s-freeCollege', 'education', 'Free community college', 'No tuition for a two-year degree.',
    { cost: 70, ind: { schools: 1.5, economy: 1 }, m: { 's.workforce': 9, 's.university': 2 }, appeal: { young: 3.5, workers: 1.5 }, stake: { teachers: 3 } }, { pos: { econ: -0.7 } }),
  prog('s-tuitionFreeze', 'education', 'Freeze university tuition', 'In-state tuition stays where it is; the state makes up the difference.',
    { cost: 35, m: { 's.university': 4 }, appeal: { young: 2, middle: 1.5 } }, { pos: { econ: -0.3 } }),
  prog('s-preK', 'education', 'Universal pre-K', 'A free place for every four-year-old.',
    { cost: 150, ind: { schools: 3.5, safetyNet: 1.5 }, m: { 's.k12': 8, 's.families': 6 }, appeal: { young: 2.5, middle: 2, workers: 2 }, stake: { teachers: 4, parents: 4 } }, { pos: { econ: -0.6 }, purse: true }),
  prog('s-schoolMeals', 'education', 'Free school meals', 'Breakfast and lunch for every pupil.',
    { cost: 40, ind: { schools: 1, safetyNet: 1.5 }, m: { 's.k12': 3, 'x.poverty': -0.3 }, stake: { parents: 3, charities: 2 } }, { pos: { econ: -0.4 } }),
  contract('s-teacherPay', 'education', 'Teacher pay floor', 'The least a teacher may be paid anywhere in the state.', 'teachers',
    { cost: -40, ind: { schools: -1.5 }, m: { 's.k12': -5 } }, { cost: 60, ind: { schools: 2 }, m: { 's.k12': 6 } }, 'Good teachers cross state lines for a better salary.'),
  zoned('s-districtAid', 'education', 'Aid for struggling districts', 'Extra money for the schools with the worst results.',
    { cost: 26, ind: { schools: 2.4 }, m: { 's.k12': 6 }, local: 1.8, stake: { teachers: 3, parents: 2 } }, { pos: { econ: -0.4 } }),

  // ---------- parks & land ----------
  prog('s-landTrust', 'parks', 'Conserve farmland and forest', 'The state buys the right to develop, so the land stays as it is.',
    { cost: 14, ind: { parks: 1.5, environment: 1.5 }, set: { build: -0.2 }, m: { 's.farmland': 12 }, stake: { greens: 5, farm: 2, builders: -3 } }),
  prog('s-tourismCampaign', 'parks', 'Tourism campaign', 'Advertising the state to the rest of the country.',
    { cost: 10, ind: { economy: 0.8 }, m: { 's.tourism': 9 }, stake: { chamber: 2 } }),
  zoned('s-parkUpgrades', 'parks', 'Rebuild the state parks', 'Trails, campgrounds, bathhouses.',
    { cost: 9, ind: { parks: 2.5 }, m: { 's.stateParks': 9, 's.tourism': 2 }, local: 1, stake: { greens: 2 } }),

  // ---------- transportation ----------
  project('s-highway', 'streets', 'Widen the interstate', 'Two more lanes through the busiest corridor.',
    { cost: 12, ind: { roads: 4, economy: 1.5, environment: -1.5 }, m: { 's.highways': 10, 'x.jobs': 0.15 }, stake: { builders: 4, greens: -4, labor: 3 } }, { capital: 500, months: 36, pos: { econ: 0.2 } }),
  project('s-hsr', 'streets', 'High-speed rail line', 'Fast trains between the big cities.',
    { cost: 40, ind: { transit: 10, economy: 3, environment: 2 }, m: { 's.rail': 30, 'x.movers': 1, 'x.jobs': 0.2 }, appeal: { young: 2 }, stake: { labor: 5, greens: 5 } },
    { capital: 1800, months: 72, minPop: 5_000_000, pos: { econ: -0.5 }, hint: 'A decade of cost overruns before the first ticket is sold.' }),
  project('s-port', 'streets', 'Expand the port', 'Deeper berths and bigger cranes.',
    { rev: 15, ind: { economy: 2.5 }, m: { 's.newBiz': 5, 'x.jobs': 0.2 }, stake: { labor: 3, chamber: 4, greens: -2 } }, { capital: 350, months: 30, tags: ['coast'] }),
  zoned('s-bridgeFix', 'streets', 'Bridge repair blitz', 'Every bridge rated poor, fixed or replaced.',
    { cost: 22, ind: { roads: 2.5 }, m: { 's.bridges': 12 }, local: 1.5, stake: { builders: 3, labor: 2 } }),
  prog('s-broadband', 'streets', 'Rural broadband', 'A fast connection at the end of every road.',
    { cost: 20, ind: { economy: 1.2, schools: 0.5 }, m: { 's.rural': 10 }, appeal: { seniors: 0.5 }, stake: { farm: 4 } }),
  prog('s-tolls', 'streets', 'Tolls on the busiest highways', 'Drivers pay for the roads they use most.',
    { rev: 40, ind: { roads: 0.5 }, m: { 's.highways': 3 }, appeal: { middle: -2.5, workers: -1.5 }, stake: { chamber: -2 } }, { pos: { econ: -0.2 }, purse: true }),

  // ---------- economy ----------
  project('s-megasite', 'economy', 'Megasite for a chip or battery plant', 'Land, power and roads ready for a factory that has not chosen a state yet.',
    { cost: 25, ind: { economy: 4 }, m: { 's.newBiz': 10, 's.jobs': 4, 'x.jobs': 0.5 }, appeal: { business: 2, workers: 2 }, stake: { chamber: 5, labor: 3 } }, { capital: 300, months: 24, pos: { econ: 0.3 } }),
  prog('s-smallBizLoans', 'economy', 'Small business loans', 'Cheap credit for firms banks ignore.',
    { cost: 12, ind: { economy: 1 }, m: { 's.newBiz': 5, 's.rural': 4 }, stake: { chamber: 3 } }),
  prog('s-farmAid', 'economy', 'Farm and rural development fund', 'Grants for processing plants, markets and main streets.',
    { cost: 16, ind: { economy: 0.8 }, m: { 's.rural': 9, 's.farmland': 4 }, stake: { farm: 5 } }),

  // ---------- energy & climate ----------
  project('s-renewables', 'environment', 'Wind and solar build-out', 'Utility-scale wind and solar, with the lines to carry it.',
    { ind: { environment: 5, economy: 1 }, m: { 's.cleanEnergy': 16, 's.power': -2 }, stake: { greens: 5, farm: -2, labor: 2 } }, { capital: 280, months: 30, pos: { econ: -0.3 } }),
  project('s-nuclear', 'environment', 'New nuclear plant', 'Carbon-free power around the clock, eventually.',
    { ind: { environment: 6, economy: 2 }, m: { 's.cleanEnergy': 18, 's.power': 10 }, stake: { labor: 4, greens: -2, chamber: 3 } }, { capital: 900, months: 84, minPop: 4_000_000 }),
  prog('s-weatherize', 'environment', 'Home weatherization', 'Insulation and heat pumps for older homes.',
    { cost: 15, ind: { environment: 1, safetyNet: 0.5 }, m: { 's.power': 5 }, appeal: { seniors: 1, workers: 1 }, stake: { greens: 2, labor: 2 } }),
  prog('s-carbonPrice', 'environment', 'A price on carbon', 'Polluters pay per ton; the money goes to the budget.',
    { rev: 60, ind: { environment: 4, economy: -1.5 }, m: { 's.cleanEnergy': 8, 's.power': -8, 'x.jobs': -0.15 }, appeal: { young: 2.5, business: -3, workers: -1.5 }, stake: { greens: 6, chamber: -5, farm: -3 } }, { pos: { econ: -0.8 }, purse: true }),
  prog('s-waterPlan', 'environment', 'Water plan', 'Aquifers, reservoirs and drought rules.',
    { cost: 18, ind: { environment: 2 }, m: { 's.water': 10 }, stake: { farm: 3, greens: 3 } }),

  // ---------- government ----------
  choice('s-pension', 'civic', 'Pension payments', 'What the state puts into its retirees’ fund each year.', [
    { label: 'Skip the payment', note: 'Frees money today. The hole grows, and lenders notice.', econ: 0.3, cost: -60, m: { 'x.pension': -2.4 }, stake: { cityWorkers: -5, teachers: -3 } },
    { label: 'Pay what is due', m: { 'x.pension': 1.4 } },
    { label: 'Catch up', note: 'Extra every year until the fund is whole.', econ: 0.1, cost: 70, m: { 'x.pension': 4 }, stake: { cityWorkers: 4, teachers: 2 } },
  ], 1, { purse: true, hint: 'An underfunded pension drags the credit rating down, and a poor rating makes every project dearer.' }),
  prog('s-redistricting', 'civic', 'Independent redistricting', 'Lawmakers no longer draw their own districts.',
    { ind: { trust: 3 }, m: { 's.elections': 9 }, appeal: { young: 1 } }, { pos: { soc: -0.3 }, hint: 'Popular with voters. Lawmakers of both parties will fight it.' }),
  prog('s-ethics', 'civic', 'Ethics commission with teeth', 'Subpoenas, fines and public hearings.',
    { cost: 3, ind: { trust: 3 }, m: { 's.openness': 8 } }),
  zoned('s-distressed', 'civic', 'Distressed towns fund', 'Rescue money and a state monitor for towns that cannot pay their bills.',
    { cost: 20, ind: { trust: 1, economy: 0.8 }, m: { 's.towns': 8 }, local: 2.2 }),
  prog('s-rainyDay', 'civic', 'Rainy-day fund rule', 'A share of every good year’s revenue is set aside by law.',
    { cost: 35, m: { 'x.credit': 7 } }, { pos: { econ: 0.5 }, purse: true, hint: 'Lenders reward it. It is money you cannot spend.' }),
];

/** What the state's older dials do to its headline numbers and finer scores, option by option. */
export const STATE_EXTRA: Record<string, (Record<string, number> | undefined)[]> = {
  's-income': [{ 'x.movers': 1.6, 'x.jobs': 0.25 }, { 'x.movers': 1, 'x.jobs': 0.15 }, { 'x.movers': 0.5, 'x.jobs': 0.08 }, undefined, { 'x.movers': -0.5, 'x.jobs': -0.08 }, { 'x.movers': -1.1, 'x.jobs': -0.16 }, { 'x.movers': -1.8, 'x.jobs': -0.28 }],
  's-incomeShape': [{ 's.bizClimate': 3 }, undefined, { 's.bizClimate': -4, 'x.movers': -0.6 }],
  's-business': [{ 'x.jobs': 0.3 }, { 'x.jobs': 0.15 }, undefined, { 'x.jobs': -0.15 }, { 'x.jobs': -0.3 }],
  's-sentencing': [{ 'x.prison': 75, 's.prisons': -6 }, undefined, { 'x.prison': -75, 's.prisons': 6 }],
  's-medicaid': [{ 'x.uninsured': 3.6, 's.coverage': -8 }, undefined, { 'x.uninsured': -2.6, 's.coverage': 8 }],
  's-minWage': [{ 's.wages': -4 }, undefined, { 's.wages': 5, 'x.poverty': -0.5, 'x.jobless': 0.1 }, { 's.wages': 10, 'x.poverty': -0.9, 'x.jobless': 0.3 }],
  's-labor': [{ 's.wages': -4, 'x.jobs': 0.1 }, undefined, { 's.wages': 5, 'x.jobs': -0.08 }],
  's-zoningLaw': [undefined, { 's.supply': 4 }, { 's.supply': 9, 'x.movers': 0.4 }, { 's.supply': 15, 'x.movers': 0.8 }],
  's-regulation': [{ 'x.jobs': -0.2 }, { 'x.jobs': -0.1 }, undefined, { 'x.jobs': 0.1 }, { 'x.jobs': 0.2 }],
  's-energy': [{ 's.power': 6, 's.cleanEnergy': -8 }, undefined, { 's.power': -3, 's.cleanEnergy': 8 }, { 's.power': -8, 's.cleanEnergy': 16 }],
  's-schoolChoice': [{ 's.k12': 2 }, undefined, { 's.k12': -3 }],
  's-localAid': [{ 's.towns': -12 }, { 's.towns': -6 }, undefined, { 's.towns': 6 }, { 's.towns': 12 }],
  's-voting': [{ 's.elections': -8 }, undefined, { 's.elections': 8 }],
  's-open': [{ 's.openness': -8 }, undefined, { 's.openness': 8 }],
};
