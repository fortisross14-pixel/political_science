// City measures, third wave: trash and recycling, borrowing and budget rules, running city hall,
// disability and caregivers, and more for parks. Same rules as measures.ts: money is $ per
// resident per year (`cost`, `rev`) or one time (`capital`).
import { designed, facility, level, multi, pick, PENALTY, prog, RIGOR, RUN_BY, WHERE } from './measures';
import type { Lever } from './types';

export const MORE_MEASURES_3: Lever[] = [
  // ---------- environment: trash and recycling ----------
  designed('trashPickup', 'environment', 'Trash pickup', 'How often the trucks come, and who drives them.',
    { cost: 3, ind: { environment: 0.6, health: 0.3 }, m: { air: 1, cleanWater: 1 }, appeal: { middle: 0.5, seniors: 0.4, owners: 0.3 }, stake: { neighbors: 1 } }, [
      pick('often', 'How often', [
        { label: 'Every other week', note: 'Cheap, and the bins overflow in summer.', c: 0.6, e: 0.5, add: { appeal: { middle: -0.4 } } },
        { label: 'Once a week' },
        { label: 'Twice a week', note: 'Clean streets, a bigger bill.', c: 1.7, e: 1.4 },
      ], 1),
      RUN_BY([{ label: 'A private hauler, by tender', note: 'The cheapest bid wins. Missed pickups are the risk.', c: 0.75, e: 0.85, econ: 0.3, add: { stake: { cityWorkers: -2, chamber: 1 } } }]),
      pick('cans', 'Bins', [{ label: 'Bring your own', k: 0 }, { label: 'Matching city bins with lids', note: 'Fewer rats, tidier curbs.', c: 1.1, e: 1.25 }]),
    ], { capital: 6, months: 4 }),
  designed('bulkPickup', 'environment', 'Bulky item pickup', 'Sofas, mattresses and old fridges, collected instead of dumped.',
    { cost: 1, ind: { environment: 0.4, cohesion: 0.2 }, m: { air: 1, cleanWater: 1 }, appeal: { renters: 0.4, seniors: 0.3, workers: 0.3 }, stake: { neighbors: 1, landlords: 0.5 } }, [
      pick('how', 'How it works', [
        { label: 'Book a pickup, pay a fee', r: 1, c: 0.7, e: 0.6, add: { rev: 0.5, appeal: { workers: -0.2 } } },
        { label: 'Book a pickup, free', note: 'Twice a year per home.' },
        { label: 'Neighborhood clean-up days', note: 'A dumpster on the corner one Saturday a month.', c: 0.8, e: 0.9, add: { ind: { cohesion: 0.3 } } },
      ], 1),
      WHERE(),
    ]),
  designed('payPerBag', 'environment', 'Pay as you throw', 'You pay for the trash you put out. Recycling stays free.',
    { cost: 0.3, rev: 2, ind: { environment: 1 }, m: { air: 1, cleanWater: 1 }, appeal: { young: 0.3, affluent: 0.2, workers: -0.6, seniors: -0.3 }, stake: { greens: 2, neighbors: -1 } }, [
      pick('how', 'How you pay', [{ label: 'Special city bags' }, { label: 'By bin size', note: 'Pick a small, medium or large bin each year.', h: 0.8, e: 0.85 }]),
      level('price', 'Price per bag', 0.5, 4, 0.5, 2, '$'),
      pick('help', 'Low-income discount', [{ label: 'No' }, { label: 'Half price', c: 1.2, r: 0.85, add: { appeal: { workers: 0.4 } } }]),
    ], { pos: { econ: 0.2 } }),
  designed('illegalDumping', 'environment', 'Stop illegal dumping', 'Cameras at the worst spots, quick clean-up, and fines.',
    { cost: 0.8, ind: { environment: 0.5, safety: 0.2 }, m: { cleanWater: 2 }, appeal: { workers: 0.4, owners: 0.4 }, stake: { neighbors: 2 } }, [
      multi('tools', 'Tools', [
        { label: 'Clean-up within 48 hours', w: 1 },
        { label: 'Cameras at hot spots', w: 0.8, add: { ind: { trust: -0.1 } }, soc: 0.1 },
        { label: 'Signs and outreach', w: 0.4 },
      ]),
      PENALTY,
      WHERE(),
    ]),
  designed('compostSites', 'environment', 'Food-scrap drop-off and compost', 'Drop-off bins and a city compost yard; free compost for gardens.',
    { cost: 0.6, ind: { environment: 0.6 }, m: { climate: 1, green: 1 }, appeal: { young: 0.5, affluent: 0.3 }, stake: { greens: 2 } }, [
      level('sites', 'Drop-off sites per 10,000 people', 1, 6, 1, 2, ''),
      pick('yard', 'Compost yard', [{ label: 'Haul it to a private yard', k: 0 }, { label: 'Our own yard', e: 1.2, econ: -0.1 }]),
    ], { capital: 3, months: 8 }),
  designed('eWaste', 'environment', 'Electronics and hazardous waste days', 'Batteries, paint, old phones and chemicals, kept out of the landfill.',
    { cost: 0.4, ind: { environment: 0.4, health: 0.2 }, m: { cleanWater: 2, air: 1 }, appeal: { middle: 0.3, affluent: 0.3 }, stake: { greens: 1 } }, [
      pick('how', 'How', [{ label: 'Four collection days a year', k: 0 }, { label: 'A permanent drop-off center', c: 1.8, e: 1.5 }]),
    ], { capital: 2, months: 6 }),
  designed('litterCrews', 'environment', 'Litter crews and public bins', 'More bins, emptied more often, and crews on the main streets.',
    { cost: 1.2, ind: { environment: 0.4, economy: 0.2 }, m: { downtown: 1, cleanWater: 1 }, appeal: { business: 0.4, middle: 0.3 }, stake: { chamber: 1, hospitality: 1 } }, [
      level('bins', 'Public bins, compared with today', 100, 300, 25, 150, '%'),
      pick('crews', 'Crews', [
        { label: 'City staff', add: { stake: { cityWorkers: 1 } } },
        { label: 'Paid job-training crews', note: 'People coming out of prison or off the street, paid to clean.', c: 1.1, e: 0.95, soc: -0.1, add: { ind: { safetyNet: 0.3 }, stake: { charities: 1 } } },
      ]),
      WHERE('business'),
    ]),

  designed('septicUpgrades', 'environment', 'Septic and well upgrades', 'Help owners replace failing septic tanks that leak into streams and wells.',
    { cost: 0.6, ind: { environment: 0.5, health: 0.3 }, m: { cleanWater: 4 }, appeal: { owners: 0.5, seniors: 0.2 }, stake: { greens: 1 } }, [
      level('grant', 'Grant up to', 2000, 20000, 2000, 8000, '$'),
      pick('rule', 'Inspection when a home is sold', [{ label: 'No' }, { label: 'Required', e: 1.3, h: 1.5, add: { stake: { neighbors: -0.5 } } }]),
    ]),
  designed('lawnRules', 'environment', 'Lawn chemical limits', 'Limit fertilizer and weed killer that wash into the river.',
    { cost: 0.1, ind: { environment: 0.4 }, m: { cleanWater: 3 }, appeal: { young: 0.3, affluent: -0.1 }, stake: { greens: 2 } }, [
      pick('rule', 'Rule', [{ label: 'Advice and a buying guide', e: 0.4, h: 0.2 }, { label: 'No spraying before rain' }, { label: 'Ban on city land and near water', e: 1.3, h: 1.2 }], 1),
      PENALTY,
    ], { pos: { soc: -0.1 } }),

  // ---------- taxes: borrowing and budget rules ----------
  designed('bondVote', 'taxes', 'Put a bond to the voters', 'Borrow for a list of repairs, repaid over twenty years from property tax.',
    { cost: 4, ind: { roads: 0.6, schools: 0.3, parks: 0.2 }, m: { lowTaxes: -2 }, appeal: { owners: -0.5, middle: 0.2 }, stake: { builders: 2, labor: 1 } }, [
      level('size', 'Size, $ per resident', 100, 1500, 100, 500, '$'),
      multi('for', 'What it pays for', [
        { label: 'Streets and bridges', w: 1, add: { ind: { roads: 0.5 } } },
        { label: 'School buildings', w: 1, add: { ind: { schools: 0.5 }, stake: { parents: 1 } } },
        { label: 'Parks and pools', w: 0.6, add: { ind: { parks: 0.6 } } },
        { label: 'Water pipes', w: 0.8, add: { m: { water: 2 } } },
      ]),
    ], { purse: true, hint: 'Money now, payments for twenty years.' }),
  designed('reserveRule', 'taxes', 'Rainy-day reserve rule', 'Keep a set share of the budget in the bank for a bad year.',
    { cost: 1.5, ind: { trust: 0.3 }, m: { lowTaxes: 1 }, appeal: { affluent: 0.3, business: 0.3 } }, [
      level('share', 'Reserve, share of the budget', 5, 25, 5, 10, '%'),
      pick('lock', 'Who can spend it', [{ label: 'The council, by majority' }, { label: 'Only by a two-thirds vote', e: 1.3, h: 1.2 }]),
    ], { pos: { econ: 0.3 } }),
  designed('stormwaterFee', 'taxes', 'Stormwater fee', 'Charge by paved area, so parking lots pay for the drains they flood.',
    { rev: 2.5, ind: { environment: 0.3 }, m: { water: 2, cleanWater: 1 }, appeal: { business: -0.6, owners: -0.3 }, stake: { greens: 1, chamber: -1 } }, [
      level('rate', 'Rate, compared with neighbors', 50, 150, 25, 100, '%'),
      pick('credit', 'Credit for green roofs and rain gardens', [{ label: 'No' }, { label: 'Yes', r: 0.85, e: 1.2, add: { stake: { greens: 1 } } }]),
    ]),
  designed('tif', 'taxes', 'Tax increment district', 'Borrow against the extra property tax a redevelopment will bring.',
    { cost: 1, ind: { economy: 0.6 }, m: { downtown: 2, jobs: 1, lowTaxes: -1 }, appeal: { business: 0.6, workers: -0.1 }, stake: { builders: 2, chamber: 1, teachers: -1 } }, [
      level('years', 'Years the increment is captured', 10, 30, 5, 20, ''),
      pick('share', 'Share of the increment', [{ label: 'Half', e: 0.6, h: 0.5 }, { label: 'All of it' }]),
      WHERE('business'),
    ], { pos: { econ: 0.3 } }),
  designed('clawbacks', 'taxes', 'Clawbacks on tax breaks', 'Firms that got a break and miss their job promise pay it back.',
    { cost: 0.2, ind: { trust: 0.4 }, m: { jobs: 1, lowTaxes: 1 }, appeal: { workers: 0.5, business: -0.5 }, stake: { chamber: -1, labor: 1 } }, [
      RIGOR('How closely it is checked'),
      pick('public', 'Publish every deal', [{ label: 'No' }, { label: 'Yes', e: 1.15, add: { ind: { trust: 0.2 } } }]),
    ], { pos: { econ: -0.2 } }),
  designed('incomeFines', 'taxes', 'Fines based on income', 'A parking ticket costs a day’s pay, not a fixed sum.',
    { rev: -0.5, ind: { cohesion: 0.4, trust: 0.2 }, m: { fairness: 2 }, appeal: { workers: 0.6, young: 0.3, affluent: -0.5 }, stake: { charities: 1 } }, [
      multi('what', 'Which fines', [{ label: 'Parking', w: 1 }, { label: 'Code violations', w: 0.6 }, { label: 'Court fees', w: 0.8 }]),
    ], { pos: { econ: -0.3, soc: -0.2 } }),
  designed('specialAssessment', 'taxes', 'Business improvement district', 'Shop owners on a strip pay extra for their own cleaning and security.',
    { rev: 0.8, cost: 0.6, ind: { economy: 0.4, safety: 0.2 }, m: { downtown: 2, smallBiz: 1 }, appeal: { business: 0.2 }, stake: { chamber: 1, hospitality: 1 } }, [
      level('rate', 'Extra charge on property tax', 2, 10, 1, 5, '%'),
      WHERE('business'),
    ], { pos: { econ: 0.2 } }),

  // ---------- civic: running city hall ----------
  designed('procurement', 'civic', 'Contracts and purchasing rules', 'How the city buys: open bids, local preference, what gets published.',
    { cost: 0.3, ind: { trust: 0.5 }, m: { openness: 2, services: 1 }, appeal: { middle: 0.3 }, stake: { builders: -0.5 } }, [
      pick('bids', 'Bidding', [{ label: 'Lowest bid wins' }, { label: 'Best value, scored', e: 1.2, c: 1.1 }]),
      pick('local', 'Local businesses', [{ label: 'No preference' }, { label: '5% preference', c: 1.3, add: { m: { smallBiz: 2 }, stake: { chamber: 1 } } }]),
      pick('publish', 'Published online', [{ label: 'Big contracts only', e: 0.7 }, { label: 'Every contract', e: 1.2, add: { m: { openness: 1 } } }]),
    ]),
  designed('hiringFreeze', 'civic', 'Hiring freeze', 'Leave empty jobs empty until the budget recovers.',
    { cost: -3, ind: { trust: -0.2 }, m: { services: -3, lowTaxes: 1 }, appeal: { affluent: 0.3, business: 0.3, workers: -0.3 }, stake: { cityWorkers: -3 } }, [
      pick('except', 'Exempt', [{ label: 'Nobody' }, { label: 'Police and fire', c: 0.6, h: 0.6, add: { stake: { police: 1, fire: 1 } } }, { label: 'Front-line services', c: 0.5, h: 0.5 }], 1),
    ], { pos: { econ: 0.5 } }),
  designed('pensionReform', 'civic', 'Pension reform', 'Change what new hires get, and how fast the hole is filled.',
    { cost: -1, ind: { trust: 0.2 }, m: { lowTaxes: 2 }, appeal: { affluent: 0.4, business: 0.3, seniors: -0.2 }, stake: { cityWorkers: -2, police: -1, fire: -1 } }, [
      pick('newHires', 'New hires', [{ label: 'Same plan' , e: 0.3, h: 0.2 }, { label: 'A smaller pension' }, { label: 'A 401(k) instead', e: 1.4, h: 1.8, econ: 0.3 }], 1),
      pick('catchUp', 'Paying down the gap', [{ label: 'Slowly', c: 0.5 }, { label: 'On schedule' }, { label: 'Fast', note: 'Costs more for a few years, then much less.', c: 0, add: { cost: 1.5, m: { lowTaxes: 1 } } }], 1),
    ], { pos: { econ: 0.4 } }),
  designed('consolidation', 'civic', 'Share services with neighbors', 'One 911 center, one assessor, one IT desk with the next town.',
    { cost: -1.5, ind: { trust: -0.1 }, m: { services: 2, lowTaxes: 1 }, appeal: { affluent: 0.3, middle: 0.2 }, stake: { cityWorkers: -1.5 } }, [
      multi('what', 'What is shared', [{ label: 'Dispatch', w: 1, add: { m: { response: 1 } } }, { label: 'Tax assessing', w: 0.6 }, { label: 'IT and payroll', w: 0.8 }, { label: 'Parks crews', w: 0.6 }]),
    ], { pos: { econ: 0.2 } }),
  designed('ombudsman', 'civic', 'Ombudsman', 'One office that takes complaints about any department and can make them answer.',
    { cost: 0.3, ind: { trust: 0.6 }, m: { services: 2, fairness: 2 }, appeal: { workers: 0.3, seniors: 0.3 } }, [
      RIGOR('Staff and powers'),
    ]),
  designed('grantsOffice', 'civic', 'Grants office', 'Staff who chase state and federal money the city leaves on the table.',
    { cost: 0.3, rev: 1.2, ind: { trust: 0.1 }, m: { services: 1, lowTaxes: 1 }, appeal: { middle: 0.1 } }, [
      level('staff', 'Grant writers per 50,000 people', 1, 5, 1, 2, ''),
    ], { pos: { econ: 0.1 } }),
  designed('cyber', 'civic', 'Cybersecurity', 'Backups, training and outside testing so a ransomware attack doesn’t shut city hall.',
    { cost: 0.6, ind: { trust: 0.3 }, m: { services: 3 }, appeal: { business: 0.2 } }, [
      RIGOR(),
      pick('insure', 'Cyber insurance', [{ label: 'No' }, { label: 'Yes', c: 1.2, e: 1.1 }]),
    ]),

  // ---------- social: disability and caregivers ----------
  designed('respite', 'social', 'Respite for family caregivers', 'A trained aide takes over for a few hours so the family can rest.',
    { cost: 1.2, ind: { safetyNet: 0.5, health: 0.2 }, m: { seniorCare: 1 }, appeal: { seniors: 0.6, middle: 0.4 }, stake: { seniorsCouncil: 2 } }, [
      level('hours', 'Hours a month per family', 4, 40, 4, 12, ''),
      RUN_BY(),
    ]),
  designed('independentLiving', 'social', 'Independent living help', 'Aides and coaching so disabled adults can live in their own homes.',
    { cost: 1.5, ind: { safetyNet: 0.6, cohesion: 0.2 }, appeal: { middle: 0.3, seniors: 0.3 }, stake: { charities: 1 } }, [
      level('slots', 'Places per 10,000 people', 2, 20, 2, 6, ''),
      RUN_BY(),
    ], { pos: { soc: -0.1 } }),
  designed('homeMods', 'social', 'Home accessibility grants', 'Ramps, grab bars and wider doors, so people don’t have to move.',
    { cost: 0.8, ind: { safetyNet: 0.4, health: 0.2 }, m: { homeQuality: 1, seniorCare: 1 }, appeal: { seniors: 0.6, owners: 0.3 }, stake: { builders: 0.5, seniorsCouncil: 1 } }, [
      level('grant', 'Grant up to', 2000, 15000, 1000, 6000, '$'),
      pick('who', 'Who qualifies', [{ label: 'Low income only', c: 0.6, e: 0.8 }, { label: 'Anyone disabled or over 75' }]),
    ]),
  designed('companions', 'social', 'Friendly visitor program', 'Volunteers visit people who live alone and have no one checking in.',
    { cost: 0.3, ind: { cohesion: 0.5, health: 0.2 }, m: { seniorCare: 1, mental: 1 }, appeal: { seniors: 0.5 }, stake: { charities: 1, seniorsCouncil: 1 } }, [
      pick('how', 'How', [{ label: 'Phone calls' , c: 0.4, e: 0.6 }, { label: 'Weekly visits' }, { label: 'Visits plus errands', c: 1.4, e: 1.25 }], 1),
    ]),
  designed('elderAbuse', 'social', 'Elder abuse and scam protection', 'A team that investigates abuse and stops scams that drain savings.',
    { cost: 0.4, ind: { safety: 0.3, safetyNet: 0.3 }, m: { seniorCare: 1 }, appeal: { seniors: 0.7, middle: 0.2 }, stake: { seniorsCouncil: 2, police: 0.5 } }, [
      RIGOR('Staff'),
      pick('banks', 'Banks flag suspicious withdrawals', [{ label: 'No' }, { label: 'Yes, by agreement', e: 1.2 }]),
    ]),
  designed('disabilityJobs', 'social', 'Jobs for disabled residents', 'Job coaches, and the city hiring its share.',
    { cost: 0.6, ind: { economy: 0.2, cohesion: 0.3, safetyNet: 0.3 }, m: { jobs: 1 }, appeal: { middle: 0.2, workers: 0.2 }, stake: { charities: 1 } }, [
      multi('what', 'What', [{ label: 'Job coaches', w: 1 }, { label: 'City hiring target', w: 0.6, add: { stake: { cityWorkers: 0.5 } } }, { label: 'Wage subsidy for employers', w: 0.8, add: { stake: { chamber: 1 } } }]),
    ]),
  designed('caregiverPay', 'social', 'Pay family caregivers', 'A small monthly stipend for relatives who care full time for someone at home.',
    { cost: 2, ind: { safetyNet: 0.8 }, m: { seniorCare: 1 }, appeal: { workers: 0.5, seniors: 0.4, middle: 0.3 }, stake: { seniorsCouncil: 1 } }, [
      level('amount', 'A month', 100, 800, 100, 300, '$'),
    ], { pos: { econ: -0.3 } }),

  // ---------- parks: more to do ----------
  facility('pool', 'parks', 'Public pool', 'Swim lessons, lap lanes, a place to cool off.',
    { cost: 18, ind: { parks: 3, health: 1 }, m: { green: 10 }, appeal: { young: 0.8, workers: 0.8, middle: 0.5 }, stake: { parents: 2 }, local: 1.5 }, { per: 25000, capital: 150, months: 18 }),
  designed('splashPads', 'parks', 'Splash pads', 'Fountains kids can run through, cheap to build and run.',
    { cost: 0.4, ind: { parks: 0.6 }, m: { green: 2, climate: 1 }, appeal: { young: 0.4, workers: 0.4 }, stake: { parents: 2 } }, [
      level('count', 'Splash pads per 20,000 people', 1, 5, 1, 2, ''),
      WHERE(),
    ]),
  designed('playgrounds', 'parks', 'Rebuild the playgrounds', 'Safe, modern play equipment, with some for kids in wheelchairs.',
    { cost: 0.8, ind: { parks: 0.8 }, m: { green: 3 }, appeal: { young: 0.5, middle: 0.4 }, stake: { parents: 3 } }, [
      pick('access', 'Accessible play', [{ label: 'Some pieces' }, { label: 'Fully inclusive', c: 1.3, e: 1.2, add: { ind: { cohesion: 0.3 } } }]),
      WHERE(),
    ], { capital: 4, months: 6 }),
  designed('sportsFields', 'parks', 'Sports fields and courts', 'Soccer, baseball, basketball and pickleball, with lights.',
    { cost: 1, ind: { parks: 0.8, health: 0.2 }, m: { green: 2 }, appeal: { young: 0.5, middle: 0.4 }, stake: { parents: 2, neighbors: -0.5 } }, [
      pick('surface', 'Surface', [{ label: 'Grass' }, { label: 'Artificial turf', note: 'Plays in any weather; hot and plastic.', c: 0.8, k: 1.6, e: 1.2, add: { stake: { greens: -1 } } }]),
      pick('lights', 'Lights for evening play', [{ label: 'No' }, { label: 'Yes', c: 1.2, e: 1.25, add: { stake: { neighbors: -0.5 } } }]),
      WHERE(),
    ], { capital: 5, months: 8 }),
  designed('dogParks', 'parks', 'Dog parks', 'Fenced runs so dogs can be off the leash without trouble.',
    { cost: 0.2, ind: { parks: 0.4, cohesion: 0.2 }, m: { green: 1 }, appeal: { young: 0.5, affluent: 0.3 }, stake: { neighbors: 0.5 } }, [
      level('count', 'Dog parks per 30,000 people', 1, 4, 1, 1, ''),
      WHERE(),
    ], { capital: 1, months: 4 }),
  facility('communityCenter', 'parks', 'Community center', 'A gym, meeting rooms and classes for every age.',
    { cost: 20, ind: { parks: 2.5, cohesion: 2 }, m: { arts: 6, green: 4 }, appeal: { workers: 0.8, seniors: 0.6, young: 0.5 }, stake: { parents: 1, seniorsCouncil: 1 }, local: 2 }, { per: 20000, capital: 180, months: 18 }),
  designed('museum', 'parks', 'City museum and history', 'Free entry days, school trips and the town’s own story.',
    { cost: 1, ind: { parks: 0.5, cohesion: 0.3 }, m: { arts: 3, downtown: 1 }, appeal: { affluent: 0.5, seniors: 0.4 }, stake: { arts: 2, hospitality: 0.5 } }, [
      pick('entry', 'Entry', [{ label: 'Paid', r: 1, e: 0.8, add: { rev: 0.3 } }, { label: 'Free on Sundays' }, { label: 'Always free', c: 1.3, e: 1.2, add: { appeal: { workers: 0.3 } } }], 1),
    ]),
  designed('heritage', 'parks', 'Historic preservation', 'Protect old buildings and help owners restore them.',
    { cost: 0.4, ind: { parks: 0.3, cohesion: 0.3 }, m: { arts: 2, downtown: 1, supply: -1 }, appeal: { affluent: 0.5, seniors: 0.4, young: -0.2 }, stake: { arts: 1, builders: -1.5, neighbors: 1 } }, [
      pick('rule', 'Rules', [{ label: 'A plaque and a grant' , h: 0.3, e: 0.5 }, { label: 'Changes need approval' }, { label: 'Strict historic districts', e: 1.3, h: 2 }], 1),
      WHERE(),
    ], { pos: { soc: 0.2 } }),
  prog('parkConcessions', 'parks', 'Cafés and rentals in parks', 'Let vendors run a café, kayaks or bikes in the big parks, and share the takings.',
    { rev: 0.6, ind: { parks: 0.4, economy: 0.1 }, m: { green: 1, smallBiz: 1 }, appeal: { young: 0.3, affluent: 0.3, workers: -0.1 }, stake: { hospitality: 1, neighbors: -0.5 } }, { pos: { econ: 0.3 } }),
];
