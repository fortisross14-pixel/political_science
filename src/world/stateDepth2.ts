// State level, second wave: more ways to act in every part of every area. Most are designed:
// how much, who qualifies, who runs it, how strict, how it is paid for. Same money and score
// scales as stateDepth.ts: $ per resident of the state per year, `s.<id>` finer scores and
// `x.<id>` headline numbers.
import { choice, designed, level, multi, pick, prog } from './measures';
import type { DesignDim, DesignItem, Lever } from './types';

/** Who runs a state program. */
const AGENCY = (extra: DesignItem[] = []): DesignDim => pick('runBy', 'Who runs it', [
  { label: 'A state agency', note: 'State employees: steady, accountable, slow to hire.', add: { stake: { cityWorkers: 1 } } },
  { label: 'Counties, with state money', note: 'Closer to the ground, and uneven from one county to the next.', c: 0.95, e: 0.9, add: { m: { 's.towns': 1 } } },
  { label: 'A private contractor', note: 'Quick to start and cheaper. It does a little less, and the union notices.', c: 0.8, e: 0.88, k: 0.7, econ: 0.25, add: { stake: { cityWorkers: -1.5 } } },
  { label: 'Nonprofits', note: 'Trusted where they work, uneven in the paperwork.', c: 0.85, e: 0.95, econ: -0.15, add: { ind: { cohesion: 0.4 }, stake: { charities: 2 } } },
  ...extra,
]);

/** How strictly a rule is enforced. */
const ENFORCE = (name = 'Enforcement'): DesignDim => pick('enforce', name, [
  { label: 'Complaints only', note: 'Cheap. Most violations are never found.', e: 0.5, h: 0.4, c: 0.4 },
  { label: 'Audits and fines', note: 'What most states do.' },
  { label: 'A dedicated unit with subpoena power', note: 'It works, and the people it watches will fight its budget every year.', e: 1.35, h: 1.6, c: 1.6 },
], 1);

/** How a new cost is paid for. */
const PAID = (fee: string, feeAdd: DesignItem['add'] = {}): DesignDim => pick('paid', 'Paid for by', [
  { label: 'The general fund' },
  { label: fee, note: 'The people who use it pay for it. It costs the budget little, and they notice.', c: 0.25, h: 1.3, econ: 0.15, add: feeAdd },
  { label: 'Bonds', note: 'Nothing now. Interest for twenty years.', c: 0.6, add: { m: { 'x.credit': -1.5 } } },
]);

export const STATE_MORE: Lever[] = [
  // =====================================================================
  // TAXES: the tax burden
  // =====================================================================
  designed('s2-circuitBreaker', 'taxes', 'Property tax circuit breaker', 'When the property tax takes too big a share of a household’s income, the state refunds the rest.',
    { cost: 30, ind: { safetyNet: 0.6 }, m: { 's.lowTaxes': 5, 'x.poverty': -0.2 }, appeal: { seniors: 2.5, middle: 1.5, workers: 1 }, stake: { seniorsCouncil: 4 } }, [
      level('share', 'Share of the excess refunded', 25, 100, 25, 75, '%'),
      pick('who', 'Who qualifies', [
        { label: 'Homeowners only' },
        { label: 'Homeowners and renters', note: 'Part of every rent is property tax. Renters get a share back.', c: 1.4, e: 1.25, econ: -0.15, add: { appeal: { renters: 1.5 }, stake: { tenants: 2 } } },
        { label: 'Seniors and the disabled only', c: 0.45, e: 0.6, add: { appeal: { seniors: 0.8 } } },
      ]),
      pick('cap', 'Income limit', [
        { label: 'Under $60,000 a year', c: 0.7, e: 0.85, econ: -0.1 },
        { label: 'Under $120,000 a year' },
        { label: 'No limit', note: 'Big houses get big refunds.', c: 1.5, e: 1.1, econ: 0.15, add: { appeal: { affluent: 1 } } },
      ], 1),
    ], { pos: { econ: -0.1 }, purse: true, hint: 'Relief aimed at the people the property tax squeezes, not at everyone.' }),
  designed('s2-eitc', 'taxes', 'State earned income tax credit', 'A refundable credit on top of the federal one, for people who work and earn little.',
    { cost: 22, ind: { safetyNet: 1.2, economy: 0.3 }, m: { 's.lowTaxes': 3, 'x.poverty': -0.6, 's.poverty': 3 }, appeal: { workers: 2.5, young: 0.8 }, stake: { charities: 3, labor: 1 } }, [
      level('match', 'Size', 5, 50, 5, 20, '% of the federal credit'),
      multi('who', 'Who can claim it', [
        { label: 'Working parents', w: 3 },
        { label: 'Workers without children', w: 1, note: 'The federal credit gives them almost nothing.', add: { appeal: { young: 0.6 } } },
        { label: 'Immigrants who file with a tax ID number', w: 0.4, soc: -0.3, add: { appeal: { seniors: -0.4 } } },
      ], [0, 1]),
      pick('paid', 'Paid', [
        { label: 'Once a year, with the refund' },
        { label: 'Monthly, in advance', note: 'Steadier for families, more paperwork for the state.', c: 1.08, e: 1.15 },
      ]),
    ], { pos: { econ: -0.4 }, purse: true }),
  prog('s2-indexBrackets', 'taxes', 'Index the brackets to inflation', 'No more paying a higher rate just because prices went up.',
    { cost: 14, m: { 's.lowTaxes': 3, 's.bizClimate': 1 }, appeal: { middle: 1.5, affluent: 0.5, workers: 0.5 } }, { pos: { econ: 0.3 }, purse: true, hint: 'A tax cut every year, quietly.' }),
  designed('s2-serviceTax', 'taxes', 'Sales tax on services', 'Widen the sales tax to what people now spend most on.',
    { rev: 45, ind: { economy: -0.5 }, m: { 's.lowTaxes': -3, 's.bizClimate': -1.5 }, appeal: { middle: -1, workers: -0.8, business: -1.5 }, stake: { chamber: -3 } }, [
      multi('what', 'What is taxed', [
        { label: 'Haircuts, gyms and dry cleaning', w: 1, add: { appeal: { workers: -0.4 } } },
        { label: 'Repairs and landscaping', w: 1 },
        { label: 'Lawyers, accountants and consultants', w: 1.5, econ: -0.15, add: { appeal: { affluent: -0.5, business: -0.6 }, stake: { chamber: -1.5 } } },
        { label: 'Digital ads and cloud software', w: 1, add: { m: { 's.bizClimate': -1 } } },
      ], [0, 1, 2]),
      pick('trade', 'In exchange', [
        { label: 'Nothing: it is new money' },
        { label: 'A lower sales tax rate', note: 'A wider base and a lower rate, as economists like it.', r: 0.4, econ: 0.25, add: { m: { 's.lowTaxes': 2 }, appeal: { middle: 0.8 } } },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  choice('s2-groceryTax', 'taxes', 'Groceries and the sales tax', 'Whether food at the store is taxed like everything else.', [
    { label: 'Taxed at the full rate', econ: 0.3, rev: 30, m: { 's.lowTaxes': -3, 'x.poverty': 0.2 }, appeal: { workers: -1.5, seniors: -0.8 }, stake: { charities: -2 } },
    { label: 'A reduced rate', econ: 0, rev: 12, m: { 's.lowTaxes': -1 } },
    { label: 'Exempt, with a credit for the poorest', econ: -0.3, cost: 6, m: { 's.lowTaxes': 1, 'x.poverty': -0.2 }, appeal: { workers: 1 }, stake: { charities: 2 } },
  ], 1, { purse: true, hint: 'Food taxes fall hardest on families who spend everything they earn.' }),
  choice('s2-taxLimit', 'taxes', 'Tax and spending limit', 'A cap, written into law, on how fast the state budget may grow.', [
    { label: 'No limit', econ: -0.4 },
    { label: 'Spending grows with prices and people', note: 'A rule lawmakers can suspend with two-thirds.', econ: 0.4, cost: -15, m: { 's.lowTaxes': 3, 'x.credit': 1 }, appeal: { middle: 1, business: 1 } },
    { label: 'Refunds above the cap, voters approve any tax rise', note: 'Taxpayers get checks in good years. Schools and roads fall behind in every year.', econ: 0.9, cost: -40, ind: { schools: -1, roads: -1 }, m: { 's.lowTaxes': 7, 's.towns': -3 }, appeal: { affluent: 1.5, middle: 1.5, young: -1 }, stake: { chamber: 3, teachers: -4, cityWorkers: -3 } },
  ], 0, { purse: true, hint: 'Locks in low taxes, and locks out the next recession’s choices.' }),
  choice('s2-amnesty', 'taxes', 'Tax amnesty', 'Back taxes forgiven of penalties for anyone who pays up now.', [
    { label: 'No amnesty', econ: 0 },
    { label: 'A one-time amnesty', note: 'Money in quickly. People who paid on time feel like fools.', rev: 6, ind: { trust: -0.3 }, m: { 's.lowTaxes': 1 } },
    { label: 'Amnesty, then tougher collection', note: 'Come in now, or face more auditors and double penalties.', rev: 12, cost: 3, m: { 's.lowTaxes': -1, 's.bizClimate': -1 }, appeal: { business: -0.5 } },
  ], 0, { purse: true }),

  // ---------- taxes: business tax climate ----------
  designed('s2-dataCenters', 'taxes', 'Data center tax exemption', 'No sales tax on the servers and equipment of big data centers.',
    { cost: 9, ind: { economy: 0.6 }, m: { 's.bizClimate': 4, 'x.jobs': 0.05, 's.power': -2 }, appeal: { business: 1 }, stake: { chamber: 3, greens: -2, labor: 1 } }, [
      level('years', 'For', 5, 30, 5, 15, ' years'),
      multi('strings', 'Conditions', [
        { label: 'A minimum number of local jobs', w: 1, e: 0.9, add: { appeal: { workers: 0.4 } } },
        { label: 'They pay for their own power lines', w: 1, e: 0.9, add: { m: { 's.power': 2 } } },
        { label: 'Clean power for what they use', w: 1, e: 0.85, add: { m: { 's.cleanEnergy': 2 }, stake: { greens: 2 } } },
      ], [0]),
    ], { pos: { econ: 0.4 }, purse: true, hint: 'A few hundred jobs, and a grid working hard to keep up.' }),
  designed('s2-rdCredit', 'taxes', 'Research and development credit', 'Companies get back part of what they spend on research here.',
    { cost: 14, ind: { economy: 0.8 }, m: { 's.bizClimate': 5, 's.newBiz': 2 }, appeal: { business: 1.5 }, stake: { chamber: 3 } }, [
      level('rate', 'Credit', 2, 15, 1, 8, '% of research spending'),
      pick('refund', 'Startups with no profit yet', [
        { label: 'Get nothing until they profit', c: 0.8, e: 0.85 },
        { label: 'Can sell the credit or get it in cash', note: 'Money when a young company needs it most.', add: { m: { 's.newBiz': 2 } } },
      ], 1),
    ], { pos: { econ: 0.4 }, purse: true }),
  choice('s2-apportion', 'taxes', 'How company profits are counted', 'Which share of a national company’s profit the state taxes.', [
    { label: 'Payroll, property and sales', note: 'The old formula. Builders of plants here pay more.', econ: 0, m: { 's.bizClimate': -1 } },
    { label: 'Sales only', note: 'Rewards companies that build and hire here and sell elsewhere.', econ: 0.4, cost: 8, m: { 's.bizClimate': 4, 'x.jobs': 0.05 }, appeal: { business: 1 }, stake: { chamber: 3 } },
    { label: 'Sales only, with combined reporting', note: 'Closes the trick of booking profits in a subsidiary in another state.', econ: -0.4, rev: 18, m: { 's.bizClimate': -2 }, appeal: { business: -1.5, workers: 0.5 }, stake: { chamber: -4, labor: 2 } },
  ], 0, { purse: true }),
  designed('s2-taxPortal', 'taxes', 'One tax portal, quick refunds', 'Register, file and pay every state tax in one place, with refunds in weeks.',
    { cost: 2, ind: { trust: 0.4, economy: 0.2 }, m: { 's.bizClimate': 4, 's.newBiz': 1 }, appeal: { business: 1, middle: 0.4 }, stake: { chamber: 2 } }, [
      pick('file', 'For households', [
        { label: 'Business filings only', c: 0.6, e: 0.7 },
        { label: 'Free direct filing for households too', note: 'No paid tax preparer needed. Preparers lobby against it.', add: { appeal: { workers: 0.6 } } },
      ], 1),
      AGENCY(),
    ], { pos: { econ: 0.1 } }),
  choice('s2-minTax', 'taxes', 'Minimum tax on small companies', 'A flat yearly fee every company pays to exist, profit or not.', [
    { label: 'None', econ: 0.3, m: { 's.bizClimate': 2, 's.newBiz': 1 }, appeal: { business: 0.5 } },
    { label: '$100 a year', econ: 0, rev: 3 },
    { label: '$800 a year', note: 'Real money, and a reason to register a company elsewhere.', econ: -0.3, rev: 9, m: { 's.bizClimate': -3, 's.newBiz': -2 }, appeal: { business: -1.2 }, stake: { chamber: -2 } },
  ], 1, { purse: true }),

  // =====================================================================
  // SAFETY
  // =====================================================================
  designed('s2-redFlag', 'safety', 'Red flag law', 'A judge may take guns away, for a time, from someone who is a danger to themselves or others.',
    { cost: 1, ind: { safety: 1.2 }, m: { 's.crime': 4, 's.publicHealth': 1 }, appeal: { middle: 0.6, young: 0.8, seniors: -0.3 }, stake: { police: 1 } }, [
      multi('who', 'Who may ask a judge', [
        { label: 'Police', w: 2 },
        { label: 'Family members', w: 1.5 },
        { label: 'Doctors and therapists', w: 0.8, soc: -0.1 },
        { label: 'School principals', w: 0.6, soc: -0.1, add: { stake: { parents: 1 } } },
      ], [0, 1]),
      pick('length', 'An order lasts', [
        { label: 'Two weeks, then a hearing', e: 0.6, h: 0.5 },
        { label: 'Up to a year' },
        { label: 'Up to a year, renewable, with a surrender deadline', e: 1.2, h: 1.4 },
      ], 1),
    ], { pos: { soc: -0.5 }, hint: 'Most of the lives it saves are suicides.' }),
  designed('s2-cvi', 'safety', 'Community violence intervention', 'State grants for outreach workers who talk shooters out of the next shooting.',
    { cost: 6, ind: { safety: 1.6, cohesion: 0.8 }, m: { 's.crime': 6, 's.prisons': 1 }, appeal: { workers: 0.6, young: 0.6 }, stake: { charities: 3, police: -0.5 } }, [
      level('cities', 'Cities funded', 2, 20, 1, 8, ''),
      AGENCY(),
      pick('with', 'Working with', [
        { label: 'Outreach on its own' },
        { label: 'Police focused deterrence', note: 'Call the shooters in: help on offer, and a promise of prosecution.', e: 1.15, soc: 0.2, add: { stake: { police: 2 } } },
      ]),
    ], { pos: { soc: -0.3 } }),
  choice('s2-gunPurchase', 'safety', 'Buying a gun', 'What it takes to buy a handgun in the state.', [
    { label: 'Over the counter', note: 'A federal background check, and you walk out with it.', soc: 0.7, appeal: { seniors: 0.4, young: -0.4 } },
    { label: 'A three-day wait', soc: 0, ind: { safety: 0.4 }, m: { 's.crime': 1 } },
    { label: 'A permit first, then ten days', note: 'Fingerprints and a class before you may buy. Gun owners call it a tax on a right.', soc: -0.8, cost: 1, ind: { safety: 1.2 }, m: { 's.crime': 4 }, appeal: { young: 0.8, middle: 0.4, seniors: -0.6, business: -0.3 } },
  ], 1),
  designed('s2-taskForce', 'safety', 'Trafficking task forces', 'Troopers working with city detectives on the crews behind the worst crime.',
    { cost: 7, ind: { safety: 1.6 }, m: { 's.crime': 5, 's.troopers': 2, 'x.prison': 6 }, appeal: { seniors: 1, middle: 0.8 }, stake: { police: 3 } }, [
      multi('focus', 'Going after', [
        { label: 'Fentanyl trafficking', w: 1.5, add: { m: { 's.publicHealth': 1 } } },
        { label: 'Gangs and illegal guns', w: 1.5 },
        { label: 'Car theft and retail theft rings', w: 1, add: { appeal: { business: 0.6 } } },
        { label: 'Human trafficking', w: 0.7, add: { stake: { charities: 1 } } },
      ], [0, 1]),
      level('agents', 'Agents per million people', 5, 40, 5, 20, ''),
    ], { pos: { soc: 0.4 } }),
  choice('s2-theftLine', 'safety', 'Felony theft line', 'How much you have to steal before it is a felony.', [
    { label: '$500', note: 'Shoplifting a phone is a prison crime.', soc: 0.6, cost: 6, m: { 's.crime': 2, 's.prisons': -3, 'x.prison': 12 }, appeal: { business: 1, young: -0.5 }, stake: { police: 2 } },
    { label: '$1,000', soc: 0 },
    { label: '$2,500', note: 'Fewer felonies, and stores say they have been left to fend for themselves.', soc: -0.6, cost: -4, m: { 's.crime': -2, 's.prisons': 3, 'x.prison': -8 }, appeal: { business: -1, young: 0.4 }, stake: { police: -2 } },
  ], 1),
  designed('s2-victims', 'safety', 'Help for victims of crime', 'Money, advocates and a safe place to go for people who have been hurt.',
    { cost: 4, ind: { safety: 0.6, safetyNet: 0.8, cohesion: 0.4 }, m: { 's.crime': 3, 's.families': 1 }, appeal: { seniors: 0.6, middle: 0.5, young: 0.4 }, stake: { charities: 3, police: 1 } }, [
      multi('what', 'What it pays for', [
        { label: 'Medical bills and lost wages', w: 1.5 },
        { label: 'Counseling', w: 1 },
        { label: 'Domestic violence shelters and moving costs', w: 1.2, add: { m: { 's.homeless': 1 } } },
        { label: 'An advocate in court', w: 0.8 },
      ]),
      pick('who', 'Who qualifies', [
        { label: 'Only if they report to police', c: 0.65, e: 0.75, soc: 0.2 },
        { label: 'Anyone a doctor or advocate vouches for', soc: -0.1 },
      ], 1),
    ]),

  // ---------- safety: prisons ----------
  designed('s2-parole', 'safety', 'Parole and earned time', 'How prisoners earn their way out early, and who decides.',
    { cost: -8, ind: { cohesion: 1, safety: -0.3 }, m: { 's.prisons': 6, 'x.prison': -18 }, appeal: { young: 0.6, seniors: -0.6 }, stake: { charities: 2, police: -2 } }, [
      level('credit', 'Days off the sentence for each month of good conduct and class', 2, 20, 2, 10, ''),
      pick('board', 'The parole board', [
        { label: 'Political appointees', note: 'One bad headline and nobody gets out for a year.', e: 0.7 },
        { label: 'Professionals with a risk score', note: 'Fewer mistakes, and fewer releases for show.', c: 1.2, e: 1.15, add: { ind: { safety: 0.2 } } },
      ], 1),
      multi('excluded', 'Never eligible early', [
        { label: 'Murder and sex crimes', w: 0.6, e: 0.95, soc: 0.2 },
        { label: 'Any violent crime', w: 1, e: 0.7, soc: 0.3 },
      ], [0]),
    ], { pos: { soc: -0.5 }, purse: true }),
  designed('s2-prisonEd', 'safety', 'School behind bars', 'Diplomas, trade certificates and college classes inside prison.',
    { cost: 4, ind: { cohesion: 0.8, safety: 0.4 }, m: { 's.prisons': 6, 'x.prison': -6, 's.workforce': 1 }, appeal: { young: 0.4, seniors: -0.3 }, stake: { teachers: 1, charities: 2 } }, [
      multi('what', 'Classes', [
        { label: 'High school diploma', w: 1 },
        { label: 'Trade certificates: welding, HVAC, commercial driving', w: 1.2, add: { appeal: { business: 0.3 } } },
        { label: 'College degrees', w: 1, soc: -0.2, add: { appeal: { seniors: -0.3 } } },
      ]),
      level('seats', 'Seats per 100 prisoners', 5, 50, 5, 20, ''),
    ], { pos: { soc: -0.3 } }),
  choice('s2-privatePrisons', 'safety', 'Private prisons', 'Whether companies may run prisons for the state.', [
    { label: 'Banned by law', econ: -0.5, cost: 5, m: { 's.prisons': 2 }, stake: { cityWorkers: 3, police: 1 } },
    { label: 'A few contracts, as now', econ: 0 },
    { label: 'Contract out more beds', note: 'Cheaper per bed. The company is paid to keep beds full.', econ: 0.6, cost: -8, m: { 's.prisons': -4, 'x.prison': 6 }, ind: { cohesion: -0.5 }, stake: { cityWorkers: -4, police: -2, charities: -2 } },
  ], 1, { purse: true }),
  designed('s2-solitary', 'safety', 'Limits on solitary confinement', 'How long a prisoner may be kept alone in a cell.',
    { cost: 2, ind: { cohesion: 0.5 }, m: { 's.prisons': 4 }, appeal: { young: 0.5 }, stake: { charities: 2, police: -2 } }, [
      pick('limit', 'Longest stay', [
        { label: '30 days', e: 0.6, h: 0.5 },
        { label: '15 days' },
        { label: '15 days, never for the young or the mentally ill', e: 1.3, h: 1.4 },
      ], 1),
    ], { pos: { soc: -0.4 } }),
  designed('s2-medParole', 'safety', 'Release for the old and dying', 'Prisoners too old or sick to be dangerous finish their sentence at home or in a nursing home.',
    { cost: -5, ind: { cohesion: 0.3 }, m: { 's.prisons': 3, 'x.prison': -5, 's.coverage': -0.5 }, appeal: { seniors: -0.2 }, stake: { charities: 1 } }, [
      level('age', 'Eligible from age', 55, 75, 5, 65, ''),
    ], { pos: { soc: -0.2 }, purse: true }),

  // ---------- safety: state police ----------
  designed('s2-trooperHiring', 'safety', 'Trooper hiring drive', 'More troopers on the road and in the rural counties.',
    { cost: 10, ind: { safety: 1.4, roads: 0.3 }, m: { 's.troopers': 7, 's.crime': 2 }, appeal: { seniors: 1, middle: 0.6 }, stake: { police: 4 } }, [
      level('new', 'New troopers per 100,000 people', 2, 20, 2, 8, ''),
      pick('bonus', 'To recruit them', [
        { label: 'The usual pay', e: 0.8 },
        { label: 'A signing bonus', c: 1.1 },
        { label: 'A bonus and a pension after 20 years', c: 1.3, e: 1.1, add: { stake: { police: 2 }, m: { 'x.pension': -0.5 } } },
      ], 1),
      pick('bar', 'Academy standards', [
        { label: 'Lowered to fill classes', note: 'More recruits, and more complaints later.', e: 1.1, add: { ind: { trust: -0.6 } } },
        { label: 'As they are' },
        { label: 'Raised: longer training, de-escalation', c: 1.15, add: { ind: { trust: 0.5 } } },
      ], 1),
    ], { pos: { soc: 0.4 } }),
  designed('s2-bodyCams', 'safety', 'Body cameras for state police', 'Every trooper and prison officer on camera.',
    { cost: 2, ind: { trust: 0.8 }, m: { 's.troopers': 3, 's.openness': 1 }, appeal: { young: 0.8 }, stake: { police: -1 } }, [
      pick('release', 'Footage released', [
        { label: 'Only by court order', e: 0.6, h: 0.3, soc: 0.2 },
        { label: 'Within 45 days of a serious incident' },
        { label: 'Within 10 days, by law', e: 1.2, h: 1.6, soc: -0.2 },
      ], 1),
    ], { pos: { soc: -0.2 } }),
  designed('s2-decertify', 'safety', 'Police licensing board', 'A state board that can take the badge away from any officer, in any town.',
    { cost: 1, ind: { trust: 1.2 }, m: { 's.troopers': 4 }, appeal: { young: 1, workers: 0.4 }, stake: { police: -3 } }, [
      ENFORCE('How hard it looks'),
      pick('seats', 'Who sits on it', [
        { label: 'Mostly police chiefs', e: 0.6, h: 0.3 },
        { label: 'Police and the public, half and half' },
        { label: 'Mostly the public', e: 1.2, h: 1.6, soc: -0.2 },
      ], 1),
    ], { pos: { soc: -0.4 } }),
  designed('s2-highwayPatrol', 'safety', 'Highway safety enforcement', 'Speeding and drunk driving on the state’s roads.',
    { cost: 3, rev: 2, ind: { safety: 0.8, roads: 0.5 }, m: { 's.troopers': 4, 's.highways': 1 }, appeal: { seniors: 0.6, young: -0.5 }, stake: { police: 1 } }, [
      pick('how', 'How', [
        { label: 'More patrols' },
        { label: 'Speed cameras in work zones and corridors', note: 'Cheap, constant, and drivers hate them.', c: 0.4, r: 3, e: 1.1, h: 1.6, add: { stake: { police: -1 } } },
        { label: 'Sobriety checkpoints on weekends', e: 0.9, soc: 0.2 },
      ]),
    ]),
  choice('s2-crimeLabIndependence', 'safety', 'Who runs the crime lab', 'Whether the lab answers to the state police or stands apart.', [
    { label: 'The state police', econ: 0, stake: { police: 1 } },
    { label: 'An independent forensic agency', note: 'Fewer convictions undone on appeal, and the police lose control of the backlog.', cost: 2, ind: { trust: 0.6 }, m: { 's.troopers': 3, 's.prisons': 1 }, stake: { police: -2 } },
  ], 0),

  // =====================================================================
  // HEALTH
  // =====================================================================
  designed('s2-continuous', 'health', 'Medicaid continuous coverage', 'Once enrolled, people stay covered without re-proving their income every few months.',
    { cost: 18, ind: { health: 1.2, safetyNet: 0.6 }, m: { 's.coverage': 6, 'x.uninsured': -0.6 }, appeal: { workers: 1.2, young: 0.6 }, stake: { hospital: 2, charities: 1 } }, [
      level('months', 'Covered for at least', 6, 36, 6, 12, ' months'),
      multi('who', 'Who', [
        { label: 'Children under six', w: 1 },
        { label: 'New mothers, for a year after birth', w: 0.6, add: { m: { 's.families': 1 } } },
        { label: 'Adults', w: 2 },
      ]),
    ], { pos: { econ: -0.4 } }),
  choice('s2-medicaidRules', 'health', 'Medicaid strings', 'What adults on Medicaid must do to keep it.', [
    { label: 'Nothing beyond income', econ: -0.3 },
    { label: 'Small premiums', note: 'A few dollars a month. Some stop paying and lose coverage.', econ: 0.4, cost: -6, m: { 's.coverage': -3, 'x.uninsured': 0.3 }, appeal: { workers: -0.6 } },
    { label: 'Work reporting for able-bodied adults', note: 'Many who work lose coverage over paperwork.', econ: 0.8, cost: -18, ind: { health: -1 }, m: { 's.coverage': -7, 'x.uninsured': 0.8 }, appeal: { business: 0.6, seniors: 0.5, workers: -1.5 }, stake: { hospital: -4, charities: -3 } },
  ], 0, { purse: true }),
  designed('s2-publicOption', 'health', 'State public option', 'A state-designed plan on the insurance exchange, with prices set by law.',
    { cost: 12, ind: { health: 1.4 }, m: { 's.coverage': 6, 'x.uninsured': -0.6 }, appeal: { workers: 1.2, middle: 1, young: 0.8 }, stake: { hospital: -4 } }, [
      pick('rates', 'What it pays hospitals', [
        { label: 'Market rates', note: 'Hospitals shrug. Premiums barely move.', e: 0.4, h: 0.2 },
        { label: 'Medicare plus 60%' },
        { label: 'Medicare plus 30%', note: 'Cheap premiums, and rural hospitals say it will close them.', e: 1.35, h: 1.7, add: { m: { 's.ruralCare': -2 } } },
      ], 1),
      pick('who', 'Run by', [
        { label: 'Private insurers under contract', econ: 0.2 },
        { label: 'The state', c: 1.2, econ: -0.3, add: { stake: { cityWorkers: 1 } } },
      ]),
    ], { pos: { econ: -0.6 } }),
  designed('s2-drugBoard', 'health', 'Drug affordability board', 'A board that reviews the costliest drugs and can cap what anyone in the state pays.',
    { cost: 1, ind: { health: 0.8 }, m: { 's.coverage': 4 }, appeal: { seniors: 1.5, workers: 0.8 }, stake: { hospital: -3, seniorsCouncil: 3 } }, [
      pick('power', 'Its power', [
        { label: 'Reports only', e: 0.3, h: 0.2 },
        { label: 'Payment limits on a few drugs' },
        { label: 'Payment limits on many', e: 1.5, h: 1.8 },
      ], 1),
    ], { pos: { econ: -0.4 } }),
  designed('s2-medicalDebt', 'health', 'Medical debt protections', 'Limits on what hospitals and collectors may do to people who cannot pay.',
    { cost: 2, ind: { safetyNet: 0.6 }, m: { 's.coverage': 3, 'x.poverty': -0.1 }, appeal: { workers: 1, middle: 0.6 }, stake: { hospital: -2, charities: 1 } }, [
      multi('what', 'Rules', [
        { label: 'No liens on homes, no wage garnishment', w: 1 },
        { label: 'Off credit reports', w: 1 },
        { label: 'Charity care required below 300% of poverty', w: 1.5, add: { stake: { hospital: -1 } } },
        { label: 'The state buys and forgives old debt', w: 1, c: 3 },
      ], [0, 1]),
    ], { pos: { econ: -0.3 } }),
  prog('s2-kidsCover', 'health', 'Cover every child', 'Health coverage for every child in the state, whatever their parents’ papers.',
    { cost: 5, ind: { health: 0.8 }, m: { 's.coverage': 3, 'x.uninsured': -0.3 }, appeal: { young: 0.6, seniors: -0.6 }, stake: { hospital: 1, charities: 2 } }, { pos: { soc: -0.6, econ: -0.3 } }),

  // ---------- health: rural hospitals ----------
  designed('s2-ruralHospitals', 'health', 'Rural hospital rescue', 'Keeping emergency rooms open in counties that could lose theirs.',
    { cost: 14, ind: { health: 1.4, economy: 0.3 }, m: { 's.ruralCare': 9, 's.rural': 2 }, appeal: { seniors: 1.2 }, stake: { hospital: 3, farm: 2 } }, [
      pick('how', 'How', [
        { label: 'Grants to keep the doors open', note: 'Fast, and it buys a year at a time.' },
        { label: 'A fixed yearly budget per hospital', note: 'Paid the same whether beds are full or not, so they can plan.', c: 1.1, e: 1.2, econ: -0.1 },
        { label: 'Convert to emergency-only hospitals', note: 'The beds close, the emergency room stays.', c: 0.5, e: 0.7, add: { appeal: { seniors: -0.6 } } },
      ]),
      level('count', 'Hospitals helped', 2, 20, 1, 8, ''),
    ]),
  designed('s2-scope', 'health', 'Let more professionals treat', 'Wider scope of practice for nurses, pharmacists and others where doctors are scarce.',
    { ind: { health: 0.8 }, m: { 's.ruralCare': 6, 's.coverage': 1 }, appeal: { workers: 0.4, seniors: 0.3 }, stake: { hospital: 1 } }, [
      multi('who', 'Who may do more', [
        { label: 'Nurse practitioners may practice on their own', w: 1.5 },
        { label: 'Pharmacists may prescribe birth control and test for flu', w: 1, soc: -0.1 },
        { label: 'Dental therapists may fill teeth', w: 0.8 },
        { label: 'Paramedics may treat at home', w: 0.7 },
      ], [0, 1]),
    ], { pos: { econ: 0.2 }, hint: 'Doctors’ societies say it lowers the standard of care.' }),
  choice('s2-con', 'health', 'Certificate of need', 'Whether a hospital or clinic needs state permission to open or expand.', [
    { label: 'Strict', note: 'Protects existing hospitals’ business, including rural ones.', econ: -0.4, m: { 's.ruralCare': 3, 's.coverage': -1 }, stake: { hospital: 4 } },
    { label: 'Only for hospitals and nursing homes', econ: 0 },
    { label: 'Repealed', note: 'Competition in the suburbs. Rural hospitals lose their paying patients to new clinics.', econ: 0.6, m: { 's.ruralCare': -3, 's.coverage': 2, 's.newBiz': 1 }, appeal: { business: 0.6 }, stake: { hospital: -5 } },
  ], 1),
  designed('s2-loanRepay', 'health', 'Pay off loans for rural service', 'The state pays down student loans for health workers who serve where few will.',
    { cost: 4, ind: { health: 0.8 }, m: { 's.ruralCare': 7 }, appeal: { young: 0.6, seniors: 0.4 }, stake: { hospital: 2, farm: 1 } }, [
      level('amount', 'Paid per year of service', 10, 60, 10, 30, '$k'),
      multi('who', 'Professions', [
        { label: 'Doctors', w: 1.5 },
        { label: 'Nurses', w: 1.2 },
        { label: 'Dentists', w: 0.6 },
        { label: 'Counselors and psychiatrists', w: 0.8, add: { m: { 's.publicHealth': 1 } } },
      ]),
    ]),
  designed('s2-ems', 'health', 'Rural ambulances', 'Making emergency medical service a duty every county must provide.',
    { cost: 6, ind: { health: 1, safety: 0.3 }, m: { 's.ruralCare': 6 }, appeal: { seniors: 1 }, stake: { farm: 2 } }, [
      pick('pay', 'Paid by', [
        { label: 'State grants' },
        { label: 'A county levy the state requires', c: 0.4, h: 1.4, add: { m: { 's.towns': -2 } } },
        { label: 'Higher Medicaid rates for ambulance runs', c: 0.8, e: 0.9, add: { stake: { hospital: 1 } } },
      ]),
      pick('minutes', 'Target response time', [
        { label: '30 minutes', c: 0.7, e: 0.7 },
        { label: '20 minutes' },
        { label: '12 minutes, with paid crews not volunteers', c: 1.6, e: 1.3, add: { stake: { labor: 1 } } },
      ], 1),
    ]),
  prog('s2-ruralResidency', 'health', 'Train doctors in small towns', 'State-paid residency slots in rural hospitals, where doctors tend to stay.',
    { cost: 3, ind: { health: 0.5 }, m: { 's.ruralCare': 4, 's.university': 1 }, stake: { hospital: 2 } }),

  // ---------- health: public health ----------
  designed('s2-opioidMoney', 'health', 'The opioid settlement money', 'Hundreds of millions from the drug companies. Where it goes.',
    { cost: 3, ind: { health: 1, safety: 0.4 }, m: { 's.publicHealth': 6 }, appeal: { seniors: 0.3 }, stake: { charities: 2 } }, [
      multi('what', 'Spent on', [
        { label: 'Naloxone everywhere', w: 0.6 },
        { label: 'Treatment beds and medication', w: 1.5, add: { stake: { hospital: 1 } } },
        { label: 'Prevention in schools', w: 0.8, add: { stake: { parents: 1 } } },
        { label: 'Syringe services and test strips', w: 0.6, soc: -0.3, add: { appeal: { seniors: -0.4 } } },
      ], [0, 1, 2]),
      pick('who', 'Decided by', [
        { label: 'The state health department' },
        { label: 'Split with counties', c: 1, e: 0.9, add: { m: { 's.towns': 1 } } },
        { label: 'Plugged into the general budget', note: 'Fills a hole, and families of the dead notice.', e: 0.2, add: { ind: { trust: -1 } } },
      ]),
    ]),
  designed('s2-crisis', 'health', 'Crisis line and mobile teams', 'Call 988 and a counselor answers; a team comes if needed, not the police.',
    { cost: 5, ind: { health: 1, safety: 0.5 }, m: { 's.publicHealth': 5, 's.troopers': 1 }, appeal: { young: 0.6, middle: 0.4 }, stake: { charities: 2, police: 1 } }, [
      level('teams', 'Teams per 100,000 people', 0.5, 4, 0.5, 1.5, ''),
      AGENCY(),
      pick('paid', 'Paid for by', [{ label: 'The general fund' }, { label: 'A fee on phone lines', c: 0.2, econ: 0.1, add: { appeal: { middle: -0.3 } } }]),
    ]),
  choice('s2-vaccines', 'health', 'School vaccine exemptions', 'Who may send a child to school unvaccinated.', [
    { label: 'Medical reasons only', soc: -0.6, m: { 's.publicHealth': 4 }, appeal: { middle: 0.3, young: 0.2, seniors: 0.3 }, stake: { hospital: 1, parents: -1 } },
    { label: 'Religious reasons too', soc: 0.2 },
    { label: 'Any personal belief', note: 'Parents decide. Measles comes back in pockets.', soc: 0.7, m: { 's.publicHealth': -4 }, appeal: { middle: -0.2 }, stake: { parents: 1, hospital: -1 } },
  ], 1),
  designed('s2-tobacco', 'health', 'Tobacco and vape tax', 'A tax per pack and per pod.',
    { rev: 14, ind: { health: 1 }, m: { 's.publicHealth': 4 }, appeal: { workers: -0.8, young: -0.4 }, stake: { hospital: 1 } }, [
      level('rate', 'Per pack', 0.5, 4, 0.25, 2, '$'),
      multi('what', 'Taxed', [{ label: 'Cigarettes', w: 2 }, { label: 'Vapes', w: 1, add: { appeal: { young: -0.4 } } }, { label: 'Cigars and chew', w: 0.5 }]),
      pick('use', 'The money goes to', [
        { label: 'The general budget' },
        { label: 'Quit programs and prevention', r: 0.6, e: 1.25 },
      ]),
    ], { purse: true }),
  designed('s2-healthDepts', 'health', 'County health departments', 'State money for inspections, outbreaks, testing and clinics in every county.',
    { cost: 6, ind: { health: 1, environment: 0.3 }, m: { 's.publicHealth': 6, 's.towns': 1 }, appeal: { seniors: 0.4 }, stake: { hospital: 1 } }, [
      pick('formula', 'Split', [
        { label: 'Per person' },
        { label: 'By need: poverty, distance, disease', e: 1.1, econ: -0.1, add: { m: { 's.ruralCare': 1 } } },
      ]),
      level('amount', 'Per resident', 2, 12, 1, 6, '$'),
    ]),

  // =====================================================================
  // SOCIAL: poverty
  // =====================================================================
  designed('s2-tanf', 'social', 'Cash assistance', 'Monthly cash for the poorest families with children.',
    { cost: 16, ind: { safetyNet: 1.6 }, m: { 's.poverty': 6, 'x.poverty': -0.5 }, appeal: { workers: 0.8, middle: -0.3, business: -0.3 }, stake: { charities: 3 } }, [
      level('benefit', 'For a family of three, a month', 200, 1000, 50, 500, '$'),
      pick('limit', 'Time limit', [
        { label: '24 months', c: 0.7, e: 0.7, econ: 0.3 },
        { label: '60 months' },
        { label: 'None for families with young children', c: 1.2, e: 1.15, econ: -0.2 },
      ], 1),
      pick('sanctions', 'Miss an appointment', [
        { label: 'The whole check is cut', e: 0.8, econ: 0.3, add: { appeal: { seniors: 0.3 } } },
        { label: 'The parent’s share is cut' },
        { label: 'A caseworker calls first', c: 1.1, e: 1.1, econ: -0.15 },
      ], 1),
    ], { pos: { econ: -0.4 } }),
  choice('s2-snapRules', 'social', 'Food stamp rules', 'How hard it is to get food aid in the state.', [
    { label: 'Asset tests and drug tests', note: 'Fewer people on the rolls, and longer lines at the food bank.', econ: 0.7, cost: -3, ind: { safetyNet: -1.2 }, m: { 's.poverty': -4, 'x.poverty': 0.4 }, appeal: { seniors: 0.4, business: 0.3, workers: -0.8 }, stake: { charities: -3, farm: -1 } },
    { label: 'The federal defaults', econ: 0 },
    { label: 'Broad eligibility, signed up automatically', note: 'Federal money in grocery stores. The state pays for the clerks.', econ: -0.5, cost: 3, ind: { safetyNet: 1.2 }, m: { 's.poverty': 4, 'x.poverty': -0.4, 's.rural': 1 }, appeal: { workers: 0.8 }, stake: { charities: 3, farm: 1 } },
  ], 1),
  designed('s2-babyBonds', 'social', 'Baby bonds', 'A trust fund at birth for every child born poor, theirs at eighteen for school, a home or a business.',
    { cost: 8, ind: { safetyNet: 0.6 }, m: { 's.poverty': 4, 's.families': 1 }, appeal: { young: 0.8, workers: 0.6, seniors: -0.3 }, stake: { charities: 2 } }, [
      level('seed', 'Deposit at birth', 1000, 5000, 500, 3000, '$'),
      pick('who', 'For', [
        { label: 'Children on Medicaid' },
        { label: 'Every child', c: 2.2, e: 1.1, econ: 0.1, add: { appeal: { middle: 0.8 } } },
      ]),
    ], { pos: { econ: -0.3 }, hint: 'Little now. Real money for a generation of eighteen-year-olds.' }),
  designed('s2-shutoffs', 'social', 'No shutoffs in winter', 'Utilities may not cut the heat in the cold months, and the state helps with the bill.',
    { cost: 4, ind: { safetyNet: 0.8, health: 0.3 }, m: { 's.poverty': 3, 's.power': -1 }, appeal: { seniors: 1, workers: 0.8 }, stake: { charities: 2, seniorsCouncil: 2 } }, [
      pick('when', 'Protected', [
        { label: 'Coldest months only', e: 0.7, c: 0.7 },
        { label: 'November to April' },
        { label: 'Also in heat waves', c: 1.2, e: 1.15 },
      ], 1),
      level('help', 'Bill help per household', 100, 1000, 100, 400, '$'),
    ]),
  designed('s2-cliff', 'social', 'Smooth the benefits cliff', 'A raise should never leave a family worse off. Benefits fade slowly as pay rises.',
    { cost: 7, ind: { safetyNet: 0.6, economy: 0.4 }, m: { 's.poverty': 4, 's.wages': 1, 'x.jobs': 0.03 }, appeal: { workers: 1.2, business: 0.3 }, stake: { charities: 1, chamber: 1 } }, [
      multi('what', 'For', [
        { label: 'Child care help', w: 1.5, add: { m: { 's.families': 1 } } },
        { label: 'Health coverage', w: 1.5 },
        { label: 'Housing help', w: 1 },
      ]),
    ], { pos: { econ: 0.1 } }),
  designed('s2-guaranteedIncome', 'social', 'Guaranteed income pilot', 'A monthly payment, no strings attached, for a group of families, to see what happens.',
    { cost: 6, ind: { safetyNet: 0.8, cohesion: 0.2 }, m: { 's.poverty': 4 }, appeal: { young: 0.8, workers: 0.4, seniors: -0.6, business: -0.5 }, stake: { charities: 2 } }, [
      level('amount', 'A month', 200, 1000, 100, 500, '$'),
      pick('who', 'Who gets it', [
        { label: 'Young people leaving foster care', c: 0.4, e: 0.7 },
        { label: 'New mothers in poverty' },
        { label: 'Poor families across the state, by lottery', c: 2, e: 1.4, econ: -0.2 },
      ], 1),
    ], { pos: { econ: -0.6 } }),

  // ---------- social: wages ----------
  designed('s2-licensing', 'social', 'Occupational licensing reform', 'Fewer permission slips to work: braiding hair, selling caskets, moving here with a license from elsewhere.',
    { ind: { economy: 0.6 }, m: { 's.wages': 4, 's.newBiz': 2, 'x.movers': 0.2 }, appeal: { workers: 0.8, young: 0.6, business: 0.6 } }, [
      multi('what', 'Changes', [
        { label: 'Accept licenses from other states', w: 1.2 },
        { label: 'Cut training hours for barbers, cosmetologists and the like', w: 1 },
        { label: 'A record no longer bars a license, unless it bears on the job', w: 0.8, soc: -0.2, add: { m: { 's.prisons': 1 } } },
        { label: 'Every board must justify itself every five years', w: 0.6, econ: 0.1 },
      ], [0, 1]),
    ], { pos: { econ: 0.4 }, hint: 'The boards and the trades they protect will come to testify.' }),
  designed('s2-wageTheft', 'social', 'Wage theft enforcement', 'Investigators to recover unpaid wages and overtime.',
    { cost: 2, rev: 1, ind: { safetyNet: 0.6 }, m: { 's.wages': 5 }, appeal: { workers: 1.5, business: -0.6 }, stake: { labor: 3, chamber: -2 } }, [
      level('staff', 'Investigators per million workers', 5, 40, 5, 15, ''),
      pick('penalty', 'Penalties', [
        { label: 'Back pay only', e: 0.6, h: 0.5 },
        { label: 'Back pay plus double damages' },
        { label: 'A crime, and the business can lose its license', e: 1.25, h: 1.6, econ: -0.15 },
      ], 1),
    ], { pos: { econ: -0.4 } }),
  choice('s2-workersComp', 'social', 'Workers’ compensation', 'What an injured worker is paid, and what employers pay in premiums.', [
    { label: 'Lean', note: 'Lower premiums. Injured workers fall back on family and Medicaid.', econ: 0.6, ind: { economy: 0.4, safetyNet: -0.8 }, m: { 's.wages': -3, 's.bizClimate': 2 }, appeal: { business: 1, workers: -1 }, stake: { chamber: 3, labor: -3 } },
    { label: 'Standard', econ: 0 },
    { label: 'Generous', econ: -0.6, ind: { economy: -0.4, safetyNet: 0.8 }, m: { 's.wages': 3, 's.bizClimate': -2 }, appeal: { business: -1, workers: 1 }, stake: { chamber: -3, labor: 3 } },
  ], 1),
  choice('s2-publicBargaining', 'social', 'Bargaining for public workers', 'Whether teachers, nurses and clerks on the public payroll may bargain as a union.', [
    { label: 'Wages only, and dues must be opted into each year', note: 'Budgets get easier. The unions shrink.', econ: 0.9, cost: -15, m: { 's.wages': -4, 'x.pension': 1 }, ind: { trust: -0.4 }, appeal: { business: 1.5, workers: -1.5 }, stake: { cityWorkers: -6, teachers: -5, police: -1, chamber: 3 } },
    { label: 'Full bargaining', econ: 0 },
    { label: 'Full bargaining, and arbitration if talks fail', econ: -0.6, cost: 10, m: { 's.wages': 3 }, appeal: { workers: 0.8, business: -0.6 }, stake: { cityWorkers: 4, teachers: 3, labor: 2 } },
  ], 1, { purse: true }),
  designed('s2-scheduling', 'social', 'Fair scheduling', 'Big employers post shifts two weeks ahead, and pay extra for last-minute changes.',
    { ind: { safetyNet: 0.5, economy: -0.2 }, m: { 's.wages': 3, 's.families': 2 }, appeal: { workers: 1.2, young: 0.6, business: -1 }, stake: { labor: 3, chamber: -3 } }, [
      level('size', 'Applies to firms with more than', 50, 500, 50, 100, ' employees'),
    ], { pos: { econ: -0.4 } }),

  // ---------- social: families ----------
  designed('s2-sickDays', 'social', 'Paid sick days', 'Every worker earns paid days off to be sick or care for a sick child.',
    { ind: { safetyNet: 1, health: 0.4, economy: -0.3 }, m: { 's.families': 5, 's.publicHealth': 1 }, appeal: { workers: 1.8, young: 0.8, business: -1.2 }, stake: { labor: 3, chamber: -3 } }, [
      level('days', 'Days a year', 3, 10, 1, 5, ''),
      pick('small', 'Small businesses', [
        { label: 'Exempt under 15 workers', e: 0.75, h: 0.5 },
        { label: 'Unpaid days only, under 15 workers', e: 0.9, h: 0.8 },
        { label: 'Covered like everyone' },
      ], 1),
    ], { pos: { econ: -0.5 } }),
  designed('s2-childcareSystem', 'social', 'Child care on a sliding scale', 'No family pays more than a set share of its income for licensed child care.',
    { cost: 50, ind: { safetyNet: 1.6, economy: 0.8 }, m: { 's.families': 9, 'x.jobs': 0.05 }, appeal: { young: 2, middle: 1.2, workers: 1.2, seniors: -0.4 }, stake: { parents: 3, chamber: 1 } }, [
      pick('who', 'Who qualifies', [
        { label: 'Up to twice the poverty line', c: 0.4, e: 0.55 },
        { label: 'Up to the median income' },
        { label: 'Everyone, capped at 7% of income', c: 1.6, e: 1.3, econ: -0.2, add: { appeal: { affluent: 0.6 } } },
      ], 1),
      pick('pay', 'Pay for child care workers', [
        { label: 'As the market pays', e: 0.85 },
        { label: 'A state wage floor for teachers of the very young', c: 1.2, e: 1.1, add: { stake: { labor: 1 } } },
      ], 1),
    ], { pos: { econ: -0.5 }, purse: true }),
  designed('s2-caregivers', 'social', 'Family caregiver credit', 'A tax credit and a few paid days of respite for people caring for an aging parent.',
    { cost: 6, ind: { safetyNet: 0.6 }, m: { 's.families': 4 }, appeal: { middle: 1, seniors: 1.2 }, stake: { seniorsCouncil: 3 } }, [
      level('credit', 'Credit', 250, 2000, 250, 1000, '$'),
      pick('respite', 'Respite care', [{ label: 'None', c: 0.7, e: 0.8 }, { label: 'A week a year' }]),
    ], { pos: { econ: -0.1 } }),
  designed('s2-foster', 'social', 'Child welfare and foster care', 'Caseworkers, foster families, and help to keep children safely at home.',
    { cost: 7, ind: { safetyNet: 1, cohesion: 0.3 }, m: { 's.families': 5 }, appeal: { middle: 0.4 }, stake: { charities: 2, cityWorkers: 1 } }, [
      pick('cases', 'Caseload per worker', [
        { label: '25 families', c: 0.6, e: 0.6 },
        { label: '18 families' },
        { label: '12 families', note: 'Time to actually visit. Many more caseworkers to hire.', c: 1.5, e: 1.3 },
      ], 1),
      pick('first', 'First choice for a removed child', [
        { label: 'A licensed foster home' },
        { label: 'Grandparents and other kin, paid like foster parents', e: 1.15, add: { appeal: { seniors: 0.3 } } },
      ], 1),
    ]),

  // =====================================================================
  // HOUSING: affordability
  // =====================================================================
  designed('s2-tenantLaw', 'housing', 'Tenant protections', 'State law on what landlords may do to renters.',
    { ind: { safetyNet: 0.8, cohesion: 0.3 }, set: { homeless: -0.3 }, m: { 's.affordability': 5, 's.supply': -1 }, appeal: { renters: 2, owners: -0.6, business: -0.6 }, stake: { tenants: 5, builders: -3 } }, [
      multi('rules', 'Rules', [
        { label: 'Eviction only for a just cause', w: 1.2 },
        { label: 'Rent rises capped at inflation plus 5%', w: 1.5, econ: -0.2, add: { set: { rentCap: 0.3 }, m: { 's.supply': -1 } } },
        { label: 'Ninety days’ notice of a big rise', w: 0.6 },
        { label: 'No refusing tenants for paying with a voucher', w: 0.7 },
        { label: 'No junk fees', w: 0.5 },
      ], [0, 2, 3, 4]),
    ], { pos: { econ: -0.5 } }),
  designed('s2-lihtc', 'housing', 'State housing tax credit', 'A state credit stacked on the federal one, so more affordable buildings pencil out.',
    { cost: 12, set: { build: 0.2 }, m: { 's.affordability': 5, 's.supply': 3 }, appeal: { renters: 1, young: 0.6 }, stake: { builders: 3, tenants: 2 } }, [
      level('amount', 'Credits per resident a year', 4, 24, 2, 12, '$'),
      pick('who', 'Homes for', [
        { label: 'Low-income families' },
        { label: 'Seniors first', add: { appeal: { seniors: 0.8 } } },
        { label: 'Teachers, nurses and police too', note: 'Spread thinner, popular in the suburbs.', e: 0.9, econ: 0.1, add: { appeal: { middle: 0.6 } } },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  designed('s2-manufactured', 'housing', 'Manufactured homes', 'The cheapest new homes there are, and the rules that keep them out.',
    { set: { build: 0.2 }, m: { 's.affordability': 4, 's.supply': 2 }, appeal: { workers: 0.8, owners: -0.4 }, stake: { builders: 1, tenants: 1 } }, [
      multi('rules', 'Rules', [
        { label: 'Allowed in every residential zone', w: 1.2, add: { appeal: { owners: -0.3 } } },
        { label: 'Park residents may buy the park first when it is sold', w: 1, add: { stake: { tenants: 2 } } },
        { label: 'Lot rents capped', w: 0.8, econ: -0.2 },
        { label: 'Loans for park repairs and replacing old units', w: 0.8, c: 1, add: { cost: 3 } },
      ], [0, 1]),
    ]),
  designed('s2-rentVouchers', 'housing', 'State rental vouchers', 'The state pays the rent above a share of income, for families the federal program cannot reach.',
    { cost: 22, ind: { safetyNet: 1.2 }, set: { homeless: -0.5, demand: 0.05 }, m: { 's.affordability': 6, 's.homeless': 2 }, appeal: { renters: 1.5, workers: 0.8 }, stake: { tenants: 3, charities: 2 } }, [
      level('households', 'Households per 1,000 people', 2, 20, 2, 8, ''),
      pick('share', 'Tenant pays', [
        { label: '30% of income' },
        { label: '40% of income', c: 0.75, e: 0.85, econ: 0.15 },
      ]),
      pick('first', 'First in line', [
        { label: 'Families with children' },
        { label: 'Seniors', add: { appeal: { seniors: 0.6 } } },
        { label: 'People leaving shelters', e: 1.1, add: { m: { 's.homeless': 2 } } },
      ]),
    ], { pos: { econ: -0.5 } }),
  prog('s2-realEstateTransfer', 'housing', 'Mansion tax for housing', 'A transfer tax on home sales above $2 million, every dollar for affordable homes.',
    { rev: 10, cost: 10, m: { 's.affordability': 4, 's.supply': 1 }, appeal: { affluent: -1.5, renters: 0.8 }, stake: { builders: -1, tenants: 2, patron: -2 } }, { pos: { econ: -0.5 }, purse: true }),

  // ---------- housing: supply ----------
  designed('s2-byRight', 'housing', 'Homes allowed by right', 'State law on what may be built on any lot, whatever the town board says.',
    { set: { build: 0.7 }, m: { 's.supply': 10, 's.affordability': 2, 'x.movers': 0.3 }, appeal: { owners: -2, renters: 2, young: 1.5 }, stake: { builders: 5, tenants: 1 } }, [
      multi('what', 'Allowed', [
        { label: 'Duplexes on any house lot', w: 1, add: { appeal: { owners: -0.4 } } },
        { label: 'Fourplexes near transit and downtowns', w: 1.2 },
        { label: 'Apartments on commercial strips and old malls', w: 1.5, add: { appeal: { business: 0.4 } } },
        { label: 'No parking minimums', w: 0.6 },
        { label: 'Lots as small as 1,500 square feet', w: 0.8 },
      ], [1, 2, 3]),
    ], { pos: { econ: 0.3, soc: -0.2 }, hint: 'The suburbs will call it the end of local control. They are right.' }),
  designed('s2-adu', 'housing', 'Backyard cottages law', 'Every homeowner may add a small second home on their lot.',
    { set: { build: 0.2 }, m: { 's.supply': 5, 's.affordability': 1 }, appeal: { owners: 0.4, renters: 0.6, young: 0.6, seniors: 0.3 }, stake: { builders: 2 } }, [
      multi('rules', 'Towns may not require', [
        { label: 'That the owner live on site', w: 1 },
        { label: 'Extra parking', w: 1 },
        { label: 'Impact fees on small units', w: 0.6, add: { m: { 's.towns': -0.5 } } },
      ]),
      pick('loans', 'Building loans', [{ label: 'None' }, { label: 'Low-interest loans if the unit rents affordably', add: { cost: 2, m: { 's.affordability': 1 } } }]),
    ], { pos: { econ: 0.2 } }),
  choice('s2-builderRemedy', 'housing', 'Towns that miss their housing target', 'What happens to a town that refuses to allow its share of homes.', [
    { label: 'Nothing', econ: 0.2, appeal: { owners: 0.5 } },
    { label: 'It loses some state grants', econ: 0, m: { 's.supply': 3, 's.towns': -1 }, appeal: { owners: -0.4 }, stake: { builders: 2 } },
    { label: 'Builder’s remedy: builders may ignore its zoning', note: 'Any project with affordable homes goes ahead. Town boards are apoplectic.', econ: 0.1, soc: -0.2, set: { build: 0.4 }, m: { 's.supply': 8, 's.towns': -2 }, appeal: { owners: -1.5, renters: 1.2 }, stake: { builders: 5 } },
  ], 0),
  designed('s2-shotClock', 'housing', 'Permit shot clock', 'Towns must decide on housing permits within a deadline.',
    { cost: 1, set: { build: 0.25 }, m: { 's.supply': 5 }, appeal: { young: 0.5, business: 0.6, owners: -0.3 }, stake: { builders: 4 } }, [
      pick('days', 'Deadline', [
        { label: '180 days', e: 0.6, h: 0.5 },
        { label: '90 days' },
        { label: '60 days', e: 1.25, h: 1.4 },
      ], 1),
      pick('miss', 'If the town misses it', [
        { label: 'Fees are refunded', e: 0.6 },
        { label: 'The permit is deemed approved', add: { m: { 's.towns': -1 } } },
      ], 1),
    ], { pos: { econ: 0.3 } }),
  choice('s2-envReview', 'housing', 'Environmental review of housing', 'Whether new homes must go through a full environmental study.', [
    { label: 'Every project, as now', econ: -0.3, stake: { greens: 2 } },
    { label: 'Homes on already built land are exempt', econ: 0.2, set: { build: 0.25 }, m: { 's.supply': 5 }, stake: { builders: 3, greens: -1 } },
    { label: 'All housing is exempt', note: 'Fast, and a few bad projects slip through.', econ: 0.5, set: { build: 0.4 }, m: { 's.supply': 7, 's.water': -1 }, stake: { builders: 5, greens: -4 } },
  ], 0),
  designed('s2-stateLand', 'housing', 'Homes on state land', 'Surplus state land, from old armories to highway lots, offered to builders of homes.',
    { cost: 2, set: { build: 0.2 }, m: { 's.supply': 4, 's.affordability': 2 }, appeal: { young: 0.4, renters: 0.4 }, stake: { builders: 3 } }, [
      pick('terms', 'On what terms', [
        { label: 'Sold at market price', note: 'Money for the state, homes at market rents.', c: -1, e: 0.8, econ: 0.3, add: { rev: 3 } },
        { label: 'Leased cheaply for mixed-income homes' },
        { label: 'Given free for all-affordable homes', c: 1.5, e: 1.1, econ: -0.3, add: { m: { 's.affordability': 2 } } },
      ], 1),
    ]),

  // ---------- housing: homelessness ----------
  designed('s2-supportive', 'housing', 'Supportive housing', 'Apartments with a caseworker down the hall, for people who have been on the street for years.',
    { cost: 14, ind: { safetyNet: 1.2, health: 0.4 }, set: { homeless: -1 }, m: { 's.homeless': 8 }, appeal: { workers: 0.3 }, stake: { charities: 4, hospital: 1 } }, [
      level('units', 'Units per 10,000 people', 2, 20, 2, 8, ''),
      pick('model', 'Approach', [
        { label: 'Housing first', note: 'A key first, treatment offered.' },
        { label: 'Treatment first', note: 'Sobriety and a program to earn a place. Fewer housed, more who stay clean.', e: 0.8, soc: 0.4, add: { m: { 's.publicHealth': 1 }, appeal: { seniors: 0.4 } } },
      ]),
      AGENCY(),
    ], { pos: { econ: -0.4 } }),
  choice('s2-camping', 'housing', 'Camping in public', 'What state law says about sleeping outside.', [
    { label: 'Banned statewide', note: 'Tents come down. Where people go is another question.', soc: 0.8, cost: 3, set: { homeless: 0.2 }, m: { 's.homeless': -3, 's.prisons': -1 }, ind: { cohesion: -0.4 }, appeal: { business: 1, middle: 0.8, seniors: 0.8, young: -0.6 }, stake: { charities: -3, police: 1 } },
    { label: 'Towns decide', soc: 0 },
    { label: 'Banned only where a shelter bed is offered', soc: 0.2, cost: 5, m: { 's.homeless': 3 }, appeal: { middle: 0.4 }, stake: { charities: 1 } },
  ], 1),
  designed('s2-shelters', 'housing', 'Shelter grants to counties', 'Beds for anyone outside tonight.',
    { cost: 8, ind: { safetyNet: 0.8 }, set: { homeless: -0.5 }, m: { 's.homeless': 6 }, appeal: { workers: 0.3 }, stake: { charities: 3 } }, [
      level('beds', 'Beds per 10,000 people', 2, 20, 2, 8, ''),
      pick('kind', 'What kind', [
        { label: 'Large shelters', note: 'Cheap per bed. Many refuse to go.', c: 0.7, e: 0.8 },
        { label: 'Converted motels with a room each', c: 1.3, e: 1.2 },
      ]),
      pick('where', 'Where they go', [
        { label: 'Where counties will take them' },
        { label: 'Every county must host its share', e: 1.1, add: { m: { 's.towns': -1 } } },
      ]),
    ]),
  prog('s2-discharge', 'housing', 'No release to the street', 'Prisons, hospitals and foster care may not discharge anyone without somewhere to sleep.',
    { cost: 4, set: { homeless: -0.4 }, ind: { safetyNet: 0.6 }, m: { 's.homeless': 4, 's.prisons': 1 }, stake: { charities: 2, hospital: -1 } }, { pos: { econ: -0.2 } }),
  designed('s2-rapidRehousing', 'housing', 'Prevention and rapid rehousing', 'Back rent before the eviction, or a deposit and a few months of rent after it.',
    { cost: 6, set: { homeless: -0.6 }, ind: { safetyNet: 0.8 }, m: { 's.homeless': 5, 's.affordability': 1 }, appeal: { workers: 0.6 }, stake: { charities: 2, tenants: 2 } }, [
      level('months', 'Months of rent covered', 1, 12, 1, 4, ''),
      AGENCY(),
    ]),

  // =====================================================================
  // EDUCATION
  // =====================================================================
  designed('s2-schoolFormula', 'education', 'School funding formula', 'How state aid is divided among districts.',
    { cost: 30, ind: { schools: 1.8 }, m: { 's.k12': 6, 's.towns': 2 }, appeal: { workers: 0.8, middle: 0.4, affluent: -0.6 }, stake: { teachers: 3, parents: 2 } }, [
      level('weight', 'Extra for each poor student', 10, 60, 5, 30, '%'),
      multi('also', 'Extra also for', [
        { label: 'Students learning English', w: 1 },
        { label: 'Students with disabilities', w: 1.2, add: { stake: { parents: 1 } } },
        { label: 'Small rural districts', w: 0.8, add: { stake: { farm: 1 } } },
      ]),
      pick('harmless', 'Districts that would lose money', [
        { label: 'Lose it over five years', c: 0.75, h: 1.4, econ: 0.1 },
        { label: 'Are held harmless', note: 'Nobody loses, so it costs a lot more.', c: 1.3 },
      ], 1),
    ], { pos: { econ: -0.4 }, purse: true }),
  designed('s2-esa', 'education', 'Education savings accounts', 'Parents get the state’s share of school money in an account, for private school, tutors or home schooling.',
    { cost: 30, ind: { schools: -0.5, cohesion: -0.6 }, m: { 's.k12': -2 }, appeal: { middle: 1.5, affluent: 1.5, seniors: 0.4, workers: -0.2 }, stake: { teachers: -5, parents: 2 } }, [
      level('amount', 'Per child a year', 2000, 10000, 500, 7000, '$'),
      pick('who', 'Who qualifies', [
        { label: 'Low-income families and children in failing schools', c: 0.35, e: 0.5, econ: -0.2, add: { appeal: { workers: 0.6 } } },
        { label: 'Families under twice the median income', c: 0.7, e: 0.8 },
        { label: 'Everyone', note: 'Most of the money goes to families already in private school.' },
      ], 2),
      pick('test', 'Accountability', [
        { label: 'None' },
        { label: 'Students take the state test', h: 0.8, add: { m: { 's.k12': 1 } } },
      ]),
    ], { pos: { econ: 0.8, soc: 0.3 }, purse: true }),
  designed('s2-reading', 'education', 'Reading by third grade', 'Phonics-based reading, coaches in every school, and screening for dyslexia.',
    { cost: 5, ind: { schools: 1.2 }, m: { 's.k12': 5 }, appeal: { middle: 0.8, workers: 0.6 }, stake: { parents: 2, teachers: 1 } }, [
      pick('retain', 'Children still not reading at the end of third grade', [
        { label: 'Move on with a tutor' },
        { label: 'Repeat the grade', note: 'Parents protest. Scores rise in the next year.', e: 1.1, h: 1.6, soc: 0.3, add: { stake: { parents: -2 } } },
      ]),
      level('coaches', 'Reading coaches per school', 0.5, 2, 0.5, 1, ''),
    ]),
  choice('s2-charterCap', 'education', 'Charter schools', 'How many may open, and who approves them.', [
    { label: 'No new charters', econ: -0.5, m: { 's.k12': 0 }, appeal: { middle: -0.3 }, stake: { teachers: 3, parents: -1 } },
    { label: 'A cap, approved by local districts', econ: 0 },
    { label: 'No cap, and a statewide board to approve them', note: 'More choice in the cities, and district budgets squeezed.', econ: 0.6, cost: 5, m: { 's.k12': 2, 's.towns': -1 }, appeal: { workers: 0.4, middle: 0.6 }, stake: { teachers: -4, parents: 2 } },
  ], 1),
  designed('s2-teacherPipeline', 'education', 'Grow our own teachers', 'Paid residencies and loan forgiveness for new teachers who stay.',
    { cost: 6, ind: { schools: 1 }, m: { 's.k12': 4, 's.university': 1 }, appeal: { young: 0.6, middle: 0.4 }, stake: { teachers: 3 } }, [
      level('stipend', 'Residency stipend', 10, 40, 5, 20, '$k'),
      multi('for', 'Shortage areas', [
        { label: 'Special education', w: 1 },
        { label: 'Maths and science', w: 1 },
        { label: 'Rural schools', w: 1, add: { stake: { farm: 1 } } },
      ]),
    ]),

  // ---------- education: universities ----------
  designed('s2-uniOutcomes', 'education', 'Pay universities for results', 'A share of state money tied to how many students finish.',
    { cost: 2, ind: { schools: 0.6 }, m: { 's.university': 4, 's.workforce': 1 }, appeal: { middle: 0.4 }, stake: { teachers: -1 } }, [
      level('share', 'Share of state funding', 5, 50, 5, 20, '%'),
      multi('count', 'Counted', [
        { label: 'Graduation rates', w: 1 },
        { label: 'Graduates from poor families', w: 1, econ: -0.1 },
        { label: 'Graduates in nursing, engineering and teaching', w: 1, econ: 0.1, add: { stake: { chamber: 1 } } },
      ]),
    ], { pos: { econ: 0.2 } }),
  designed('s2-promise', 'education', 'State promise scholarship', 'Free tuition at the state university for families under an income line.',
    { cost: 30, ind: { schools: 1, economy: 0.5 }, m: { 's.university': 7, 'x.movers': 0.2 }, appeal: { young: 2.5, middle: 1.5, workers: 1 }, stake: { teachers: 2, parents: 2 } }, [
      pick('income', 'Families earning under', [
        { label: '$60,000', c: 0.45, e: 0.6 },
        { label: '$100,000' },
        { label: '$150,000', c: 1.4, e: 1.15, add: { appeal: { affluent: 0.6 } } },
      ], 1),
      pick('merit', 'Grades required', [
        { label: 'None' },
        { label: 'A B average in high school', c: 0.75, e: 0.85, econ: 0.15, add: { appeal: { seniors: 0.3 } } },
      ]),
      pick('stay', 'Must stay in the state after', [
        { label: 'No' },
        { label: 'Three years, or repay it', c: 0.95, econ: 0.1, add: { m: { 'x.movers': 0.2, 's.workforce': 1 } } },
      ]),
    ], { pos: { econ: -0.5 }, purse: true }),
  choice('s2-tenure', 'education', 'Tenure and campus rules', 'What the legislature tells the state universities about hiring, tenure and campus politics.', [
    { label: 'Post-tenure review, no diversity offices', note: 'Popular with the base. Some professors leave for other states.', soc: 0.8, m: { 's.university': -3 }, appeal: { seniors: 0.8, middle: 0.4, young: -1.2 }, stake: { teachers: -3 } },
    { label: 'Leave it to the trustees', soc: 0 },
    { label: 'Tenure and academic freedom protected by law', soc: -0.4, m: { 's.university': 2 }, appeal: { young: 0.6 }, stake: { teachers: 2 } },
  ], 1),
  designed('s2-research', 'education', 'University research fund', 'State grants that match federal research money and spin companies out of the labs.',
    { cost: 8, ind: { economy: 0.8, schools: 0.4 }, m: { 's.university': 5, 's.newBiz': 2 }, appeal: { affluent: 0.4, business: 0.4 }, stake: { chamber: 2, teachers: 1 } }, [
      multi('fields', 'Fields', [
        { label: 'Medicine and biotech', w: 1.2, add: { stake: { hospital: 1 } } },
        { label: 'Chips, computing and AI', w: 1.2 },
        { label: 'Agriculture', w: 0.6, add: { m: { 's.farmland': 1 }, stake: { farm: 1 } } },
        { label: 'Energy and climate', w: 0.8, add: { m: { 's.cleanEnergy': 1 } } },
      ]),
    ]),
  prog('s2-transfer', 'education', 'Credits that transfer', 'Every community college credit counts at every state university.',
    { cost: 1, m: { 's.university': 3, 's.workforce': 2 }, appeal: { young: 0.8, workers: 0.4 } }),

  // ---------- education: workforce ----------
  designed('s2-dualEnroll', 'education', 'College classes in high school', 'Free community college courses for high school students.',
    { cost: 5, ind: { schools: 0.8 }, m: { 's.workforce': 5, 's.k12': 1 }, appeal: { middle: 0.8, young: 0.6 }, stake: { parents: 2, teachers: 1 } }, [
      level('credits', 'Free credits per student', 6, 30, 3, 12, ''),
      pick('where', 'Taught', [{ label: 'On the college campus' }, { label: 'In the high school, by qualified teachers', c: 0.8, e: 0.9, add: { stake: { teachers: 1 } } }]),
    ]),
  designed('s2-sectorTraining', 'education', 'Training for jobs in demand', 'Short programs built with employers, for jobs that are open now.',
    { cost: 7, ind: { economy: 0.8, schools: 0.3 }, m: { 's.workforce': 7, 'x.jobless': -0.05 }, appeal: { workers: 1, business: 0.6 }, stake: { chamber: 2, labor: 1 } }, [
      multi('sectors', 'Sectors', [
        { label: 'Nursing and health aides', w: 1.2, add: { m: { 's.ruralCare': 1 } } },
        { label: 'Manufacturing and welding', w: 1 },
        { label: 'Construction trades', w: 1, add: { m: { 's.supply': 0.5 } } },
        { label: 'Truck driving', w: 0.6 },
        { label: 'Computers and IT', w: 0.8 },
      ]),
      pick('who', 'Run with', [
        { label: 'Community colleges' },
        { label: 'Union training halls', econ: -0.1, add: { stake: { labor: 2 } } },
        { label: 'Employers directly', econ: 0.2, c: 0.85, add: { stake: { chamber: 1 } } },
      ]),
    ]),
  designed('s2-careerTech', 'education', 'Career and technical high schools', 'Regional high schools where students learn a trade alongside the basics.',
    { cost: 8, ind: { schools: 1, economy: 0.4 }, m: { 's.workforce': 6, 's.k12': 1 }, appeal: { workers: 0.8, middle: 0.5 }, stake: { teachers: 1, labor: 1, chamber: 1 } }, [
      level('seats', 'Seats for each 100 high school students', 5, 30, 5, 15, ''),
    ]),
  designed('s2-adultEd', 'education', 'Adult diplomas and literacy', 'A free path to a diploma, reading and English for adults.',
    { cost: 3, ind: { schools: 0.4, economy: 0.3, cohesion: 0.3 }, m: { 's.workforce': 4, 's.poverty': 1 }, appeal: { workers: 0.6 }, stake: { charities: 1 } }, [
      pick('form', 'Format', [{ label: 'Evening classes' }, { label: 'Classes, child care and a stipend', c: 1.6, e: 1.3 }]),
    ]),
  prog('s2-noDegree', 'education', 'No degree needed for state jobs', 'State jobs hire on skills, not diplomas, wherever the work allows it.',
    { m: { 's.workforce': 3, 's.wages': 1 }, appeal: { workers: 0.8, young: 0.4 }, stake: { cityWorkers: -0.5 } }, { pos: { econ: 0.1 } }),
  designed('s2-shortGrants', 'education', 'Grants for short certificates', 'Need-based aid for programs of a few months, which federal grants mostly skip.',
    { cost: 4, ind: { economy: 0.4 }, m: { 's.workforce': 5 }, appeal: { workers: 0.8, young: 0.4 } }, [
      level('amount', 'Up to', 1000, 6000, 500, 3000, '$'),
      pick('rule', 'Programs that count', [
        { label: 'Any accredited program', e: 0.85 },
        { label: 'Only ones whose graduates earn more', e: 1.15, c: 0.9 },
      ], 1),
    ]),

  // =====================================================================
  // PARKS & LAND
  // =====================================================================
  choice('s2-parkFees', 'parks', 'Paying for the parks', 'What it costs to get into a state park.', [
    { label: 'Free', econ: -0.3, cost: 3, ind: { parks: 0.6 }, m: { 's.stateParks': 2, 's.tourism': 1 }, appeal: { workers: 0.6, young: 0.4 } },
    { label: 'A day fee at the gate', econ: 0, rev: 2 },
    { label: 'A yearly pass added to car registration', note: 'Everyone pays a little, and the parks are flush.', econ: -0.2, rev: 6, ind: { parks: 0.8 }, m: { 's.stateParks': 5 }, appeal: { middle: -0.3 }, stake: { greens: 2 } },
  ], 1, { purse: true }),
  designed('s2-newParks', 'parks', 'New parks and trails', 'Land bought for new state parks and long-distance trails.',
    { cost: 6, ind: { parks: 1.5, environment: 0.6 }, m: { 's.stateParks': 8, 's.tourism': 2 }, appeal: { young: 0.8, affluent: 0.8, middle: 0.4 }, stake: { greens: 4, farm: -1 } }, [
      level('acres', 'Acres a year per 10,000 people', 2, 20, 2, 6, ''),
      multi('what', 'Priorities', [
        { label: 'Old rail lines into trails', w: 1, add: { m: { 's.rural': 1 } } },
        { label: 'Lakeshores and beaches', w: 1.2 },
        { label: 'Parks on the edge of the cities', w: 1, add: { appeal: { workers: 0.4 } } },
        { label: 'Wild land and big woods', w: 0.8, add: { m: { 's.farmland': 1 } } },
      ]),
      PAID('A conservation fee on real estate sales', { appeal: { owners: -0.3 }, stake: { builders: -1 } }),
    ], { pos: { econ: -0.2 } }),
  designed('s2-rangers', 'parks', 'Rangers and park crews', 'Staff to keep campgrounds clean, trails cleared and visitors safe.',
    { cost: 3, ind: { parks: 1.2 }, m: { 's.stateParks': 5 }, appeal: { middle: 0.3, young: 0.3 }, stake: { cityWorkers: 1, greens: 1 } }, [
      pick('staff', 'Staffed', [
        { label: 'Summer seasonals', c: 0.6, e: 0.7 },
        { label: 'Year-round crews' },
        { label: 'Year-round, plus a youth conservation corps', c: 1.3, e: 1.25, add: { appeal: { young: 0.5 }, m: { 's.workforce': 0.5 } } },
      ], 1),
    ]),
  choice('s2-parkConcessions', 'parks', 'Lodges and campgrounds', 'Who runs the lodges, marinas and campgrounds in the state parks.', [
    { label: 'Park staff', econ: -0.4, cost: 2, stake: { cityWorkers: 2 } },
    { label: 'Private concessions under contract', econ: 0.2, rev: 1, m: { 's.tourism': 1 } },
    { label: 'Lease them long term to a company', note: 'Fresh paint and new prices. Old regulars feel priced out.', econ: 0.7, rev: 3, m: { 's.stateParks': 1, 's.tourism': 3 }, appeal: { workers: -0.5, business: 0.5 }, stake: { cityWorkers: -2, greens: -1 } },
  ], 1, { purse: true }),
  designed('s2-hunting', 'parks', 'Hunting and fishing', 'Licenses, stocking, and access to private land for hunters and anglers.',
    { cost: 2, rev: 2, ind: { parks: 0.8 }, m: { 's.stateParks': 4, 's.tourism': 2, 's.rural': 1 }, appeal: { seniors: 0.4, workers: 0.4 }, stake: { farm: 1 } }, [
      pick('license', 'License fees', [
        { label: 'Cut for residents', r: 0.4, c: 1.1, econ: 0.1, add: { appeal: { workers: 0.4 } } },
        { label: 'As they are' },
        { label: 'Raised for out-of-state hunters', r: 1.8, add: { m: { 's.tourism': -1 } } },
      ], 1),
      multi('what', 'Programs', [
        { label: 'Fish stocking', w: 1 },
        { label: 'Paying farmers to open land to hunters', w: 1, add: { stake: { farm: 1 } } },
        { label: 'Free licenses for veterans and kids', w: 0.5 },
      ]),
    ], { pos: { soc: 0.2 } }),

  // ---------- parks: farmland ----------
  choice('s2-currentUse', 'parks', 'Taxing farmland', 'Whether farms and forests are taxed as what they are or what they could be sold for.', [
    { label: 'Market value', note: 'Near the suburbs, the tax bill pushes families to sell.', econ: -0.2, m: { 's.farmland': -4 }, stake: { farm: -4 } },
    { label: 'Use value, with a penalty if developed', econ: 0, cost: 4, m: { 's.farmland': 4, 's.towns': -1 }, stake: { farm: 3 } },
    { label: 'Use value, no strings', note: 'Hobby farms on big estates get it too.', econ: 0.3, cost: 7, m: { 's.farmland': 3, 's.towns': -2 }, appeal: { affluent: 0.4 }, stake: { farm: 4 } },
  ], 1, { purse: true }),
  designed('s2-farmEasements', 'parks', 'Buy development rights', 'The state pays farmers to keep their land in farming forever.',
    { cost: 6, ind: { environment: 0.8, parks: 0.4 }, m: { 's.farmland': 9, 's.supply': -1 }, appeal: { seniors: 0.4, affluent: 0.4 }, stake: { farm: 4, greens: 3, builders: -2 } }, [
      level('acres', 'Acres a year per 10,000 people', 2, 20, 2, 8, ''),
      pick('priority', 'First in line', [
        { label: 'The best soils' },
        { label: 'Farms under pressure from sprawl', c: 1.3, e: 1.1 },
        { label: 'Young and new farmers', e: 0.95, add: { m: { 's.rural': 1 } } },
      ]),
    ]),
  choice('s2-rightToFarm', 'parks', 'Right to farm', 'Whether new neighbors may sue a farm over smells, noise and dust.', [
    { label: 'Neighbors may sue', econ: -0.3, m: { 's.farmland': -3, 's.water': 1 }, stake: { farm: -4, greens: 1 } },
    { label: 'Farms using normal practices are protected', econ: 0.2, m: { 's.farmland': 3 }, stake: { farm: 3 } },
    { label: 'Protected, big livestock operations included', note: 'Hog and poultry barns near homes. Rivers downstream suffer.', econ: 0.6, m: { 's.farmland': 4, 's.water': -3 }, appeal: { seniors: -0.3 }, stake: { farm: 5, greens: -4 } },
  ], 1),
  choice('s2-solarSiting', 'parks', 'Solar farms on farmland', 'Where big solar fields may go.', [
    { label: 'Not on prime farmland', soc: 0.2, m: { 's.farmland': 4, 's.cleanEnergy': -3 }, stake: { farm: 2, greens: -1 } },
    { label: 'Allowed if crops or grazing continue beneath', m: { 's.farmland': 1, 's.cleanEnergy': 2 }, stake: { farm: 1 } },
    { label: 'Wherever landowners agree', note: 'Farmers get lease checks. Neighbors lose the view.', econ: 0.3, m: { 's.farmland': -3, 's.cleanEnergy': 5 }, appeal: { seniors: -0.3 }, stake: { greens: 2 } },
  ], 1),
  designed('s2-newFarmers', 'parks', 'Help for new farmers', 'Land, loans and training for the next generation of farmers.',
    { cost: 3, ind: { economy: 0.3 }, m: { 's.farmland': 5, 's.rural': 2 }, appeal: { young: 0.4, seniors: 0.3 }, stake: { farm: 3 } }, [
      multi('what', 'Help', [
        { label: 'Low-interest land loans', w: 1.5 },
        { label: 'A tax credit to older farmers who sell or lease to new ones', w: 1 },
        { label: 'Apprenticeships on working farms', w: 0.8 },
      ]),
    ]),
  designed('s2-stateForests', 'parks', 'State forests', 'How the state manages the woods it owns.',
    { cost: 2, ind: { environment: 0.8, parks: 0.5 }, m: { 's.farmland': 5, 's.stateParks': 1 }, stake: { greens: 2 } }, [
      pick('aim', 'Managed for', [
        { label: 'Timber, with replanting', note: 'Money and mill jobs.', econ: 0.4, c: -0.5, e: 0.8, add: { rev: 2, m: { 's.rural': 2 }, stake: { farm: 2, greens: -3 } } },
        { label: 'A mix of uses' },
        { label: 'Old growth and carbon', econ: -0.4, add: { m: { 's.cleanEnergy': 1, 's.rural': -1 }, stake: { greens: 3, farm: -1 } } },
      ], 1),
      pick('fire', 'Fire and pests', [{ label: 'As budget allows' }, { label: 'Controlled burns and thinning', c: 1.5, e: 1.2 }]),
    ]),
  prog('s2-foreignLand', 'parks', 'Limit foreign ownership of farmland', 'No new farmland purchases by companies tied to hostile governments.',
    { m: { 's.farmland': 2 }, appeal: { seniors: 0.6, middle: 0.3 }, stake: { farm: 1 } }, { pos: { soc: 0.4 } }),

  // ---------- parks: tourism ----------
  designed('s2-tourismOffice', 'parks', 'Tourism office and campaigns', 'Ads, travel writers and trade shows, paid for by a share of the lodging tax.',
    { cost: 4, ind: { economy: 0.6 }, m: { 's.tourism': 7 }, appeal: { business: 0.6 }, stake: { chamber: 2 } }, [
      level('budget', 'Per resident a year', 1, 10, 1, 4, '$'),
      multi('who', 'Aimed at', [
        { label: 'People in this state', w: 1 },
        { label: 'Neighboring states', w: 1.5 },
        { label: 'Overseas visitors', w: 0.8, h: 1.2 },
      ]),
      PAID('A share of the lodging tax', { appeal: { business: -0.2 } }),
    ], { pos: { econ: 0.1 } }),
  designed('s2-historicCredit', 'parks', 'Historic rehabilitation credit', 'A tax credit for restoring old mills, theaters and main street buildings.',
    { cost: 4, ind: { parks: 0.5, economy: 0.4 }, m: { 's.tourism': 5, 's.supply': 1, 's.rural': 1 }, appeal: { affluent: 0.4, seniors: 0.3 }, stake: { builders: 2 } }, [
      level('rate', 'Credit', 5, 30, 5, 20, '% of the cost'),
      pick('who', 'Buildings', [{ label: 'Any listed building' }, { label: 'Only in small towns and poor neighborhoods', c: 0.6, e: 0.75, add: { m: { 's.rural': 1 } } }]),
    ], { purse: true }),
  designed('s2-bigEvents', 'parks', 'Bidding for big events', 'State money to land championships, conventions and festivals.',
    { cost: 3, ind: { economy: 0.5, parks: 0.3 }, m: { 's.tourism': 6 }, appeal: { young: 0.4, business: 0.5 }, stake: { chamber: 2 } }, [
      multi('what', 'Chasing', [
        { label: 'Sports championships', w: 1.2 },
        { label: 'Music and food festivals', w: 1, add: { appeal: { young: 0.3 } } },
        { label: 'Conventions', w: 1 },
      ]),
      pick('rule', 'Strings', [{ label: 'None' }, { label: 'Only if a study shows the state gets its money back', c: 0.7, e: 0.8, econ: 0.15 }]),
    ]),
  prog('s2-scenicByways', 'parks', 'Scenic byways and signs', 'Marked drives through small towns, with pull-offs and signs to the sights.',
    { cost: 1, ind: { parks: 0.3 }, m: { 's.tourism': 4, 's.rural': 1 }, appeal: { seniors: 0.3 } }),
  designed('s2-craftBeverage', 'parks', 'Wineries, breweries and distilleries', 'Rules that let small makers sell where they make it.',
    { ind: { economy: 0.3 }, m: { 's.tourism': 4, 's.newBiz': 2, 's.farmland': 1 }, appeal: { young: 0.5, business: 0.4, seniors: -0.2 }, stake: { farm: 1 } }, [
      multi('rules', 'Allowed', [
        { label: 'Tasting rooms and sales on site', w: 1 },
        { label: 'Shipping straight to customers', w: 1, add: { stake: { chamber: -1 } } },
        { label: 'Sunday sales', w: 0.5, soc: -0.1 },
      ]),
    ], { pos: { soc: -0.2, econ: 0.3 } }),
  designed('s2-outdoorEconomy', 'parks', 'Outdoor recreation office', 'Promoting the state for climbing, paddling, skiing and biking, and the gear makers that follow.',
    { cost: 1.5, ind: { economy: 0.3, parks: 0.3 }, m: { 's.tourism': 4, 's.rural': 1 }, appeal: { young: 0.4 }, stake: { greens: 1, chamber: 1 } }, [
      pick('grants', 'Grants to towns for trailheads and outfitters', [{ label: 'None', c: 0.5, e: 0.7 }, { label: 'Yes', add: { m: { 's.towns': 0.5 } } }], 1),
    ]),

  // =====================================================================
  // STREETS: highways
  // =====================================================================
  choice('s2-p3', 'streets', 'Private partners for highways', 'Whether companies may build and run highways for the state.', [
    { label: 'The state builds and owns', econ: -0.3, stake: { cityWorkers: 1 } },
    { label: 'Companies build, the state pays yearly', econ: 0.3, cost: 6, m: { 's.highways': 4, 'x.credit': -0.5 }, stake: { builders: 3 } },
    { label: 'Long concessions, paid by tolls', note: 'New lanes quickly, and drivers paying tolls for fifty years.', econ: 0.7, rev: 3, m: { 's.highways': 6 }, appeal: { middle: -0.8, workers: -0.6 }, stake: { builders: 4, labor: 1 } },
  ], 0),
  designed('s2-evFee', 'streets', 'Electric car registration fee', 'Electric cars pay no gas tax. A yearly fee makes up for it.',
    { rev: 4, m: { 's.highways': 2, 's.cleanEnergy': -1 }, appeal: { affluent: -0.4, young: -0.3 }, stake: { greens: -2 } }, [
      level('fee', 'A year', 50, 300, 25, 150, '$'),
      multi('who', 'Applies to', [{ label: 'Electric cars', w: 2 }, { label: 'Hybrids', w: 1, add: { appeal: { middle: -0.3 } } }], [0]),
    ], { pos: { econ: 0.2 }, purse: true }),
  designed('s2-mileageFee', 'streets', 'Pay by the mile', 'A charge per mile driven, to replace the gas tax as cars go electric.',
    { rev: 6, m: { 's.highways': 3 }, appeal: { workers: -0.4, middle: -0.4 }, stake: { farm: -1 } }, [
      pick('scale', 'Scale', [
        { label: 'A voluntary pilot', r: 0.1, e: 0.3, h: 0.2 },
        { label: 'Required for electric cars' },
        { label: 'Every car, with the gas tax refunded', r: 2, e: 1.6, h: 2, add: { appeal: { seniors: -0.4 } } },
      ], 1),
      pick('privacy', 'How miles are counted', [{ label: 'Odometer reading once a year' }, { label: 'A plug-in device with GPS', note: 'Cheaper to run, and people dislike being tracked.', h: 1.4, add: { ind: { trust: -0.3 } } }]),
    ], { purse: true }),
  choice('s2-fixFirst', 'streets', 'Fix it first', 'Whether highway money goes to new roads or to the ones already there.', [
    { label: 'New capacity first', econ: 0.2, m: { 's.highways': 3, 's.bridges': -3 }, stake: { builders: 3, greens: -2 } },
    { label: 'Balanced', econ: 0 },
    { label: 'Repair before any new lane', econ: -0.1, m: { 's.highways': 2, 's.bridges': 4 }, stake: { builders: -1, greens: 2 } },
  ], 1),
  choice('s2-speed', 'streets', 'Speed limits on the interstate', 'How fast drivers may go on rural interstates.', [
    { label: '65', soc: 0.1, ind: { safety: 0.4 }, m: { 's.highways': -1, 's.troopers': 1 }, appeal: { seniors: 0.4, young: -0.4 } },
    { label: '70', soc: 0 },
    { label: '80', note: 'Quicker trips, more serious crashes.', soc: 0.3, ind: { safety: -0.5 }, m: { 's.highways': 2, 's.troopers': -1 }, appeal: { young: 0.4, business: 0.3, seniors: -0.4 } },
  ], 1),
  designed('s2-winterRoads', 'streets', 'Winter roads', 'Plows, salt and crews to keep the highways open in storms.',
    { cost: 4, ind: { roads: 0.8, safety: 0.2 }, m: { 's.highways': 4 }, appeal: { seniors: 0.4, business: 0.3 }, stake: { cityWorkers: 1 } }, [
      pick('standard', 'Standard', [
        { label: 'Main routes cleared within a day', c: 0.6, e: 0.7 },
        { label: 'Bare pavement on interstates within hours' },
        { label: 'Bare pavement on every state road', c: 1.5, e: 1.25, add: { m: { 's.rural': 1 } } },
      ], 1),
      pick('salt', 'Salt', [{ label: 'As much as it takes' }, { label: 'Brine and less salt to spare the streams', c: 1.1, e: 0.95, add: { m: { 's.water': 1 }, stake: { greens: 1 } } }]),
    ]),

  // ---------- streets: bridges ----------
  designed('s2-bridgeBonds', 'streets', 'Bridge bond issue', 'Borrow to replace the bridges rated poor.',
    { cost: 8, ind: { roads: 1.6 }, m: { 's.bridges': 10, 'x.credit': -1 }, appeal: { middle: 0.4, business: 0.4 }, stake: { builders: 3, labor: 2 } }, [
      level('size', 'Per resident', 50, 400, 50, 150, '$', 'Borrowed, then repaid over twenty years.'),
      pick('first', 'First to be fixed', [
        { label: 'The busiest' },
        { label: 'The worst', e: 1.05, add: { ind: { safety: 0.3 } } },
        { label: 'Spread across every district', e: 0.9, add: { ind: { trust: 0.3 }, m: { 's.rural': 1 } } },
      ]),
    ], { purse: true }),
  designed('s2-bridgeInspect', 'streets', 'Bridge inspections', 'How often every bridge is checked, and by whom.',
    { cost: 1.5, ind: { roads: 0.4, safety: 0.3, trust: 0.3 }, m: { 's.bridges': 5 }, stake: { cityWorkers: 1 } }, [
      pick('often', 'How often', [
        { label: 'Every two years, the federal minimum', c: 0.6, e: 0.6 },
        { label: 'Every year for bridges rated fair or worse' },
        { label: 'Every year, with sensors on the worst', c: 1.6, e: 1.3 },
      ], 1),
      pick('who', 'Inspected by', [{ label: 'State engineers' }, { label: 'Consulting firms', c: 0.9, econ: 0.2, add: { stake: { cityWorkers: -1 } } }]),
    ]),
  designed('s2-localBridges', 'streets', 'Bridges on county roads', 'State money for the small bridges counties cannot afford to replace.',
    { cost: 5, ind: { roads: 1 }, m: { 's.bridges': 7, 's.towns': 2, 's.rural': 1 }, appeal: { seniors: 0.3 }, stake: { farm: 2, builders: 1 } }, [
      level('share', 'State share of the cost', 50, 100, 10, 80, '%'),
      pick('design', 'Designs', [{ label: 'Each county designs its own' }, { label: 'Standard designs, built quickly', c: 0.8, e: 1.1, add: { stake: { builders: 1 } } }]),
    ]),
  designed('s2-culverts', 'streets', 'Culverts and flood-proof crossings', 'Replacing pipes and small bridges that wash out in every big storm.',
    { cost: 3, ind: { roads: 0.6, environment: 0.5 }, m: { 's.bridges': 5, 's.water': 2 }, stake: { greens: 2, farm: 1 } }, [
      pick('size', 'Built for', [
        { label: 'Today’s storms', c: 0.7, e: 0.7 },
        { label: 'The storms expected in 50 years', add: { m: { 's.water': 1 } } },
      ], 1),
    ]),
  choice('s2-bridgeTolls', 'streets', 'Tolls on the big bridges', 'Charging drivers to cross the largest bridges and tunnels.', [
    { label: 'No tolls', econ: 0.2, appeal: { workers: 0.3 } },
    { label: 'Tolls to pay for their repair', econ: -0.1, rev: 8, m: { 's.bridges': 5 }, appeal: { workers: -0.8, middle: -0.6 } },
    { label: 'Higher tolls at rush hour', note: 'Less traffic and more money. Commuters on a clock pay the most.', econ: 0, rev: 12, m: { 's.bridges': 5, 's.rail': 1 }, appeal: { workers: -1.2, middle: -0.8, young: 0.2 }, stake: { greens: 1 } },
  ], 0, { purse: true }),
  prog('s2-designBuild', 'streets', 'Design-build contracts', 'One firm designs and builds, so bridges are replaced in half the time.',
    { cost: -1, m: { 's.bridges': 4 }, stake: { builders: 2, cityWorkers: -1 } }, { pos: { econ: 0.2 } }),

  // ---------- streets: rail ----------
  designed('s2-intercityRail', 'streets', 'State-supported passenger trains', 'The state pays Amtrak to run trains between its cities.',
    { cost: 4, ind: { transit: 1.8, environment: 0.4 }, m: { 's.rail': 8, 's.tourism': 1 }, appeal: { young: 0.8, seniors: 0.4 }, stake: { greens: 2, labor: 1 } }, [
      level('trains', 'Round trips a day', 1, 12, 1, 4, ''),
      pick('track', 'Track', [
        { label: 'Share the freight tracks', note: 'Cheap, and late whenever a freight train is in the way.', e: 0.8 },
        { label: 'Buy upgrades for faster trains', c: 1.8, e: 1.4, add: { m: { 'x.movers': 0.1 }, stake: { builders: 1 } } },
      ]),
    ], { pos: { econ: -0.2 } }),
  designed('s2-transitAid', 'streets', 'Transit operating aid', 'State money to keep the buses and trains running, not just to buy them.',
    { cost: 10, ind: { transit: 2, environment: 0.4 }, m: { 's.rail': 6, 's.towns': 1 }, appeal: { workers: 0.8, young: 0.8, seniors: 0.3 }, stake: { labor: 2, greens: 1 } }, [
      pick('formula', 'Split', [
        { label: 'By riders' },
        { label: 'By service in rural areas too', e: 0.9, add: { m: { 's.rural': 1 }, appeal: { seniors: 0.3 } } },
      ]),
      pick('strings', 'Strings', [
        { label: 'None' },
        { label: 'Only if the agency meets cost targets', c: 0.9, e: 1.05, econ: 0.2, add: { stake: { labor: -1 } } },
      ]),
      PAID('A payroll tax in the transit region', { appeal: { business: -0.6 }, stake: { chamber: -2 } }),
    ], { pos: { econ: -0.4 } }),
  designed('s2-freightRail', 'streets', 'Short-line freight rail', 'Grants to keep small railroads running to farms, mills and quarries.',
    { cost: 2, ind: { economy: 0.4, roads: 0.3 }, m: { 's.rail': 4, 's.rural': 2, 's.highways': 1 }, stake: { farm: 2, chamber: 1 } }, [
      level('share', 'State share of track repairs', 20, 80, 10, 50, '%'),
    ]),
  designed('s2-intercityBus', 'streets', 'Intercity bus network', 'Buses linking every county seat to the cities and the airport.',
    { cost: 2, ind: { transit: 0.8 }, m: { 's.rail': 4, 's.rural': 1 }, appeal: { seniors: 0.6, young: 0.4, workers: 0.4 } }, [
      level('runs', 'Runs a day on each route', 1, 6, 1, 2, ''),
      pick('who', 'Run by', [{ label: 'Private carriers under contract' }, { label: 'The state transit agency', c: 1.2, econ: -0.2, add: { stake: { cityWorkers: 1 } } }]),
    ]),

  // =====================================================================
  // ECONOMY: jobs
  // =====================================================================
  designed('s2-clawbacks', 'economy', 'Job deals with clawbacks', 'Incentives for employers that come back to the state if the jobs do not.',
    { cost: 12, ind: { economy: 1.2 }, m: { 's.jobs': 5, 'x.jobs': 0.1, 's.newBiz': 1 }, appeal: { business: 1, workers: 0.6 }, stake: { chamber: 3, labor: 1 } }, [
      level('perJob', 'Up to, per job created', 5, 50, 5, 20, '$k'),
      pick('strings', 'Strings', [
        { label: 'Handshake promises', note: 'Every company signs.', e: 1.1, add: { ind: { trust: -0.6 } } },
        { label: 'Clawback if jobs fall short' },
        { label: 'Clawback, wage floor and health coverage', note: 'Fewer takers, better jobs.', e: 0.75, c: 0.8, econ: -0.2, add: { m: { 's.wages': 2 }, stake: { labor: 2, chamber: -2 } } },
      ], 1),
      pick('public', 'Deals', [{ label: 'Kept confidential' }, { label: 'Published online, with results', h: 1.1, add: { m: { 's.openness': 2 }, ind: { trust: 0.3 } } }]),
    ], { pos: { econ: 0.3 } }),
  choice('s2-prevailingWage', 'economy', 'Prevailing wage', 'What contractors on state projects must pay.', [
    { label: 'Repealed', note: 'Projects cost less. Building trades wages fall.', econ: 0.7, cost: -6, m: { 's.jobs': 1, 's.wages': -3 }, appeal: { business: 0.8, workers: -0.6 }, stake: { labor: -5, builders: 3 } },
    { label: 'On state projects', econ: 0 },
    { label: 'Also on privately built projects with state money', econ: -0.6, cost: 4, m: { 's.jobs': -1, 's.wages': 3, 's.supply': -1 }, appeal: { workers: 0.6 }, stake: { labor: 4, builders: -3 } },
  ], 1, { purse: true }),
  designed('s2-unemployment', 'economy', 'Unemployment insurance', 'What the state pays people who lose their jobs, and for how long.',
    { cost: 4, ind: { safetyNet: 1.2, economy: 0.2 }, m: { 's.jobs': 3, 'x.poverty': -0.2, 'x.jobless': 0.05 }, appeal: { workers: 1.2, business: -0.6 }, stake: { labor: 3, chamber: -2 } }, [
      level('weeks', 'Weeks', 12, 30, 2, 26, ''),
      level('replace', 'Share of lost wages', 30, 70, 5, 50, '%'),
      pick('search', 'Job search', [
        { label: 'Five applications a week, checked', e: 0.9, econ: 0.2, add: { m: { 'x.jobless': -0.03 } } },
        { label: 'Registered with the job center' },
      ], 1),
    ], { pos: { econ: -0.3 } }),
  prog('s2-warn', 'economy', 'Plant closing notice', 'Ninety days’ notice and severance before a mass layoff.',
    { ind: { safetyNet: 0.4 }, m: { 's.jobs': 2, 's.bizClimate': -1 }, appeal: { workers: 0.8, business: -0.6 }, stake: { labor: 3, chamber: -2 } }, { pos: { econ: -0.4 } }),
  designed('s2-buyLocal', 'economy', 'Buy in-state', 'A preference for in-state companies in state contracts.',
    { cost: 3, ind: { economy: 0.4 }, m: { 's.jobs': 4, 's.newBiz': 1 }, appeal: { business: 0.6, workers: 0.4 }, stake: { chamber: 2 } }, [
      level('pref', 'Price preference', 1, 10, 1, 5, '%'),
      multi('what', 'Also favored', [
        { label: 'Small businesses', w: 1, add: { m: { 's.newBiz': 1 } } },
        { label: 'Firms owned by veterans, women and minorities', w: 1, soc: -0.1 },
        { label: 'American-made steel and materials', w: 1, add: { stake: { labor: 1 } } },
      ], [0]),
    ], { pos: { econ: -0.1 } }),
  prog('s2-workShare', 'economy', 'Work sharing', 'Instead of laying off one in five, cut everyone’s hours a fifth; unemployment fills the gap.',
    { cost: 1, ind: { economy: 0.3, safetyNet: 0.3 }, m: { 's.jobs': 3, 'x.jobless': -0.05 }, appeal: { workers: 0.6, business: 0.3 }, stake: { labor: 1, chamber: 1 } }),

  // ---------- economy: new business ----------
  designed('s2-ventureFund', 'economy', 'State venture fund', 'State money invested in young companies alongside private investors.',
    { cost: 5, ind: { economy: 0.8 }, m: { 's.newBiz': 6, 's.jobs': 1 }, appeal: { business: 0.6, young: 0.3 }, stake: { chamber: 2, patron: 1 } }, [
      level('size', 'Per resident', 2, 20, 2, 8, '$'),
      pick('who', 'Invested by', [
        { label: 'State staff' },
        { label: 'Private fund managers, matched dollar for dollar', e: 1.15, econ: 0.2 },
      ], 1),
      pick('where', 'Into', [{ label: 'Anywhere in the state' }, { label: 'Half outside the big metro', e: 0.9, add: { m: { 's.rural': 2 } } }]),
    ], { pos: { econ: 0.1 } }),
  designed('s2-regReview', 'economy', 'Cut the red tape', 'Every rule reviewed, and those that cannot justify themselves expire.',
    { cost: 1, ind: { economy: 0.6, environment: -0.2, safetyNet: -0.1 }, m: { 's.newBiz': 5, 's.bizClimate': 1 }, appeal: { business: 1.2 }, stake: { chamber: 3, greens: -1, labor: -1 } }, [
      pick('how', 'How', [
        { label: 'A review office', e: 0.6, h: 0.4 },
        { label: 'Two old rules out for every new one', soc: 0.1, econ: 0.3 },
        { label: 'Every rule sunsets after seven years unless renewed', e: 1.3, h: 1.6, econ: 0.4 },
      ], 1),
    ], { pos: { econ: 0.5 } }),
  designed('s2-bizOneStop', 'economy', 'Start a business in a day', 'One online form and one fee for every state license a new business needs.',
    { cost: 1, ind: { economy: 0.4, trust: 0.2 }, m: { 's.newBiz': 4 }, appeal: { business: 0.8, young: 0.4 }, stake: { chamber: 2 } }, [
      pick('fee', 'Fees', [{ label: 'As they are' }, { label: 'Waived for the first year', c: 2, e: 1.2, add: { appeal: { young: 0.3 } } }]),
    ], { pos: { econ: 0.2 } }),
  designed('s2-sandbox', 'economy', 'Regulatory sandbox', 'New products in finance, insurance or health tested for a time under lighter rules.',
    { ind: { economy: 0.4 }, m: { 's.newBiz': 4, 's.bizClimate': 1 }, appeal: { business: 0.6, seniors: -0.2 }, stake: { chamber: 2 } }, [
      multi('fields', 'Fields', [
        { label: 'Fintech', w: 1 },
        { label: 'Insurance', w: 0.8 },
        { label: 'Legal services', w: 0.6 },
        { label: 'Health apps', w: 0.6, add: { stake: { hospital: -1 } } },
      ], [0, 1]),
    ], { pos: { econ: 0.4 } }),

  // ---------- economy: rural ----------
  designed('s2-broadbandGrants', 'economy', 'Broadband to the last mile', 'State grants to connect every home without a good line.',
    { cost: 10, ind: { economy: 0.6, schools: 0.3 }, m: { 's.rural': 9, 's.ruralCare': 1 }, appeal: { seniors: 0.4, middle: 0.3 }, stake: { farm: 3 } }, [
      pick('tech', 'Technology', [
        { label: 'Fiber only', note: 'It lasts for decades, and takes years to reach the farthest homes.', c: 1.3 },
        { label: 'Fiber, or fixed wireless where cheaper' },
        { label: 'Whatever is cheapest, satellite included', c: 0.5, e: 0.75 },
      ], 1),
      pick('who', 'Who builds', [
        { label: 'Private carriers' },
        { label: 'Co-ops and towns may build their own', econ: -0.3, add: { m: { 's.towns': 1 } } },
      ]),
    ]),
  designed('s2-ruralMainStreet', 'economy', 'Rural main streets', 'Grants for storefronts, groceries and downtown housing in small towns.',
    { cost: 4, ind: { economy: 0.4, cohesion: 0.4 }, m: { 's.rural': 6, 's.towns': 1 }, appeal: { seniors: 0.4, business: 0.4 }, stake: { farm: 1, chamber: 1 } }, [
      multi('what', 'Grants for', [
        { label: 'Storefront repair', w: 1 },
        { label: 'Keeping a grocery store open', w: 1, add: { m: { 's.publicHealth': 0.5 } } },
        { label: 'Apartments above shops', w: 1, add: { m: { 's.supply': 0.5 } } },
      ]),
    ]),
  designed('s2-moveRural', 'economy', 'Pay people to move to small towns', 'Cash, and student loans paid down, for remote workers and nurses who settle in rural counties.',
    { cost: 2, ind: { economy: 0.3 }, m: { 's.rural': 4, 'x.movers': 0.2 }, appeal: { young: 0.4, seniors: -0.2 } }, [
      level('amount', 'Paid per family', 5, 25, 5, 10, '$k'),
      pick('who', 'For', [{ label: 'Anyone who moves in' }, { label: 'Only jobs that are short: nurses, teachers, tradespeople', c: 0.8, e: 1.1, add: { m: { 's.ruralCare': 1 } } }]),
    ]),
  designed('s2-processing', 'economy', 'Food processing grants', 'Small slaughterhouses, dairies and mills so farmers can sell closer to home.',
    { cost: 3, ind: { economy: 0.4 }, m: { 's.rural': 5, 's.farmland': 1 }, stake: { farm: 4 } }, [
      multi('what', 'Plants', [{ label: 'Meat processing', w: 1 }, { label: 'Dairy and cheese', w: 1 }, { label: 'Grain and flour mills', w: 0.6 }]),
      pick('owned', 'Owned by', [{ label: 'Anyone' }, { label: 'Farmer co-ops first', e: 1.05, econ: -0.1, add: { stake: { farm: 1 } } }]),
    ]),
  prog('s2-ruralHire', 'economy', 'Move state offices out of the capital', 'New state agency offices go to struggling small cities.',
    { cost: 1, m: { 's.rural': 3, 's.towns': 1 }, appeal: { seniors: 0.3 }, stake: { cityWorkers: -1 } }),

  // =====================================================================
  // ENVIRONMENT: power
  // =====================================================================
  designed('s2-rateRules', 'environment', 'How utilities are paid', 'The utility commission’s rules for what power companies may charge.',
    { ind: { economy: 0.4 }, m: { 's.power': 6 }, appeal: { workers: 0.6, middle: 0.6, seniors: 0.4 }, stake: { chamber: 1 } }, [
      pick('model', 'Pay utilities for', [
        { label: 'What they build, plus a profit', note: 'They build a lot.', e: 0.3 },
        { label: 'Results: reliability, cost and service', e: 1.2 },
      ], 1),
      pick('profit', 'Allowed profit', [
        { label: 'Generous, to attract investment', e: 0.7, econ: 0.2, add: { m: { 's.power': 1 }, stake: { chamber: 1 } } },
        { label: 'The national average' },
        { label: 'Cut to the bone', note: 'Lower bills now. Investors grumble and upgrades slow.', e: 1.2, h: 1.5, econ: -0.2, add: { stake: { chamber: -2 } } },
      ], 1),
      pick('commission', 'The commission', [
        { label: 'Appointed by the governor' },
        { label: 'Elected by voters', note: 'Answerable to ratepayers. And to the campaign donors.', e: 1, h: 1.2, add: { m: { 's.openness': 1 } } },
      ]),
    ], { pos: { econ: -0.2 } }),
  designed('s2-lowIncomeRates', 'environment', 'Discount rates for poor households', 'Lower power and gas bills for families who cannot afford them, spread over everyone else’s bill.',
    { cost: 1, ind: { safetyNet: 0.6 }, m: { 's.power': 4, 's.poverty': 1 }, appeal: { workers: 0.8, seniors: 0.6, middle: -0.3 }, stake: { charities: 2 } }, [
      level('discount', 'Discount', 10, 50, 5, 25, '%'),
      pick('enroll', 'Enrollment', [{ label: 'Apply to the utility' }, { label: 'Automatic for anyone on food stamps or Medicaid', e: 1.3, c: 1.3 }]),
    ], { pos: { econ: -0.3 } }),
  designed('s2-gridHardening', 'environment', 'Storm-proof the grid', 'Burying lines, trimming trees and building backup where storms knock power out.',
    { cost: 6, ind: { roads: 0.6, economy: 0.3 }, m: { 's.power': 6 }, appeal: { seniors: 0.4, middle: 0.4 }, stake: { labor: 2 } }, [
      pick('how', 'How', [
        { label: 'Tree trimming and stronger poles', c: 0.5, e: 0.6 },
        { label: 'Bury the worst lines' },
        { label: 'Bury lines and build microgrids for hospitals and shelters', c: 1.6, e: 1.3, add: { m: { 's.ruralCare': 1 } } },
      ], 1),
      pick('pay', 'Paid by', [{ label: 'Ratepayers' , add: { appeal: { middle: -0.3 } } }, { label: 'State bonds', c: 0.6, add: { m: { 'x.credit': -0.5 } } }]),
    ]),
  prog('s2-transmission', 'environment', 'Fast-track power lines', 'One state permit, with a deadline, for new transmission lines.',
    { m: { 's.power': 4, 's.cleanEnergy': 4 }, appeal: { owners: -0.3 }, stake: { greens: 1, farm: -2, labor: 2 } }, { pos: { econ: 0.2 } }),
  choice('s2-publicPower', 'environment', 'Who owns the utilities', 'Investor-owned power companies, or the public.', [
    { label: 'Investor-owned only', econ: 0.5, m: { 's.power': -1 }, stake: { chamber: 2 } },
    { label: 'Towns may form public power', econ: -0.2, m: { 's.power': 2, 's.towns': 1 } },
    { label: 'The state buys out the utilities', note: 'Rates set by a public authority. Billions in bonds to buy them.', econ: -1, cost: 10, m: { 's.power': 4, 's.cleanEnergy': 2, 'x.credit': -2 }, appeal: { workers: 0.6, business: -1 }, stake: { chamber: -4, labor: 2, greens: 2 } },
  ], 0),
  choice('s2-netMetering', 'environment', 'Rooftop solar credit', 'What utilities pay for the power from people’s rooftops.', [
    { label: 'The full retail rate', note: 'Rooftops boom, and the grid’s cost falls on those without panels.', econ: -0.3, m: { 's.cleanEnergy': 4, 's.power': -3 }, appeal: { affluent: 0.6, workers: -0.3 }, stake: { greens: 3 } },
    { label: 'A reduced rate', econ: 0 },
    { label: 'What the utility saves, no more', econ: 0.4, m: { 's.cleanEnergy': -3, 's.power': 2 }, appeal: { affluent: -0.4 }, stake: { greens: -3, chamber: 1 } },
  ], 1),

  // ---------- environment: clean energy ----------
  designed('s2-cleanStandard', 'environment', 'Clean electricity standard', 'A legal target for the share of the state’s power that is carbon-free.',
    { ind: { environment: 3 }, m: { 's.cleanEnergy': 12, 's.power': -4 }, appeal: { young: 1.5, affluent: 0.4, workers: -0.4 }, stake: { greens: 5, chamber: -2, labor: 1 } }, [
      level('target', 'Carbon-free by 2040', 30, 100, 10, 70, '%'),
      multi('counts', 'What counts', [
        { label: 'Wind and solar', w: 2 },
        { label: 'Hydro', w: 0.8 },
        { label: 'Nuclear', w: 1.2, soc: 0.1, add: { m: { 's.power': 2 }, stake: { labor: 1, greens: -1 } } },
        { label: 'Gas with carbon capture', w: 0.6, econ: 0.2, add: { stake: { greens: -2, chamber: 1 } } },
      ], [0, 1, 2]),
    ], { pos: { econ: -0.5 } }),
  designed('s2-capInvest', 'environment', 'Cap and invest', 'A falling cap on carbon from power plants and fuels; companies buy allowances.',
    { rev: 25, ind: { environment: 2.5, economy: -0.5 }, m: { 's.cleanEnergy': 7, 's.power': -4 }, appeal: { young: 1.2, business: -1.2, workers: -0.4 }, stake: { greens: 4, chamber: -3 } }, [
      level('cut', 'Cap falls each year', 1, 6, 0.5, 3, '%'),
      pick('auction', 'Allowances', [
        { label: 'Mostly given free to polluters', r: 0.2, h: 0.5, econ: 0.3 },
        { label: 'Auctioned' },
      ], 1),
      pick('use', 'Money goes to', [
        { label: 'The general budget' },
        { label: 'Rebates on everyone’s power bill', r: 0.2, add: { m: { 's.power': 3 }, appeal: { workers: 0.6 } } },
        { label: 'Clean energy and transit', r: 0.3, add: { m: { 's.cleanEnergy': 3 }, stake: { greens: 2 } } },
      ]),
    ], { pos: { econ: -0.6 }, purse: true }),
  designed('s2-communitySolar', 'environment', 'Community solar', 'Shares in a local solar farm for renters and anyone without a roof of their own.',
    { cost: 1, ind: { environment: 0.8 }, m: { 's.cleanEnergy': 5, 's.power': 1 }, appeal: { renters: 0.4, young: 0.4 }, stake: { greens: 2, farm: 1 } }, [
      level('mw', 'Megawatts per 100,000 people', 2, 20, 2, 8, ''),
      pick('who', 'First shares for', [{ label: 'Anyone' }, { label: 'Low-income households, at a discount', c: 1.5, add: { m: { 's.poverty': 1 } } }]),
    ]),
  choice('s2-gasHookups', 'environment', 'Gas in new buildings', 'Whether new buildings may use gas for heat and cooking.', [
    { label: 'Towns may not ban gas', soc: 0.3, m: { 's.cleanEnergy': -2, 's.towns': -1 }, appeal: { business: 0.3 }, stake: { greens: -2, builders: 1 } },
    { label: 'Towns decide', soc: 0 },
    { label: 'All-electric new buildings statewide', note: 'Heat pumps and induction stoves. Builders and restaurants object.', econ: -0.5, m: { 's.cleanEnergy': 5, 's.power': -1, 's.supply': -1 }, appeal: { young: 0.6, business: -0.6 }, stake: { greens: 3, builders: -2 } },
  ], 1),
  designed('s2-evRebates', 'environment', 'Electric car rebates and chargers', 'Money off an electric car and chargers along every highway.',
    { cost: 4, ind: { environment: 0.8 }, m: { 's.cleanEnergy': 4, 's.highways': 0.5 }, appeal: { young: 0.4, affluent: 0.4, workers: -0.2 }, stake: { greens: 2 } }, [
      level('rebate', 'Rebate', 0, 5000, 500, 2500, '$'),
      pick('who', 'Rebates for', [{ label: 'Anyone' }, { label: 'Incomes under $100,000, used cars too', c: 0.8, e: 1, econ: -0.1, add: { appeal: { workers: 0.4, affluent: -0.3 } } }]),
    ], { pos: { econ: -0.3 } }),

  // ---------- environment: water and air ----------
  designed('s2-drought', 'environment', 'Drought rules', 'Who cuts back, and by how much, when the water runs short.',
    { cost: 1, ind: { environment: 1 }, m: { 's.water': 6 }, appeal: { middle: -0.3 }, stake: { greens: 2, farm: -1 } }, [
      pick('who', 'Cuts fall on', [
        { label: 'Lawns and pools only', e: 0.5, h: 0.4 },
        { label: 'Cities and suburbs', add: { appeal: { middle: -0.3, affluent: -0.3 } } },
        { label: 'Farms too, by share of use', e: 1.6, h: 1.6, add: { stake: { farm: -3 }, m: { 's.farmland': -1 } } },
      ], 1),
      pick('how', 'Enforced by', [{ label: 'Pleas and publicity', e: 0.5 }, { label: 'Higher prices for heavy users' }, { label: 'Fines and flow limits', e: 1.25, h: 1.4 }], 1),
    ]),
  choice('s2-waterRights', 'environment', 'Water rights', 'How the state decides who may take water from rivers and aquifers.', [
    { label: 'First in time, first in right', econ: 0.3, m: { 's.water': -2, 's.farmland': 2 }, stake: { farm: 3, greens: -2 } },
    { label: 'Rights may be bought and sold', note: 'Water moves to whoever pays most: cities, mostly.', econ: 0.7, m: { 's.water': 2, 's.farmland': -2, 's.newBiz': 1 }, stake: { farm: -2, chamber: 2 } },
    { label: 'A public trust, with limits on pumping', econ: -0.6, m: { 's.water': 6, 's.farmland': -2 }, stake: { greens: 4, farm: -4 } },
  ], 0),
  designed('s2-groundwater', 'environment', 'Groundwater limits', 'Meters on big wells, and a ceiling on pumping from aquifers that are running down.',
    { cost: 1, ind: { environment: 1 }, m: { 's.water': 7, 's.farmland': -1 }, stake: { greens: 3, farm: -3 } }, [
      level('cut', 'Pumping cut', 0, 40, 5, 15, '%'),
      multi('who', 'Covered', [{ label: 'Farm wells', w: 2, add: { stake: { farm: -1 } } }, { label: 'Industry', w: 1, add: { appeal: { business: -0.3 } } }, { label: 'Town water systems', w: 1, add: { m: { 's.towns': -1 } } }]),
    ]),
  designed('s2-waterLoans', 'environment', 'Clean water loans for towns', 'Cheap loans and grants for treatment plants, lead pipes and sewers.',
    { cost: 4, ind: { environment: 0.8, health: 0.4, roads: 0.4 }, m: { 's.water': 6, 's.towns': 2, 's.publicHealth': 1 }, stake: { builders: 2, labor: 1 } }, [
      level('size', 'Per resident a year', 2, 20, 2, 8, '$'),
      pick('terms', 'Terms', [{ label: 'Low-interest loans' }, { label: 'Grants for the poorest towns', c: 1.3, e: 1.1, econ: -0.1 }]),
    ]),
  designed('s2-pfas', 'environment', 'Forever chemicals in drinking water', 'A state limit on PFAS in tap water, and who pays to filter it out.',
    { cost: 2, ind: { health: 0.6, environment: 0.6 }, m: { 's.water': 5, 's.publicHealth': 2, 's.towns': -1 }, stake: { greens: 3, chamber: -1 } }, [
      pick('limit', 'Limit', [
        { label: 'The federal limit', e: 0.5, h: 0.5 },
        { label: 'Half the federal limit', e: 1.25, h: 1.5 },
      ]),
      pick('pay', 'Paid by', [{ label: 'Water customers' , add: { appeal: { middle: -0.3 } } }, { label: 'The manufacturers, by suing them', c: 0.5, e: 0.9, econ: -0.2, add: { appeal: { business: -0.3 } } }]),
    ]),
  designed('s2-runoff', 'environment', 'Farm runoff', 'Rules on fertilizer and manure that drains into rivers and lakes.',
    { cost: 2, ind: { environment: 1.2 }, m: { 's.water': 6, 's.farmland': -1 }, appeal: { affluent: 0.3 }, stake: { greens: 3, farm: -2 } }, [
      pick('rule', 'Rule', [
        { label: 'Voluntary, with cost share', note: 'Farmers who want to, do.', e: 0.5, h: 0.2, c: 1.2, add: { stake: { farm: 2 } } },
        { label: 'Buffer strips along streams required' },
        { label: 'Nutrient limits per farm, with permits', e: 1.4, h: 1.7, add: { stake: { farm: -2 } } },
      ], 1),
    ]),
  designed('s2-floodplains', 'environment', 'Flood resilience', 'Buying out homes that flood again and again, and restoring floodplains.',
    { cost: 3, ind: { environment: 0.6, safety: 0.3 }, m: { 's.water': 4, 's.towns': 1 }, appeal: { seniors: 0.2 }, stake: { greens: 2 } }, [
      pick('how', 'How', [
        { label: 'Voluntary buyouts' },
        { label: 'No new building in the 100-year floodplain', c: 0.6, h: 1.5, add: { m: { 's.supply': -1 }, stake: { builders: -2 } } },
      ]),
    ]),

  // =====================================================================
  // CIVIC: towns
  // =====================================================================
  designed('s2-revenueSharing', 'civic', 'Revenue sharing with towns', 'A fixed share of state taxes goes to cities and towns every year, by formula.',
    { cost: 20, ind: { trust: 0.6, roads: 0.6, schools: 0.3 }, m: { 's.towns': 8, 's.lowTaxes': 1 }, appeal: { middle: 0.6, seniors: 0.4 }, stake: { cityWorkers: 2 } }, [
      level('share', 'Share of state taxes', 1, 10, 0.5, 4, '%'),
      pick('formula', 'Split', [
        { label: 'Per person' },
        { label: 'By need: poverty and low property wealth', e: 1.1, econ: -0.2, add: { appeal: { affluent: -0.3, workers: 0.4 } } },
        { label: 'Rewarding towns that keep property taxes down', econ: 0.2, add: { m: { 's.lowTaxes': 1 } } },
      ]),
    ], { purse: true }),
  choice('s2-preemption', 'civic', 'Preemption of local rules', 'How much the state overrides what towns may decide for themselves.', [
    { label: 'Broad preemption', note: 'One set of rules statewide on wages, guns, rents, bags and plastic straws.', econ: 0.6, soc: 0.3, ind: { trust: -0.4 }, m: { 's.towns': -5, 's.bizClimate': 2 }, appeal: { business: 1, young: -0.6 }, stake: { chamber: 4, cityWorkers: -2 } },
    { label: 'Case by case', econ: 0 },
    { label: 'Home rule written into law', note: 'Cities may pass what they like, and a patchwork for businesses.', econ: -0.4, soc: -0.2, m: { 's.towns': 5, 's.bizClimate': -2 }, appeal: { young: 0.4, business: -0.6 }, stake: { chamber: -3, cityWorkers: 2 } },
  ], 1),
  designed('s2-receivership', 'civic', 'State takeover of broke towns', 'A state manager for cities that cannot pay their bills.',
    { cost: 2, ind: { trust: -0.4 }, m: { 's.towns': 6, 'x.credit': 1 }, appeal: { business: 0.4 }, stake: { cityWorkers: -2 } }, [
      pick('trigger', 'Triggered by', [
        { label: 'A missed bond payment', e: 0.5, h: 0.5 },
        { label: 'Two years of deficits' },
        { label: 'Any warning sign the state sees', e: 1.2, h: 1.4 },
      ], 1),
      pick('powers', 'The manager may', [
        { label: 'Advise and approve the budget', e: 0.6, h: 0.4 },
        { label: 'Run the budget' },
        { label: 'Run everything and void union contracts', note: 'Fast fixes, and residents lose their vote on their own city.', e: 1.3, h: 2, econ: 0.4, add: { stake: { labor: -3, cityWorkers: -3 }, ind: { trust: -0.6 } } },
      ], 1),
    ], { pos: { econ: 0.3 } }),
  designed('s2-consolidate', 'civic', 'Merge small towns and districts', 'Bonuses for towns and school districts that merge or share services.',
    { cost: 3, ind: { trust: 0.2 }, m: { 's.towns': 5, 's.lowTaxes': 1 }, appeal: { business: 0.3, seniors: -0.3 }, stake: { cityWorkers: -1 } }, [
      level('bonus', 'Bonus per resident of the merged town', 25, 200, 25, 75, '$'),
      multi('what', 'For', [
        { label: 'Shared dispatch, assessors and clerks', w: 1 },
        { label: 'Merged school districts', w: 1.2, h: 1.6, add: { stake: { parents: -1 } } },
        { label: 'Merged towns', w: 1, h: 1.4 },
      ], [0, 1]),
    ], { pos: { econ: 0.2 } }),
  choice('s2-levyLimit', 'civic', 'Cap on local property taxes', 'How fast towns may raise the property tax levy.', [
    { label: 'No cap', econ: -0.3 },
    { label: '2% a year, voters may override', econ: 0.4, m: { 's.towns': -3, 's.lowTaxes': 3 }, appeal: { middle: 1, seniors: 1 }, stake: { cityWorkers: -2, teachers: -1 } },
    { label: 'A hard 2% cap', econ: 0.8, ind: { schools: -0.6 }, m: { 's.towns': -7, 's.lowTaxes': 5 }, appeal: { middle: 1.5, seniors: 1.5, affluent: 0.6 }, stake: { cityWorkers: -4, teachers: -3 } },
  ], 0),
  prog('s2-mandates', 'civic', 'No unfunded mandates', 'If the state orders towns to do something, the state pays for it.',
    { cost: 5, ind: { trust: 0.4 }, m: { 's.towns': 5 }, appeal: { middle: 0.3, seniors: 0.3 } }, { pos: { econ: 0.2 }, purse: true }),

  // ---------- civic: open government ----------
  designed('s2-publicRecords', 'civic', 'Public records law', 'What anyone may ask the government to see, and how fast it must answer.',
    { cost: 1, ind: { trust: 1.2 }, m: { 's.openness': 7 }, appeal: { young: 0.4, middle: 0.3 } }, [
      multi('covers', 'Covers', [
        { label: 'State agencies', w: 1.2 },
        { label: 'The legislature', w: 1 },
        { label: 'The governor’s office', w: 1 },
        { label: 'Police discipline records', w: 0.8, add: { stake: { police: -2 } } },
        { label: 'Texts and private emails about public business', w: 0.6 },
      ], [0, 3]),
      pick('deadline', 'Answer within', [
        { label: 'A reasonable time', e: 0.5, h: 0.4 },
        { label: '20 business days' },
        { label: '10 days, with fees waived and penalties for stalling', c: 1.8, e: 1.25, h: 1.3 },
      ], 1),
    ], { pos: { soc: -0.1 } }),
  designed('s2-lobbying', 'civic', 'Lobbying disclosure', 'Who is paid to influence the state, by whom, and how much.',
    { cost: 0.5, ind: { trust: 0.8 }, m: { 's.openness': 5 }, stake: { chamber: -1 } }, [
      multi('who', 'Must report', [
        { label: 'Lobbyists of the legislature', w: 1 },
        { label: 'Lobbyists of agencies and the governor', w: 1 },
        { label: 'Their clients and fees', w: 1, add: { stake: { chamber: -1, patron: -1 } } },
        { label: 'Paid grassroots campaigns', w: 0.6 },
      ], [0, 1]),
      pick('often', 'How often', [{ label: 'Twice a year', e: 0.7 }, { label: 'Monthly, online' }, { label: 'Within 48 hours of any meeting', e: 1.3, h: 1.5 }], 1),
    ]),
  choice('s2-balancedBudget', 'civic', 'Balanced budget rule', 'How honestly the state must balance its books.', [
    { label: 'Balanced on paper', note: 'Shifted payments and one-time money paper over the gap.', econ: -0.2, cost: -10, m: { 's.openness': -2, 'x.credit': -2 } },
    { label: 'Balanced, with a few tricks allowed', econ: 0 },
    { label: 'Balanced by accounting standards, every year', note: 'Lenders love it. Some years it means cuts.', econ: 0.4, cost: 12, m: { 's.openness': 4, 'x.credit': 4 }, appeal: { business: 0.4 } },
  ], 1, { purse: true }),
  designed('s2-debtLimit', 'civic', 'State debt limit', 'A ceiling on how much of the budget may go to paying off what the state borrowed.',
    { m: { 's.openness': 3, 'x.credit': 3 }, ind: { roads: -0.3 }, appeal: { affluent: 0.3, seniors: 0.3 }, stake: { builders: -1 } }, [
      pick('cap', 'Debt payments capped at', [
        { label: '10% of revenue', e: 0.5, h: 0.4 },
        { label: '6% of revenue' },
        { label: '4% of revenue, and voters approve every bond', e: 1.4, h: 1.6, econ: 0.2, add: { stake: { builders: -1 } } },
      ], 1),
    ], { pos: { econ: 0.3 } }),
  prog('s2-checkbook', 'civic', 'Open checkbook', 'Every state payment, contract and salary posted online.',
    { cost: 0.5, ind: { trust: 0.6 }, m: { 's.openness': 4 }, appeal: { middle: 0.3 }, stake: { cityWorkers: -0.5 } }),
  designed('s2-revolvingDoor', 'civic', 'Revolving door limits', 'How long before a lawmaker or official may lobby the people they used to work with.',
    { ind: { trust: 0.8 }, m: { 's.openness': 4 }, appeal: { middle: 0.3, young: 0.3 }, stake: { chamber: -1 } }, [
      level('years', 'Waiting period', 1, 5, 1, 2, ' years'),
      multi('who', 'Applies to', [{ label: 'Lawmakers', w: 1 }, { label: 'Agency heads', w: 1 }, { label: 'Senior staff', w: 0.8 }], [0, 1]),
    ]),

  // ---------- civic: elections ----------
  designed('s2-contributionLimits', 'civic', 'Campaign contribution limits', 'How much anyone may give a candidate for state office.',
    { ind: { trust: 1 }, m: { 's.elections': 5, 's.openness': 1 }, appeal: { young: 0.4, middle: 0.3, affluent: -0.3 }, stake: { patron: -3, chamber: -1 } }, [
      pick('limit', 'Limit per election', [
        { label: '$10,000', e: 0.4, h: 0.3 },
        { label: '$2,500' },
        { label: '$500', e: 1.3, h: 1.6 },
      ], 1),
      multi('bans', 'Also banned', [
        { label: 'Gifts from corporations', w: 1, add: { stake: { chamber: -1 } } },
        { label: 'Gifts from state contractors', w: 0.8 },
        { label: 'Gifts during the legislative session', w: 0.5 },
      ], [1]),
    ], { pos: { econ: -0.2 } }),
  designed('s2-publicFinancing', 'civic', 'Public financing of campaigns', 'Public money for candidates who take small donations.',
    { cost: 2, ind: { trust: 0.8 }, m: { 's.elections': 6 }, appeal: { young: 0.6, seniors: -0.3, affluent: -0.2 }, stake: { patron: -2 } }, [
      pick('how', 'How', [
        { label: 'Small donations matched six to one' },
        { label: 'Vouchers every voter can give a candidate', c: 1.3, e: 1.1 },
        { label: 'A flat grant to candidates who qualify', c: 0.9, e: 0.9 },
      ]),
      multi('races', 'For', [{ label: 'Governor and statewide offices', w: 1 }, { label: 'The legislature', w: 1.5 }]),
    ], { pos: { econ: -0.3 } }),
  choice('s2-voterId', 'civic', 'Voter ID', 'What a voter must show at the polls.', [
    { label: 'Signature only', soc: -0.6, m: { 's.elections': 2 }, appeal: { young: 0.4, seniors: -0.6 } },
    { label: 'ID requested, other proof allowed', soc: 0 },
    { label: 'Strict photo ID', note: 'Popular in polls. Some voters without a license are turned away.', soc: 0.7, cost: 1, m: { 's.elections': -2 }, ind: { trust: 0.3 }, appeal: { seniors: 0.8, middle: 0.4, young: -0.8, workers: -0.3 } },
  ], 1),
  designed('s2-earlyVoting', 'civic', 'Early and mail voting', 'How many days and ways there are to vote.',
    { cost: 1.5, m: { 's.elections': 6 }, appeal: { young: 0.8, workers: 0.6, seniors: 0.2 }, stake: { labor: 1 } }, [
      level('days', 'Days of early voting', 0, 30, 2, 14, ''),
      pick('mail', 'Mail ballots', [
        { label: 'With an excuse only', e: 0.6, soc: 0.3, add: { appeal: { seniors: 0.3 } } },
        { label: 'Anyone may ask' },
        { label: 'Mailed to every voter', note: 'Turnout rises. So do claims of fraud.', c: 1.6, e: 1.3, h: 1.4, soc: -0.3, add: { appeal: { seniors: -0.3 } } },
      ], 1),
      pick('boxes', 'Drop boxes', [{ label: 'None', soc: 0.2 }, { label: 'One per county' }, { label: 'One per 15,000 voters', c: 1.2, e: 1.1 }], 1),
    ], { pos: { soc: -0.3 } }),
  designed('s2-autoRegister', 'civic', 'Automatic voter registration', 'Anyone who deals with a state agency is registered to vote, unless they decline.',
    { cost: 0.5, m: { 's.elections': 5 }, appeal: { young: 0.6 } }, [
      multi('where', 'At', [
        { label: 'The motor vehicles office', w: 2 },
        { label: 'Medicaid and benefits offices', w: 1, soc: -0.1 },
        { label: 'State universities', w: 0.6, add: { appeal: { young: 0.3 } } },
      ], [0]),
      pick('opt', 'Voters', [{ label: 'Must opt in', e: 0.4, h: 0.2 }, { label: 'May opt out' }], 1),
    ], { pos: { soc: -0.3 } }),
  designed('s2-audits', 'civic', 'Election audits', 'Checking the machines’ count against the paper ballots after every election.',
    { cost: 0.5, ind: { trust: 1 }, m: { 's.elections': 4 }, appeal: { seniors: 0.3, middle: 0.3 } }, [
      pick('kind', 'Kind', [
        { label: 'A few random precincts', e: 0.6 },
        { label: 'Risk-limiting audits statewide' },
        { label: 'A full hand count', note: 'Slow and expensive, and people are sure.', c: 6, e: 1.1, soc: 0.3, add: { ind: { trust: 0.3 } } },
      ], 1),
    ]),
  designed('s2-pollWorkers', 'civic', 'Pay poll workers', 'Better pay and training, so there are enough of them on election day.',
    { cost: 0.4, ind: { trust: 0.3 }, m: { 's.elections': 3, 's.towns': 0.5 }, appeal: { seniors: 0.4 } }, [
      level('pay', 'Pay for the day', 100, 400, 25, 200, '$'),
      pick('students', 'High school students may serve', [{ label: 'No' }, { label: 'Yes, from sixteen', e: 1.1, add: { appeal: { young: 0.3 } } }], 1),
    ]),
  choice('s2-primaries', 'civic', 'How primaries work', 'Who may vote in party primaries, and how winners are chosen.', [
    { label: 'Closed: party members only', soc: 0.2, m: { 's.elections': -1 } },
    { label: 'Open to any voter', soc: 0, m: { 's.elections': 1 } },
    { label: 'Top two, any party', m: { 's.elections': 2 }, appeal: { middle: 0.3 } },
    { label: 'Ranked choice', note: 'Candidates court second choices. Party leaders lose control.', soc: -0.2, cost: 0.5, m: { 's.elections': 4 }, appeal: { young: 0.6, seniors: -0.3 } },
  ], 0),
];

/** Which part of its area each state measure belongs to, where its scores alone don't say. */
export const STATE_TOPIC: Record<string, string> = {
  's-income': 's.lowTaxes', 's-sales': 's.lowTaxes', 's-business': 's.bizClimate',
  's-police': 's.troopers', 's-guns': 's.crime',
  's-health': 's.publicHealth', 's-abortion': 's.coverage',
  's-social': 's.families', 's-stateContract': 's.wages',
  's-rent': 's.affordability', 's-housing': 's.affordability', 's-firstHome': 's.affordability',
  's-schools': 's.k12', 's-university': 's.university',
  's-parks': 's.stateParks',
  's-roads': 's.highways', 's-transit': 's.rail', 's-gasTax': 's.highways', 's-port': 's.rail', 's-broadband': 's.rail',
  's-regulation': 's.newBiz', 's-econdev': 's.jobs', 's-cannabis': 's.newBiz', 's-gambling': 's.jobs',
  's-immigration': 's.towns', 's-pension': 's.openness', 's-rainyDay': 's.openness',
  // second wave
  's2-circuitBreaker': 's.lowTaxes', 's2-eitc': 's.lowTaxes', 's2-indexBrackets': 's.lowTaxes', 's2-serviceTax': 's.lowTaxes',
  's2-groceryTax': 's.lowTaxes', 's2-taxLimit': 's.lowTaxes', 's2-amnesty': 's.lowTaxes',
  's2-dataCenters': 's.bizClimate', 's2-rdCredit': 's.bizClimate', 's2-apportion': 's.bizClimate', 's2-taxPortal': 's.bizClimate', 's2-minTax': 's.bizClimate',
  's2-redFlag': 's.crime', 's2-cvi': 's.crime', 's2-gunPurchase': 's.crime', 's2-taskForce': 's.crime', 's2-theftLine': 's.crime', 's2-victims': 's.crime',
  's2-parole': 's.prisons', 's2-prisonEd': 's.prisons', 's2-privatePrisons': 's.prisons', 's2-solitary': 's.prisons', 's2-medParole': 's.prisons',
  's2-trooperHiring': 's.troopers', 's2-bodyCams': 's.troopers', 's2-decertify': 's.troopers', 's2-highwayPatrol': 's.troopers', 's2-crimeLabIndependence': 's.troopers',
  's2-continuous': 's.coverage', 's2-medicaidRules': 's.coverage', 's2-publicOption': 's.coverage', 's2-drugBoard': 's.coverage', 's2-medicalDebt': 's.coverage', 's2-kidsCover': 's.coverage',
  's2-ruralHospitals': 's.ruralCare', 's2-scope': 's.ruralCare', 's2-con': 's.ruralCare', 's2-loanRepay': 's.ruralCare', 's2-ems': 's.ruralCare', 's2-ruralResidency': 's.ruralCare',
  's2-opioidMoney': 's.publicHealth', 's2-crisis': 's.publicHealth', 's2-vaccines': 's.publicHealth', 's2-tobacco': 's.publicHealth', 's2-healthDepts': 's.publicHealth',
  's2-tanf': 's.poverty', 's2-snapRules': 's.poverty', 's2-babyBonds': 's.poverty', 's2-shutoffs': 's.poverty', 's2-cliff': 's.poverty', 's2-guaranteedIncome': 's.poverty',
  's2-licensing': 's.wages', 's2-wageTheft': 's.wages', 's2-workersComp': 's.wages', 's2-publicBargaining': 's.wages', 's2-scheduling': 's.wages',
  's2-sickDays': 's.families', 's2-childcareSystem': 's.families', 's2-caregivers': 's.families', 's2-foster': 's.families',
  's2-tenantLaw': 's.affordability', 's2-lihtc': 's.affordability', 's2-manufactured': 's.affordability', 's2-rentVouchers': 's.affordability', 's2-realEstateTransfer': 's.affordability',
  's2-byRight': 's.supply', 's2-adu': 's.supply', 's2-builderRemedy': 's.supply', 's2-shotClock': 's.supply', 's2-envReview': 's.supply', 's2-stateLand': 's.supply',
  's2-supportive': 's.homeless', 's2-camping': 's.homeless', 's2-shelters': 's.homeless', 's2-discharge': 's.homeless', 's2-rapidRehousing': 's.homeless',
  's2-schoolFormula': 's.k12', 's2-esa': 's.k12', 's2-reading': 's.k12', 's2-charterCap': 's.k12', 's2-teacherPipeline': 's.k12',
  's2-uniOutcomes': 's.university', 's2-promise': 's.university', 's2-tenure': 's.university', 's2-research': 's.university', 's2-transfer': 's.university',
  's2-dualEnroll': 's.workforce', 's2-sectorTraining': 's.workforce', 's2-careerTech': 's.workforce', 's2-adultEd': 's.workforce', 's2-noDegree': 's.workforce', 's2-shortGrants': 's.workforce',
  's2-parkFees': 's.stateParks', 's2-newParks': 's.stateParks', 's2-rangers': 's.stateParks', 's2-parkConcessions': 's.stateParks', 's2-hunting': 's.stateParks',
  's2-currentUse': 's.farmland', 's2-farmEasements': 's.farmland', 's2-rightToFarm': 's.farmland', 's2-solarSiting': 's.farmland', 's2-newFarmers': 's.farmland', 's2-stateForests': 's.farmland', 's2-foreignLand': 's.farmland',
  's2-tourismOffice': 's.tourism', 's2-historicCredit': 's.tourism', 's2-bigEvents': 's.tourism', 's2-scenicByways': 's.tourism', 's2-craftBeverage': 's.tourism', 's2-outdoorEconomy': 's.tourism',
  's2-p3': 's.highways', 's2-evFee': 's.highways', 's2-mileageFee': 's.highways', 's2-fixFirst': 's.highways', 's2-speed': 's.highways', 's2-winterRoads': 's.highways',
  's2-bridgeBonds': 's.bridges', 's2-bridgeInspect': 's.bridges', 's2-localBridges': 's.bridges', 's2-culverts': 's.bridges', 's2-bridgeTolls': 's.bridges', 's2-designBuild': 's.bridges',
  's2-intercityRail': 's.rail', 's2-transitAid': 's.rail', 's2-freightRail': 's.rail', 's2-intercityBus': 's.rail',
  's2-clawbacks': 's.jobs', 's2-prevailingWage': 's.jobs', 's2-unemployment': 's.jobs', 's2-warn': 's.jobs', 's2-buyLocal': 's.jobs', 's2-workShare': 's.jobs',
  's2-ventureFund': 's.newBiz', 's2-regReview': 's.newBiz', 's2-bizOneStop': 's.newBiz', 's2-sandbox': 's.newBiz',
  's2-broadbandGrants': 's.rural', 's2-ruralMainStreet': 's.rural', 's2-moveRural': 's.rural', 's2-processing': 's.rural', 's2-ruralHire': 's.rural',
  's2-rateRules': 's.power', 's2-lowIncomeRates': 's.power', 's2-gridHardening': 's.power', 's2-transmission': 's.power', 's2-publicPower': 's.power', 's2-netMetering': 's.power',
  's2-cleanStandard': 's.cleanEnergy', 's2-capInvest': 's.cleanEnergy', 's2-communitySolar': 's.cleanEnergy', 's2-gasHookups': 's.cleanEnergy', 's2-evRebates': 's.cleanEnergy',
  's2-drought': 's.water', 's2-waterRights': 's.water', 's2-groundwater': 's.water', 's2-waterLoans': 's.water', 's2-pfas': 's.water', 's2-runoff': 's.water', 's2-floodplains': 's.water',
  's2-revenueSharing': 's.towns', 's2-preemption': 's.towns', 's2-receivership': 's.towns', 's2-consolidate': 's.towns', 's2-levyLimit': 's.towns', 's2-mandates': 's.towns',
  's2-publicRecords': 's.openness', 's2-lobbying': 's.openness', 's2-balancedBudget': 's.openness', 's2-debtLimit': 's.openness', 's2-checkbook': 's.openness', 's2-revolvingDoor': 's.openness',
  's2-contributionLimits': 's.elections', 's2-publicFinancing': 's.elections', 's2-voterId': 's.elections', 's2-earlyVoting': 's.elections', 's2-autoRegister': 's.elections', 's2-audits': 's.elections', 's2-pollWorkers': 's.elections', 's2-primaries': 's.elections',
};
