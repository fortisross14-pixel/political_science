// More ways to act in every part of a town or city, so that no part has fewer than five or six.
// Each is designed like the measures in measures.ts: where, how much, for whom, and how it is run.
// Money is $ per resident per year; `m` moves the part of the area the measure belongs to.
import { designed, level, multi, pick, project, RIGOR, RUN_BY, WHERE, PENALTY } from './measures';
import type { Lever } from './types';

export const MORE_MEASURES: Lever[] = [
  // ---------- taxes: the main rates ----------
  designed('localIncomeTax', 'taxes', 'Local income tax', 'A small tax on wages earned here, by residents and commuters alike.',
    { rev: 30, ind: { economy: -1.2 }, m: { lowTaxes: -10 }, appeal: { affluent: -2, middle: -1.2, business: -0.8 }, stake: { chamber: -3 } }, [
      level('rate', 'Rate', 0.25, 3, 0.25, 1, '%', 'Of each paycheck.'),
      pick('who', 'Who pays', [
        { label: 'Everyone who works here' },
        { label: 'Residents only', note: 'Commuters off the hook; less money.', c: 0.7, r: 0.7, h: 0.8 },
        { label: 'Earnings over $75,000 only', note: 'Most people pay nothing.', r: 0.45, h: 0.6, econ: -0.4, add: { appeal: { workers: 1, affluent: -1 } } },
      ]),
    ], { pos: { econ: -0.4 }, purse: true }),
  designed('landValueTax', 'taxes', 'Land value tax', 'Tax the land, not the buildings: empty lots pay as much as busy ones.',
    { rev: 6, set: { build: 0.3 }, m: { lowTaxes: -2, supply: 3 }, appeal: { business: -0.5, affluent: -0.5 }, stake: { landlords: -3, builders: 2 } }, [
      level('shift', 'How much of the tax moves onto land', 10, 100, 10, 40, '%'),
      WHERE('people'),
    ], { pos: { econ: -0.1 }, purse: true }),
  designed('parcelTax', 'taxes', 'Flat parcel tax', 'The same yearly charge on every lot, for one named purpose.',
    { rev: 8, m: { lowTaxes: -3 }, appeal: { workers: -0.8, seniors: -0.6 }, stake: { neighbors: -1 } }, [
      level('amount', 'Per lot, each year', 50, 600, 50, 200, '$'),
      pick('for', 'Promised to', [
        { label: 'Schools', add: { ind: { schools: 0.6 }, stake: { parents: 2, teachers: 1 } } },
        { label: 'Parks', add: { ind: { parks: 0.6 } } },
        { label: 'Public safety', add: { ind: { safety: 0.6 }, stake: { police: 1 } } },
        { label: 'The general budget', note: 'Harder to sell.', h: 1.3 },
      ]),
      pick('seniors', 'Seniors', [{ label: 'Pay like everyone' }, { label: 'Exempt', r: 0.8, add: { appeal: { seniors: 0.8 } } }], 1),
    ], { purse: true }),

  // ---------- taxes: breaks and credits ----------
  designed('renterCredit', 'taxes', 'Renter tax credit', 'Renters pay property tax through the rent; give some of it back.',
    { cost: 8, m: { affordability: 2 }, appeal: { renters: 1.5, affluent: -0.4 }, stake: { tenants: 3 } }, [
      level('amount', 'Credit a year', 100, 800, 50, 300, '$'),
      pick('limit', 'Income limit', [{ label: 'None', c: 1.4, e: 1.1 }, { label: 'Under $60,000' }, { label: 'Under $35,000', c: 0.55, e: 0.7 }], 1),
    ], { pos: { econ: -0.4 }, purse: true }),
  designed('smallBizTaxBreak', 'taxes', 'Small business tax break', 'The first slice of profit is tax free for firms with few employees.',
    { cost: 5, ind: { economy: 0.6 }, m: { smallBiz: 3 }, appeal: { business: 2 }, stake: { chamber: 3 } }, [
      pick('size', 'Firms with up to', [{ label: '5 employees', c: 0.5, e: 0.6 }, { label: '20 employees' }, { label: '50 employees', c: 1.6, e: 1.2 }], 1),
      level('first', 'Tax free on the first', 25, 250, 25, 100, '$k'),
    ], { pos: { econ: 0.5 }, purse: true }),
  designed('greenCredit', 'taxes', 'Green upgrade tax credit', 'A credit for heat pumps, insulation and solar on homes and shops.',
    { cost: 4, ind: { environment: 1 }, m: { climate: 2 }, appeal: { affluent: 0.8, middle: 0.5 }, stake: { greens: 3, builders: 1 } }, [
      level('share', 'Share of the cost', 10, 50, 5, 25, '%'),
      multi('what', 'What counts', [
        { label: 'Insulation and windows', w: 1.5 },
        { label: 'Heat pumps', w: 1.5 },
        { label: 'Solar panels', w: 1, add: { appeal: { affluent: 0.3 } } },
        { label: 'Electric car chargers', w: 0.6 },
      ]),
    ], { pos: { econ: -0.1, soc: -0.2 }, purse: true }),

  // ---------- safety: emergency response ----------
  designed('dispatch', 'safety', '911 dispatch upgrade', 'More call takers and a system that sends the closest unit.',
    { cost: 3, ind: { safety: 0.8 }, m: { response: 7 }, appeal: { seniors: 0.6 }, stake: { fire: 1, police: 1 } }, [
      pick('what', 'What it buys', [
        { label: 'More call takers', note: 'Shorter waits on the line.' },
        { label: 'Location and routing system', c: 1.3, k: 2 },
        { label: 'Both', c: 2, e: 1.6, k: 2 },
      ]),
      RUN_BY(),
    ]),
  designed('defibrillators', 'safety', 'Defibrillators and CPR', 'A defibrillator on every block and people trained to use it.',
    { cost: 1, ind: { health: 0.4 }, m: { response: 5, prevention: 1 }, appeal: { seniors: 0.8 }, stake: { fire: 1 } }, [
      level('devices', 'Devices per 1,000 people', 0.5, 4, 0.5, 1.5, ''),
      pick('train', 'Training', [{ label: 'None' , e: 0.6 }, { label: 'Free classes' }, { label: 'In every high school', c: 1.3, e: 1.25, add: { stake: { parents: 1 } } }], 1),
      WHERE(),
    ]),
  designed('alerts', 'safety', 'Emergency alerts', 'Floods, fires and storms: a text to every phone in the area.',
    { cost: 0.5, ind: { safety: 0.3, trust: 0.3 }, m: { response: 4, climate: 1 }, appeal: { seniors: 0.4 } }, [
      multi('how', 'How people hear', [
        { label: 'Text messages', w: 2 },
        { label: 'Sirens', w: 1, h: 1.3, add: { local: -0.1 } },
        { label: 'Door knocks for those who sign up', w: 1, c: 2, add: { appeal: { seniors: 0.4 } } },
      ]),
      multi('lang', 'Languages', [{ label: 'English', w: 2 }, { label: 'Spanish', w: 1, add: { m: {  } } }, { label: 'Five more', w: 0.6, c: 1.5 }]),
    ]),

  // ---------- health: mental health ----------
  designed('crisisLine', 'health', 'Crisis line and mobile team', 'Someone to call in a crisis, and someone who comes, who is not the police.',
    { cost: 4, ind: { health: 0.6, safety: 0.4 }, m: { mental: 7, policeTrust: 1 }, appeal: { young: 1, workers: 0.5 }, stake: { hospital: 1, police: -0.5 } }, [
      pick('hours', 'Hours', [{ label: 'Evenings', c: 0.5, e: 0.55 }, { label: 'Around the clock' }]),
      RUN_BY(),
      WHERE(),
    ], { pos: { soc: -0.2 } }),
  designed('schoolCounselors', 'health', 'School counselors', 'A counselor for every school, so trouble is caught at twelve, not twenty.',
    { cost: 5, ind: { health: 0.4, schools: 0.6 }, m: { mental: 6, secondary: 2 }, appeal: { middle: 0.8, young: 0.4 }, stake: { parents: 2, teachers: 2 } }, [
      level('ratio', 'Students per counselor', 200, 600, 50, 350, '', 'Fewer students each costs more.'),
      WHERE(),
    ]),
  designed('recoveryHousing', 'health', 'Recovery housing', 'Sober homes for people leaving treatment, so they do not go back to the street.',
    { cost: 3, ind: { health: 0.5 }, m: { mental: 6, shelter: 2 }, appeal: { workers: 0.3, affluent: -0.3 }, stake: { charities: 2, neighbors: -2 }, local: -0.3 }, [
      level('beds', 'Beds per 10,000 people', 2, 20, 1, 6, ''),
      pick('rules', 'House rules', [{ label: 'Light', h: 0.8, e: 0.85 }, { label: 'Strict: tested, curfew', soc: 0.2, add: { appeal: { seniors: 0.4 } } }], 1),
      WHERE('people'),
    ]),

  // ---------- social: food ----------
  designed('groceryStore', 'social', 'Grocery store for food deserts', 'Help a full grocery store open where the nearest one is a bus ride away.',
    { cost: 2, ind: { health: 0.6, economy: 0.3 }, m: { food: 7, downtown: 1 }, appeal: { workers: 1.5, seniors: 0.6 }, stake: { chamber: 1 }, local: 0.6 }, [
      pick('how', 'How', [
        { label: 'Tax break to a chain' , econ: 0.3 },
        { label: 'A co-op owned by shoppers', c: 1.4, e: 1.1, econ: -0.3, add: { ind: { cohesion: 0.5 } } },
        { label: 'City land at no cost', c: 0.6, k: 2 },
      ]),
      WHERE('people', 'Where the nearest store is far.'),
    ]),
  designed('doubleUp', 'social', 'Double food stamps at markets', 'Every food-stamp dollar spent on fruit and vegetables counts twice.',
    { cost: 1.5, ind: { health: 0.5 }, m: { food: 5, smallBiz: 1 }, appeal: { workers: 1, affluent: -0.2 }, stake: { charities: 1 } }, [
      level('cap', 'Up to, per week', 10, 60, 5, 20, '$'),
      multi('where', 'Where it works', [{ label: 'Farmers markets', w: 1 }, { label: 'Corner stores', w: 1.5, add: { m: { smallBiz: 1 } } }, { label: 'Supermarkets', w: 2 }]),
    ], { pos: { econ: -0.3 } }),
  designed('communityFridges', 'social', 'Community fridges', 'Fridges on the street, stocked by neighbors and restaurants, open to anyone.',
    { cost: 0.4, ind: { cohesion: 0.4 }, m: { food: 3 }, appeal: { young: 0.5, workers: 0.4 }, stake: { charities: 1, neighbors: -0.5 }, local: -0.1 }, [
      level('count', 'Fridges per 10,000 people', 1, 10, 1, 3, ''),
      RUN_BY(),
      WHERE(),
    ], { pos: { econ: -0.1 } }),

  // ---------- social: child care ----------
  designed('preK', 'social', 'Free pre-K', 'A school place for every four-year-old, for free.',
    { cost: 30, ind: { schools: 1.5, safetyNet: 1.5, economy: 0.6 }, m: { childcare: 10, elementary: 3 }, appeal: { young: 1.5, middle: 1.5, workers: 1.5, seniors: -0.6 }, stake: { parents: 4, teachers: 2 } }, [
      multi('ages', 'Ages', [{ label: 'Four-year-olds', w: 1 }, { label: 'Three-year-olds', w: 1 }]),
      pick('day', 'Day', [{ label: 'Half day', c: 0.55, e: 0.6 }, { label: 'Full school day' }, { label: 'Full working day', c: 1.35, e: 1.25, add: { ind: { economy: 0.4 } } }], 1),
      pick('where', 'In', [{ label: 'Public schools' }, { label: 'Any licensed center', note: 'Choice, and uneven quality.', econ: 0.3, e: 0.9, add: { stake: { teachers: -1 } } }]),
    ], { pos: { econ: -0.5 } }),
  designed('afterSchool', 'social', 'After-school programs', 'Somewhere to be from three to six: homework, sport, a snack.',
    { cost: 6, ind: { schools: 0.6, safety: 0.3 }, m: { childcare: 6, secondary: 1 }, appeal: { workers: 1, middle: 0.8 }, stake: { parents: 3 } }, [
      level('days', 'Days a week', 2, 5, 1, 5, ''),
      pick('fee', 'Fee', [{ label: 'Free' }, { label: 'Sliding scale', c: 0.7, e: 0.85 }, { label: 'Full price', c: 0.25, e: 0.5, econ: 0.4 }]),
      RUN_BY(),
      WHERE(),
    ]),
  designed('homeDaycare', 'social', 'Home daycare startup help', 'Training, small grants and a quicker license for people who look after children at home.',
    { cost: 1, ind: { economy: 0.3 }, m: { childcare: 5, smallBiz: 1 }, appeal: { young: 0.6, workers: 0.6 }, stake: { parents: 1 } }, [
      level('grant', 'Startup grant', 0, 10, 1, 3, '$k'),
      pick('license', 'Licensing', [{ label: 'As it is', e: 0.6 }, { label: 'Fast and cheap' }, { label: 'Fast, with no fee and a mentor', c: 1.5, e: 1.2 }], 1),
    ], { pos: { econ: 0.1 } }),
  designed('homeVisiting', 'social', 'New-parent home visits', 'A nurse visits every new baby in the first months.',
    { cost: 3, ind: { health: 0.6, safetyNet: 0.6 }, m: { childcare: 5, prevention: 2 }, appeal: { young: 1, middle: 0.4 }, stake: { hospital: 1 } }, [
      level('visits', 'Visits', 1, 12, 1, 3, ''),
      pick('who', 'For', [{ label: 'Every family' }, { label: 'First-time and low-income parents', c: 0.45, e: 0.7 }]),
    ]),
  designed('parentLeave', 'social', 'Paid family leave for city workers', 'Weeks off with pay for a birth, an adoption or a sick parent.',
    { cost: 2, ind: { trust: 0.3 }, m: { childcare: 4, services: -1 }, appeal: { young: 0.8, middle: 0.4 }, stake: { cityWorkers: 3 } }, [
      level('weeks', 'Weeks', 2, 16, 1, 8, ''),
    ], { pos: { econ: -0.3 } }),

  // ---------- social: seniors ----------
  designed('groceryRides', 'social', 'Rides to the grocery store', 'A weekly shuttle from senior buildings to the supermarket and back.',
    { cost: 1, ind: { safetyNet: 0.5, cohesion: 0.3 }, m: { seniorCare: 6, food: 2 }, appeal: { seniors: 1.5 }, stake: { seniorsCouncil: 2 } }, [
      level('trips', 'Trips a week', 1, 5, 1, 2, ''),
      pick('how', 'How', [{ label: 'A city van' }, { label: 'Volunteer drivers', c: 0.4, e: 0.75, add: { ind: { cohesion: 0.3 } } }, { label: 'Taxi vouchers', c: 1.3, e: 1.1, econ: 0.2 }]),
      WHERE(),
    ]),
  designed('groceryDelivery', 'social', 'Grocery delivery for seniors', 'Order by phone; a volunteer or a store brings it to the door.',
    { cost: 1.5, ind: { safetyNet: 0.6 }, m: { seniorCare: 6, food: 2 }, appeal: { seniors: 1.5 }, stake: { seniorsCouncil: 2, charities: 1 } }, [
      pick('pay', 'Who pays for the delivery', [{ label: 'The city' }, { label: 'Shared with stores', c: 0.6, e: 0.9, add: { stake: { chamber: 1 } } }]),
      pick('who', 'For', [{ label: 'Anyone over 70' }, { label: 'Only those who cannot get out', c: 0.4, e: 0.7 }]),
      RUN_BY(),
    ]),
  designed('choreHelp', 'social', 'Help at home for seniors', 'Light chores, paperwork, a changed lightbulb: an hour a week of help.',
    { cost: 3, ind: { safetyNet: 0.7, health: 0.3, cohesion: 0.3 }, m: { seniorCare: 7 }, appeal: { seniors: 1.8, middle: 0.3 }, stake: { seniorsCouncil: 3 } }, [
      level('hours', 'Hours a week', 1, 6, 1, 2, ''),
      pick('who', 'Done by', [{ label: 'Paid aides' }, { label: 'Student volunteers', c: 0.35, e: 0.7, add: { appeal: { young: 0.3 } } }, { label: 'A neighbor-to-neighbor time bank', c: 0.3, e: 0.6, add: { ind: { cohesion: 0.6 } } }]),
      WHERE(),
    ]),
  designed('fallPrevention', 'social', 'Safe homes for seniors', 'Grab bars, ramps and stair rails, fitted free, so falls do not end independence.',
    { cost: 2, ind: { health: 0.6 }, m: { seniorCare: 5, homeQuality: 2, prevention: 1 }, appeal: { seniors: 1.3 }, stake: { seniorsCouncil: 2, builders: 0.5 } }, [
      level('homes', 'Homes a year per 1,000 seniors', 5, 60, 5, 20, ''),
      RUN_BY(),
    ]),
  designed('adultDayCare', 'social', 'Adult day centers', 'Daytime care for elders who cannot be alone, so their families can work.',
    { cost: 4, ind: { safetyNet: 0.8, economy: 0.2 }, m: { seniorCare: 7 }, appeal: { seniors: 1, middle: 0.8 }, stake: { seniorsCouncil: 2, hospital: 1 } }, [
      level('days', 'Days a week', 2, 6, 1, 5, ''),
      pick('fee', 'Fee', [{ label: 'Free' }, { label: 'Sliding scale', c: 0.7, e: 0.85 }]),
      WHERE(),
    ]),
  designed('seniorTech', 'social', 'Digital help for seniors', 'Phones, video calls and online forms, taught one to one at the library.',
    { cost: 0.5, ind: { cohesion: 0.4 }, m: { seniorCare: 4, services: 1, libraries: 1 }, appeal: { seniors: 0.8 } }, [
      pick('device', 'Tablets', [{ label: 'Bring your own' }, { label: 'Free loaner tablets', c: 2, e: 1.3 }]),
      WHERE(),
    ]),

  // ---------- social: newcomers ----------
  designed('welcomeCenter', 'social', 'Welcome center', 'One door for newcomers: school enrollment, jobs, clinics, a lawyer.',
    { cost: 1.5, ind: { cohesion: 0.6 }, m: {  }, appeal: { workers: 0.6, young: 0.5, seniors: -0.3 }, stake: { charities: 2 } }, [
      RUN_BY(),
      WHERE('people'),
    ], { pos: { soc: -0.4 } }),
  designed('cityId', 'social', 'City ID card', 'A photo ID anyone who lives here can get: for banks, libraries, school pick-up.',
    { cost: 0.3, ind: { cohesion: 0.5, trust: 0.3 }, m: { services: 1 }, appeal: { workers: 0.4, seniors: -0.4 }, stake: { charities: 1 } }, [
      multi('perks', 'Also works as', [{ label: 'Library card', w: 1 }, { label: 'Discounts at museums and pools', w: 1, add: { appeal: { young: 0.3 } } }, { label: 'Transit pass', w: 1, c: 2, add: { m: { bus: 1 } } }]),
    ], { pos: { soc: -0.5 } }),
  designed('adultEnglish', 'social', 'English classes for adults', 'Evening and weekend classes, free, with child care.',
    { cost: 1, ind: { economy: 0.3, cohesion: 0.5 }, m: { college: 1 }, appeal: { workers: 0.5 }, stake: { charities: 1, chamber: 1 } }, [
      level('seats', 'Seats per 1,000 people', 2, 20, 1, 6, ''),
      pick('care', 'Child care during class', [{ label: 'No', e: 0.75 }, { label: 'Yes', c: 1.3 }], 1),
    ]),
  designed('citizenship', 'social', 'Citizenship clinics', 'Free help with forms and fees for people who qualify to become citizens.',
    { cost: 0.3, ind: { cohesion: 0.4 }, m: {  }, appeal: { workers: 0.3, seniors: -0.2 }, stake: { charities: 1 } }, [
      pick('fees', 'Application fees', [{ label: 'Applicants pay' }, { label: 'Help with fees', c: 2.5, e: 1.3 }]),
    ], { pos: { soc: -0.3 } }),

  // ---------- education ----------
  designed('mentoring', 'education', 'Mentoring for teenagers', 'An adult who checks in every week, from ninth grade to graduation.',
    { cost: 2, ind: { schools: 0.6, safety: 0.3 }, m: { secondary: 6 }, appeal: { workers: 0.5, middle: 0.4 }, stake: { parents: 1, charities: 1 } }, [
      level('share', 'Share of students', 10, 100, 10, 30, '%'),
      RUN_BY(),
      WHERE(),
    ]),
  designed('tradeTracks', 'education', 'Trade tracks in high school', 'Welding, nursing, coding: a career certificate with the diploma.',
    { cost: 3, ind: { schools: 0.6, economy: 0.5 }, m: { secondary: 5, college: 2, jobs: 1 }, appeal: { workers: 1, middle: 0.4 }, stake: { chamber: 2, teachers: 1 } }, [
      multi('trades', 'Trades', [{ label: 'Building trades', w: 1 }, { label: 'Health care', w: 1, add: { stake: { hospital: 1 } } }, { label: 'Computers', w: 1 }, { label: 'Manufacturing', w: 1 }]),
      pick('with', 'Taught with', [{ label: 'Our teachers' }, { label: 'Local employers', c: 0.8, e: 1.1, econ: 0.2, add: { stake: { chamber: 1 } } }]),
    ], { pos: { econ: 0.1 } }),
  designed('dualEnrollment', 'education', 'College classes in high school', 'Free college credit before graduation.',
    { cost: 2, ind: { schools: 0.6 }, m: { college: 6, secondary: 2 }, appeal: { middle: 0.8, young: 0.6 }, stake: { parents: 2 } }, [
      level('credits', 'Free credits', 3, 30, 3, 12, ''),
    ]),
  designed('apprenticeships', 'education', 'Paid apprenticeships', 'Learn on the job with a wage, and a place at the end.',
    { cost: 3, ind: { economy: 0.6 }, m: { college: 6, jobs: 2 }, appeal: { workers: 1, young: 1 }, stake: { chamber: 2 } }, [
      level('places', 'Places per 1,000 young people', 2, 30, 2, 10, ''),
      pick('wage', 'Wage paid by', [{ label: 'Employers, with a city top-up' }, { label: 'Employers alone', c: 0.3, e: 0.6, econ: 0.4 }, { label: 'The city alone', c: 1.6, e: 1.15, econ: -0.3 }]),
    ]),
  designed('adultEd', 'education', 'Second-chance diplomas', 'A high school diploma for adults who never finished, at night and online.',
    { cost: 1, ind: { economy: 0.3, schools: 0.3 }, m: { college: 4 }, appeal: { workers: 0.8 } }, [
      pick('format', 'Format', [{ label: 'Evening classes' }, { label: 'Online with a tutor', c: 0.7, e: 0.85 }, { label: 'Both', c: 1.4, e: 1.2 }]),
    ]),
  designed('magnetSchools', 'education', 'Magnet schools', 'Public schools with a focus, science, arts, languages, open to the whole city.',
    { cost: 4, ind: { schools: 1 }, m: { charter: 7, elementary: 1 }, appeal: { middle: 1, affluent: 0.8 }, stake: { parents: 2, teachers: 1 } }, [
      multi('focus', 'Focus', [{ label: 'Science and engineering', w: 1 }, { label: 'Arts', w: 1, add: { m: { arts: 1 } } }, { label: 'Languages', w: 1 }]),
      pick('entry', 'Entry by', [{ label: 'Lottery', soc: -0.1 }, { label: 'Test', h: 1.4, e: 1.1, econ: 0.2, add: { appeal: { workers: -0.4, affluent: 0.4 } } }]),
    ]),
  designed('openEnrollment', 'education', 'Open enrollment', 'Families can pick any public school in the city, not just the nearest.',
    { cost: 0.5, m: { charter: 6 }, appeal: { middle: 0.6, affluent: 0.4, workers: -0.2 }, stake: { parents: 2, teachers: -1 } }, [
      pick('bus', 'Buses to the school you pick', [{ label: 'No', h: 1.4, add: { appeal: { workers: -0.4 } } }, { label: 'Yes', c: 3, e: 1.2 }], 1),
    ], { pos: { econ: 0.3 } }),
  designed('schoolVouchers', 'education', 'School vouchers', 'Public money follows the child to a private school.',
    { cost: 8, ind: { schools: -0.3 }, m: { charter: 8, elementary: -2 }, appeal: { affluent: 1, middle: 0.4, workers: -0.4 }, stake: { teachers: -4, parents: 1 } }, [
      level('amount', 'Voucher a year', 2, 12, 1, 6, '$k'),
      pick('who', 'For', [{ label: 'Every family', h: 1.3, add: { appeal: { affluent: 0.6 } } }, { label: 'Low-income families', c: 0.4, e: 0.7, add: { appeal: { workers: 0.6 } } }], 1),
    ], { pos: { econ: 0.6, soc: 0.3 } }),
  designed('charterOversight', 'education', 'Charter school oversight', 'Yearly reviews, open books, and closing the ones that fail.',
    { cost: 0.5, ind: { schools: 0.4, trust: 0.2 }, m: { charter: 5 }, appeal: { middle: 0.3 }, stake: { teachers: 1 } }, [
      RIGOR('How strict'),
    ], { pos: { econ: -0.2 } }),

  // ---------- parks: libraries ----------
  designed('bookmobile', 'parks', 'Bookmobile', 'A library on wheels, for neighborhoods with no branch and for homebound readers.',
    { cost: 0.5, ind: { schools: 0.2, cohesion: 0.2 }, m: { libraries: 5, seniorCare: 1 }, appeal: { seniors: 0.5, workers: 0.3 } }, [
      level('stops', 'Stops a week', 5, 40, 5, 15, ''),
      WHERE(),
    ]),
  designed('makerspace', 'parks', 'Makerspaces in libraries', '3D printers, sewing machines and tools, free to borrow and learn.',
    { cost: 0.8, ind: { economy: 0.2 }, m: { libraries: 5, smallBiz: 1 }, appeal: { young: 0.8, middle: 0.3 } }, [
      multi('kit', 'Equipment', [{ label: 'Digital: printers, laser cutter', w: 1 }, { label: 'Sewing and crafts', w: 1 }, { label: 'Wood and metal shop', w: 1, h: 1.2 }]),
      WHERE(),
    ]),
  designed('fineFree', 'parks', 'Fine-free libraries', 'No more late fees; the books come back anyway.',
    { cost: 0.2, ind: { cohesion: 0.2 }, m: { libraries: 4 }, appeal: { workers: 0.4, young: 0.3 } }, [
      pick('debts', 'Old fines', [{ label: 'Kept' }, { label: 'Wiped out', c: 1.5, e: 1.2 }]),
    ]),
  designed('digitalLending', 'parks', 'E-books and hotspots', 'E-books, audiobooks and wifi hotspots you can borrow.',
    { cost: 0.6, ind: { schools: 0.2 }, m: { libraries: 4, services: 1 }, appeal: { young: 0.5, workers: 0.4 } }, [
      multi('what', 'What you can borrow', [{ label: 'E-books and audiobooks', w: 1 }, { label: 'Wifi hotspots', w: 1, add: { appeal: { workers: 0.3 } } }, { label: 'Laptops', w: 1, c: 1.5 }]),
    ]),

  // ---------- streets: pavement and water ----------
  designed('curbRamps', 'streets', 'Curb ramps for every corner', 'Wheelchairs, strollers and walkers, without the step.',
    { cost: 1, ind: { roads: 0.4 }, m: { pavement: 4, fairness: 1 }, appeal: { seniors: 0.8, young: 0.3 }, stake: { seniorsCouncil: 1 } }, [
      level('corners', 'Corners a year per 10,000 people', 5, 60, 5, 20, ''),
      WHERE(),
    ]),
  designed('streetSweeping', 'streets', 'Street sweeping', 'Clean gutters, clear drains, fewer rats.',
    { cost: 1.5, ind: { roads: 0.4, environment: 0.3 }, m: { pavement: 4, cleanWater: 1 }, appeal: { middle: 0.4, affluent: 0.3 }, stake: { cityWorkers: 1 } }, [
      level('freq', 'Times a month', 1, 8, 1, 2, ''),
      pick('parking', 'Parking tickets on sweeping day', [{ label: 'None', e: 0.8 }, { label: 'Yes', r: 1, add: { rev: 0.5, appeal: { workers: -0.3 } } }], 1),
      RUN_BY(),
      WHERE(),
    ]),
  designed('sewerSeparation', 'streets', 'Separate storm and sewer pipes', 'Stop sewage overflowing into the river every time it rains hard.',
    { cost: 4, ind: { environment: 1, health: 0.3 }, m: { water: 7, cleanWater: 3 }, appeal: { affluent: 0.4 }, stake: { greens: 2, builders: 2 }, local: -0.2 }, [
      level('miles', 'Miles of pipe a year per 100,000 people', 1, 10, 1, 3, ''),
      WHERE(),
    ], { capital: 30, months: 12 }),
  designed('waterMeters', 'streets', 'Smart water meters', 'Meters that read themselves and flag a leak the same day.',
    { cost: 0.8, rev: 1, ind: { environment: 0.3 }, m: { water: 5 }, appeal: { middle: 0.2 }, stake: { cityWorkers: -0.5 } }, [
      pick('alerts', 'Leak alerts', [{ label: 'To the city only' }, { label: 'To the household too', c: 1.2, e: 1.2 }]),
    ], { capital: 6, months: 8 }),
  designed('waterAssistance', 'streets', 'Water bill help', 'A lower water rate for low-income households, and no shut-offs in winter.',
    { cost: 1.2, ind: { safetyNet: 0.6 }, m: { water: 4, affordability: 1 }, appeal: { workers: 1, affluent: -0.3 }, stake: { charities: 1 } }, [
      level('discount', 'Discount', 10, 60, 5, 30, '%'),
      pick('shutoff', 'Shut-offs for unpaid bills', [{ label: 'As now' }, { label: 'Never in winter', c: 1.2 }, { label: 'Never', c: 1.5, h: 1.2, econ: -0.2 }]),
    ], { pos: { econ: -0.3 } }),
  designed('hydrants', 'streets', 'Hydrant and main flushing', 'Flush and inspect every hydrant and old main on a schedule.',
    { cost: 0.6, ind: { safety: 0.2, health: 0.2 }, m: { water: 4, response: 1 }, stake: { fire: 1, cityWorkers: 1 } }, [
      RIGOR(),
    ]),

  // ---------- transit: rail ----------
  designed('commuterRail', 'transit', 'More commuter trains', 'Pay the regional railroad for more trains at rush hour and on weekends.',
    { cost: 4, ind: { transit: 1, economy: 0.4 }, m: { rail: 7, air: 1 }, appeal: { middle: 0.8, affluent: 0.6 }, stake: { riders: 2, chamber: 1 } }, [
      level('trains', 'Extra trains a day', 2, 30, 2, 8, ''),
      multi('when', 'When', [{ label: 'Rush hour', w: 2 }, { label: 'Evenings', w: 1 }, { label: 'Weekends', w: 1, add: { m: { downtown: 1 } } }]),
    ], { tags: ['rail'] }),
  designed('parkAndRide', 'transit', 'Park and ride', 'Big lots at the station so drivers leave the car and take the train.',
    { cost: 1, ind: { transit: 0.5 }, m: { rail: 5, traffic: 1 }, appeal: { middle: 0.6, affluent: 0.3 }, stake: { riders: 1, neighbors: -1 }, local: -0.2 }, [
      level('spaces', 'Spaces per 1,000 people', 2, 30, 2, 8, ''),
      pick('fee', 'Parking fee', [{ label: 'Free' }, { label: 'A few dollars', r: 1, h: 1.2, add: { rev: 0.4 } }]),
      WHERE('people'),
    ], { capital: 8, months: 9 }),
  designed('railFares', 'transit', 'Rail fare discounts', 'Cheaper tickets for students, seniors and low-income riders.',
    { cost: 1.5, ind: { transit: 0.4, safetyNet: 0.3 }, m: { rail: 4, bus: 1 }, appeal: { workers: 0.6, seniors: 0.5, young: 0.5 }, stake: { riders: 2 } }, [
      level('discount', 'Discount', 10, 100, 10, 50, '%'),
      multi('who', 'For', [{ label: 'Students', w: 1 }, { label: 'Seniors', w: 1 }, { label: 'Low-income riders', w: 1.5 }]),
    ], { pos: { econ: -0.2 } }),
  project('streetcar', 'transit', 'Streetcar line', 'A tram downtown, on rails in the street.',
    { cost: 4, ind: { transit: 1.2, economy: 0.8 }, m: { rail: 8, downtown: 4 }, appeal: { young: 1, affluent: 0.6, workers: -0.3 }, stake: { riders: 2, chamber: 2 } },
    { capital: 120, months: 30, minPop: 60000 }),

  // ---------- transit: bikes and walking ----------
  designed('crossings', 'transit', 'Safer pedestrian crossings', 'Raised crosswalks, flashing beacons and refuge islands where people cross.',
    { cost: 1, ind: { safety: 0.4, roads: 0.2 }, m: { bikes: 6, traffic: 1 }, appeal: { seniors: 0.8, middle: 0.5 }, stake: { parents: 1, neighbors: 1 } }, [
      level('count', 'Crossings a year per 10,000 people', 1, 20, 1, 5, ''),
      multi('kind', 'What goes in', [
        { label: 'Flashing beacons', w: 1 },
        { label: 'Raised crosswalks', w: 1, h: 1.2, add: { m: { traffic: 1 } } },
        { label: 'Islands in the middle', w: 1 },
        { label: 'Longer walk signals', w: 0.6, c: 0.3, add: { appeal: { seniors: 0.3 } } },
      ]),
      WHERE(),
    ]),
  designed('walkways', 'transit', 'Fix and widen walkways', 'Level the cracked slabs, widen the narrow ones, light the dark paths.',
    { cost: 2, ind: { roads: 0.4, safety: 0.2 }, m: { bikes: 6, pavement: 2 }, appeal: { seniors: 0.8, middle: 0.4 }, stake: { cityWorkers: 1 } }, [
      level('miles', 'Miles a year per 10,000 people', 0.5, 6, 0.5, 2, ''),
      multi('also', 'Also', [{ label: 'Lighting', w: 1, add: { ind: { safety: 0.3 } } }, { label: 'Benches every few blocks', w: 0.6, add: { appeal: { seniors: 0.3 } } }, { label: 'Street trees', w: 0.8, add: { m: { air: 1 } } }]),
      RUN_BY(),
      WHERE(),
    ]),
  designed('safeRoutes', 'transit', 'Safe routes to school', 'Crossing guards, slower streets and a walking bus for every school.',
    { cost: 1, ind: { safety: 0.3, health: 0.2 }, m: { bikes: 5, elementary: 1 }, appeal: { middle: 0.8, young: 0.4 }, stake: { parents: 3 } }, [
      multi('what', 'What it includes', [{ label: 'Crossing guards', w: 1 }, { label: 'School streets closed at drop-off', w: 1, h: 1.3 }, { label: 'Walking school buses', w: 0.6, add: { ind: { cohesion: 0.3 } } }]),
      WHERE(),
    ]),
  designed('bikeParking', 'transit', 'Bike parking', 'Racks on every main street and secure lockers at stations.',
    { cost: 0.3, m: { bikes: 4, stations: 1 }, appeal: { young: 0.5 }, stake: { riders: 1 } }, [
      multi('kind', 'Kind', [{ label: 'Street racks', w: 1 }, { label: 'Secure lockers at stations', w: 1, c: 2 }]),
      WHERE(),
    ]),
  designed('openStreets', 'transit', 'Car-free Sundays', 'A main street closed to cars on Sundays for walking, cycling and stalls.',
    { cost: 0.4, ind: { health: 0.3, cohesion: 0.5 }, m: { bikes: 5, downtown: 2, arts: 1 }, appeal: { young: 1, middle: 0.4, business: -0.3 }, stake: { chamber: -1, riders: 1 }, local: 0.2 }, [
      level('sundays', 'Sundays a year', 4, 52, 4, 12, ''),
      WHERE('business'),
    ], { pos: { soc: -0.1 } }),
  project('elevatedPark', 'transit', 'Elevated park on the old rail line', 'A garden walk on a disused viaduct, like New York’s High Line.',
    { cost: 1.5, ind: { parks: 1.5, economy: 0.8, environment: 0.4 }, m: { bikes: 6, green: 4, downtown: 3 }, appeal: { young: 1, affluent: 1, workers: -0.3 }, stake: { arts: 2, landlords: 2, tenants: -1 }, local: 0.5 },
    { capital: 90, months: 30, minPop: 60000 }),
  project('outerLoop', 'transit', 'Walking loop around town', 'A gravel path through the fields and woods on the edge of town, with benches and signs.',
    { cost: 0.5, ind: { parks: 1, health: 0.5 }, m: { bikes: 5, green: 3 }, appeal: { seniors: 0.6, middle: 0.6, affluent: 0.4 }, stake: { greens: 2 } },
    { capital: 25, months: 12, maxPop: 60000 }),

  // ---------- transit: stops and stations ----------
  designed('busShelters', 'transit', 'Bus shelters and benches', 'A roof, a bench and a light at every busy stop.',
    { cost: 0.5, ind: { transit: 0.3 }, m: { stations: 6, bus: 1 }, appeal: { workers: 0.6, seniors: 0.6 }, stake: { riders: 2 } }, [
      level('share', 'Share of stops', 10, 100, 10, 40, '%'),
      pick('ads', 'Advertising on shelters', [{ label: 'None' }, { label: 'Yes, it pays for them', c: 0.4, econ: 0.2, add: { local: -0.05 } }]),
      WHERE(),
    ]),
  designed('realTimeSigns', 'transit', 'Arrival screens', 'Signs at stops that say when the next bus or train really comes.',
    { cost: 0.4, ind: { transit: 0.3, trust: 0.1 }, m: { stations: 5, bus: 1 }, appeal: { workers: 0.4, young: 0.4 }, stake: { riders: 1 } }, [
      level('share', 'Share of stops', 10, 100, 10, 30, '%'),
      WHERE(),
    ]),
  designed('stationAccess', 'transit', 'Elevators and ramps at stations', 'Every station reachable in a wheelchair or with a stroller.',
    { cost: 1.5, ind: { transit: 0.4 }, m: { stations: 6, fairness: 1 }, appeal: { seniors: 1, young: 0.3 }, stake: { riders: 1, seniorsCouncil: 1 } }, [
      level('stations', 'Stations a year', 1, 6, 1, 2, ''),
      pick('upkeep', 'Upkeep', [{ label: 'Fixed when reported' }, { label: 'Fixed within a day, guaranteed', c: 1.4, e: 1.2 }]),
    ], { capital: 10, months: 12 }),
  designed('stationShops', 'transit', 'Shops and cafés in stations', 'Let small businesses open in empty station space; more eyes, more life.',
    { rev: 0.4, ind: { safety: 0.2, economy: 0.2 }, m: { stations: 4, smallBiz: 2 }, appeal: { business: 0.6, young: 0.3 }, stake: { chamber: 1 } }, [
      pick('rent', 'Rent', [{ label: 'Market rent' }, { label: 'Low rent for local firms', r: 0.3, e: 1.2, add: { m: { smallBiz: 1 } } }]),
    ], { pos: { econ: 0.2 } }),

  // ---------- economy: jobs ----------
  designed('incubator', 'economy', 'Startup incubator', 'Cheap desks, mentors and small loans for new firms.',
    { cost: 1, ind: { economy: 0.6 }, m: { jobs: 5, smallBiz: 2 }, appeal: { young: 0.8, business: 0.6 }, stake: { chamber: 2 } }, [
      level('desks', 'Desks per 10,000 people', 2, 30, 2, 10, ''),
      pick('focus', 'Focus', [{ label: 'Any business' }, { label: 'Tech', add: { appeal: { young: 0.3 } } }, { label: 'Food and manufacturing', add: { appeal: { workers: 0.3 } } }]),
      RUN_BY(),
    ], { pos: { econ: 0.2 } }),
  designed('jobsCenter', 'economy', 'Jobs center', 'One place to find work, train and get help with child care and rides.',
    { cost: 1.5, ind: { economy: 0.5, safetyNet: 0.4 }, m: { jobs: 5,  }, appeal: { workers: 1 }, stake: { chamber: 1, charities: 1 } }, [
      RUN_BY(),
      WHERE('people'),
    ]),

  // ---------- social: work and income ----------
  designed('wageTheft', 'social', 'Wage theft enforcement', 'Investigators who make employers pay what they owe.',
    { cost: 0.6, ind: { safetyNet: 0.5 }, m: { jobs: 0.5 }, appeal: { workers: 1.2, business: -0.6 }, stake: { chamber: -2, charities: 1 } }, [
      RIGOR('Investigators'),
      PENALTY,
    ], { pos: { econ: -0.4 } }),
  designed('summerJobs', 'social', 'Summer jobs for teenagers', 'A paid first job every summer for anyone 14 to 18 who wants one.',
    { cost: 2, ind: { economy: 0.3, safety: 0.3 }, m: { jobs: 2, secondary: 1 }, appeal: { workers: 0.8, young: 0.6, middle: 0.4 }, stake: { parents: 2, chamber: 1 } }, [
      level('weeks', 'Weeks', 4, 10, 1, 6, ''),
      pick('where', 'Jobs at', [{ label: 'The city' }, { label: 'Local businesses, wage paid by the city', econ: 0.2, add: { stake: { chamber: 1 } } }, { label: 'Both' }]),
    ]),

  // ---------- environment ----------
  designed('idling', 'environment', 'No-idling rule', 'Engines off when parked, near schools first.',
    { cost: 0.1, ind: { environment: 0.4, health: 0.2 }, m: { air: 4 }, appeal: { middle: 0.3, business: -0.2 }, stake: { greens: 1, parents: 1 } }, [
      PENALTY,
      WHERE(),
    ], { pos: { soc: -0.1 } }),
  designed('leafBlowers', 'environment', 'Quiet, clean lawn equipment', 'Gas leaf blowers and mowers phased out for electric ones.',
    { cost: 0.4, ind: { environment: 0.4 }, m: { air: 4 }, appeal: { affluent: 0.4, business: -0.4, workers: -0.3 }, stake: { greens: 2 } }, [
      pick('when', 'Phase-out', [{ label: 'In five years', e: 0.6, h: 0.5 }, { label: 'In two years' }, { label: 'Next spring', e: 1.2, h: 1.8 }], 1),
      level('rebate', 'Rebate for an electric one', 0, 300, 50, 100, '$'),
    ], { pos: { econ: -0.2, soc: -0.2 } }),
  designed('riverCleanup', 'environment', 'River and lake cleanup', 'Clear the trash, dredge the worst spots, open the banks to people.',
    { cost: 1.5, ind: { environment: 0.8, parks: 0.3 }, m: { cleanWater: 6, green: 1 }, appeal: { affluent: 0.4, middle: 0.4 }, stake: { greens: 2 } }, [
      RIGOR(),
      pick('who', 'Done by', [{ label: 'Contractors' }, { label: 'Volunteer days with a city crew', c: 0.4, e: 0.6, add: { ind: { cohesion: 0.4 } } }]),
    ], { tags: ['water'] }),
  designed('drainFilters', 'environment', 'Storm drain filters', 'Catch the oil, plastic and leaves before the rain carries them to the river.',
    { cost: 0.5, ind: { environment: 0.4 }, m: { cleanWater: 5 }, stake: { greens: 1, cityWorkers: 0.5 } }, [
      level('share', 'Share of drains', 10, 100, 10, 40, '%'),
      WHERE(),
    ]),
  designed('wetlands', 'environment', 'Restore wetlands', 'Bring back marsh that soaks up floods and cleans the water.',
    { cost: 0.8, ind: { environment: 0.8 }, m: { cleanWater: 4, climate: 3 }, appeal: { affluent: 0.3 }, stake: { greens: 3, builders: -1 } }, [
      level('acres', 'Acres per 10,000 people', 1, 20, 1, 5, ''),
    ], { pos: { econ: -0.1 } }),
  designed('pfas', 'environment', 'Filters for "forever chemicals"', 'Treat drinking water for the chemicals that never break down.',
    { cost: 1.5, ind: { health: 0.6 }, m: { cleanWater: 6, water: 1 }, appeal: { middle: 0.5, affluent: 0.4 }, stake: { greens: 2 } }, [
      pick('limit', 'Limit', [{ label: 'The federal limit' }, { label: 'Stricter than federal', c: 1.6, e: 1.3 }]),
    ]),
  designed('coolingCenters', 'environment', 'Cooling centers', 'Air-conditioned rooms open to anyone on the hottest days.',
    { cost: 0.4, ind: { health: 0.4, safetyNet: 0.3 }, m: { climate: 5, seniorCare: 1 }, appeal: { seniors: 0.8, workers: 0.4 } }, [
      level('sites', 'Sites per 10,000 people', 0.5, 4, 0.5, 1, ''),
      pick('ride', 'Free rides there', [{ label: 'No' }, { label: 'Yes', c: 1.5, e: 1.2, add: { appeal: { seniors: 0.3 } } }]),
      WHERE(),
    ]),
  designed('coolRoofs', 'environment', 'Cool roofs and shade', 'White roofs and shade trees where the streets are hottest.',
    { cost: 0.8, ind: { environment: 0.5, health: 0.2 }, m: { climate: 5, air: 1 }, appeal: { workers: 0.3, affluent: 0.2 }, stake: { greens: 2 } }, [
      pick('rule', 'For new buildings', [{ label: 'Encouraged' }, { label: 'Required', h: 1.5, e: 1.3, add: { stake: { builders: -1 } } }]),
      WHERE(),
    ]),
  designed('floodBuyouts', 'environment', 'Flood buyouts', 'Buy the homes that flood again and again, and turn the land into park.',
    { cost: 1.5, ind: { environment: 0.5, safety: 0.3 }, m: { climate: 6, green: 1 }, appeal: { affluent: -0.2 }, stake: { neighbors: -1, greens: 2 } }, [
      pick('offer', 'Offer', [{ label: 'Market price' }, { label: 'Market price plus moving help', c: 1.3, e: 1.2 }]),
      pick('force', 'If an owner says no', [{ label: 'Nothing happens' }, { label: 'No more city flood repairs', h: 2, e: 1.3, econ: 0.2 }]),
    ], { tags: ['water'] }),

  // ---------- civic ----------
  designed('serviceCenters', 'civic', 'Neighborhood service centers', 'Pay a bill, get a permit or a parking pass without going downtown.',
    { cost: 1, ind: { trust: 0.4 }, m: { services: 6 }, appeal: { seniors: 0.6, workers: 0.5 }, stake: { cityWorkers: 1 } }, [
      level('hours', 'Hours a week', 10, 60, 5, 30, ''),
      WHERE(),
    ]),
  designed('permitTracker', 'civic', 'Track your request online', 'See where a permit, a pothole or a complaint is, like tracking a parcel.',
    { cost: 0.4, ind: { trust: 0.5 }, m: { services: 5, openness: 1 }, appeal: { young: 0.4, business: 0.4 } }, [
      multi('what', 'What can be tracked', [{ label: 'Permits', w: 1, add: { m: { smallBiz: 1 } } }, { label: '311 requests', w: 1 }, { label: 'Inspections', w: 0.6 }]),
    ]),
  designed('serviceStandards', 'civic', 'Service guarantees', 'Published deadlines for every city service, and a refund of fees when missed.',
    { cost: 0.6, ind: { trust: 0.5 }, m: { services: 5 }, appeal: { middle: 0.4, business: 0.4 }, stake: { cityWorkers: -1 } }, [
      RIGOR('How strict the deadlines'),
    ], { pos: { econ: 0.1 } }),
  designed('votingAccess', 'civic', 'Easier local voting', 'More polling places, early voting and drop boxes for city elections.',
    { cost: 0.5, ind: { trust: 0.4 }, m: { fairness: 5, openness: 1 }, appeal: { young: 0.6, workers: 0.4, seniors: 0.2 } }, [
      multi('what', 'What changes', [{ label: 'More polling places', w: 1 }, { label: 'A week of early voting', w: 1 }, { label: 'Drop boxes', w: 0.6, h: 1.3, add: { appeal: { seniors: -0.1 } } }]),
    ], { pos: { soc: -0.2 } }),
  designed('disabilityOffice', 'civic', 'Office for disability rights', 'Someone whose job is to make every city service work for disabled residents.',
    { cost: 0.4, ind: { cohesion: 0.3 }, m: { fairness: 5, services: 1 }, appeal: { seniors: 0.5, middle: 0.2 }, stake: { seniorsCouncil: 1 } }, [
      RIGOR('Staff and budget'),
    ]),

  // ---------- health: access ----------
  designed('dentalVan', 'health', 'Free dental van', 'Cleanings and fillings at schools and senior buildings.',
    { cost: 0.8, ind: { health: 0.5 }, m: { access: 5, prevention: 1 }, appeal: { workers: 0.6, seniors: 0.5 }, stake: { hospital: 0.5 } }, [
      multi('stops', 'Stops at', [{ label: 'Schools', w: 1, add: { stake: { parents: 1 } } }, { label: 'Senior buildings', w: 1, add: { m: { seniorCare: 1 } } }, { label: 'Shelters', w: 0.6 }]),
      WHERE(),
    ]),
];
