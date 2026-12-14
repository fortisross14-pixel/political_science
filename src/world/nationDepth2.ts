// Federal level, second wave: more ways to act in every part of every area. Most are designed:
// how much, who qualifies, who runs it, how fast it phases in and how hard it is enforced.
// Money is $ per resident of the country per year (`cost`, `rev`): $1 billion a year is about $3.
// `m` moves the nation's finer scores (`n.<id>`) and its headline numbers (`x.<id>`, see macro.ts).
import { choice, designed, level, multi, PENALTY, pick, prog } from './measures';
import type { DesignDim, DesignItem, Lever } from './types';

/** Who carries out a federal program. */
const FED_RUN = (agency: string, extra: DesignItem[] = []): DesignDim => pick('runBy', 'Who runs it', [
  { label: agency, note: 'One national program with one set of rules.', add: { stake: { cityWorkers: 1 } } },
  { label: 'The states, with federal money', note: 'Fifty versions: closer to the ground, uneven in results.', c: 0.92, e: 0.9, econ: 0.15, add: { m: { 'n.states': 2 } } },
  { label: 'Private contractors', note: 'Quick to start and cheaper on paper. Harder to hold to account.', c: 0.85, e: 0.88, k: 0.7, econ: 0.25, add: { ind: { trust: -0.4 }, stake: { cityWorkers: -1.5 } } },
  ...extra,
]);
/** How fast it takes hold. */
const PHASE: DesignDim = pick('phase', 'Phase-in', [
  { label: 'At once', note: 'Felt this year by everyone, including the people it hurts.', e: 1.1, h: 1.4, k: 1.2 },
  { label: 'Over three years' },
  { label: 'Over a decade', note: 'Gentle enough to pass. A later Congress can undo it before it bites.', e: 0.65, h: 0.55, c: 0.6, r: 0.6 },
], 1);

export const NATION_MORE: Lever[] = [
  // ====================== taxes & trade ======================
  choice('n2-capGains', 'taxes', 'Capital gains tax', 'What investors pay when they sell at a profit.', [
    { label: 'Cut the top rate to 15%', note: 'More investment, say its backers. Mostly a cut for the top one percent.', econ: 0.8, rev: -70, m: { 'n.lowTaxes': 4, 'n.innovation': 2, 'x.gdp': 0.08 }, appeal: { affluent: 3, business: 2, workers: -1 }, stake: { patron: 5, chamber: 3 } },
    { label: 'As it is' },
    { label: 'Tax gains like wages over $1 million', note: 'The same rate on money made by money as on money made by work.', econ: -0.7, rev: 90, ind: { economy: -0.5 }, m: { 'n.lowTaxes': -2, 'n.innovation': -2 }, appeal: { affluent: -3.5, business: -1.5, workers: 1.5, young: 1 }, stake: { patron: -6, chamber: -2 } },
  ], 1, { purse: true }),
  designed('n2-wealthTax', 'taxes', 'Wealth tax', 'A yearly tax on the largest fortunes.',
    { rev: 250, ind: { economy: -1 }, m: { 'n.lowTaxes': -2, 'x.gdp': -0.12 }, appeal: { affluent: -4, workers: 2, young: 1.5 }, stake: { patron: -8, chamber: -3 } }, [
      level('rate', 'Rate', 0.5, 5, 0.5, 2, '% a year', 'On net worth above the threshold.'),
      pick('floor', 'Who pays', [
        { label: 'Fortunes over $1 billion', note: 'About 800 households.', r: 0.35, h: 0.5 },
        { label: 'Fortunes over $50 million' },
        { label: 'Fortunes over $10 million', note: 'Doctors and business owners among them, and they notice.', r: 1.5, h: 1.6, add: { appeal: { business: -1 } } },
      ], 1),
      pick('enforce', 'How it is enforced', [
        { label: 'Owners report their own wealth', note: 'Cheap, and the valuations come in low.', r: 0.6, h: 0.8 },
        { label: 'IRS valuations, with audits' },
        { label: 'Audits plus an exit tax on those who renounce', r: 1.15, h: 1.2 },
      ], 1),
    ], { pos: { econ: -0.9 }, purse: true, hint: 'Several countries tried one and repealed it. The money is real if valuations hold up.' }),
  choice('n2-estateTax', 'taxes', 'Estate tax', 'The tax on what the richest leave their heirs.', [
    { label: 'Repeal it', note: 'Heirs keep it all. Family farms cheer, and so do dynasties.', econ: 0.7, rev: -40, m: { 'n.lowTaxes': 2 }, appeal: { affluent: 2.5, business: 1 }, stake: { patron: 5, farm: 3 } },
    { label: 'As it is' },
    { label: 'Lower the exemption to $3.5 million', econ: -0.6, rev: 70, m: { 'n.lowTaxes': -2 }, appeal: { affluent: -3, middle: -0.5, workers: 1 }, stake: { patron: -5, farm: -3 } },
  ], 1, { purse: true }),
  designed('n2-vat', 'taxes', 'A national sales tax (VAT)', 'A tax on what is bought, collected at each step of production.',
    { rev: 900, ind: { economy: -1 }, m: { 'n.lowTaxes': -10, 'x.inflation': 0.5 }, appeal: { workers: -2.5, middle: -2, seniors: -1.5, business: -1 }, stake: { chamber: -3 } }, [
      level('rate', 'Rate', 2, 15, 1, 5, '%'),
      pick('exempt', 'What is exempt', [
        { label: 'Nothing', note: 'Simple and lucrative. Hardest on the poor.', r: 1.2, h: 1.25 },
        { label: 'Food and medicine' },
        { label: 'Food, medicine, rent and child care', r: 0.7, h: 0.6 },
      ], 1),
      pick('use', 'Where the money goes', [
        { label: 'Cut income taxes with it', note: 'A trade: tax spending, not earning.', r: 0.5, econ: 0.5, add: { m: { 'n.lowTaxes': 6, 'x.gdp': 0.1 }, appeal: { affluent: 1.5, business: 1.5 } } },
        { label: 'Pay down the deficit' },
        { label: 'A rebate check to every household', note: 'Most families get back what they pay.', r: 0.6, econ: -0.3, add: { m: { 'n.poverty': 4 }, appeal: { workers: 2 } } },
      ], 1),
    ], { purse: true, hint: 'Every rich democracy but this one has one. It raises a fortune, and everyone feels it.' }),
  prog('n2-directFile', 'taxes', 'The IRS fills in your return', 'A free return, already filled in, for anyone with simple taxes.',
    { cost: 4, ind: { trust: 2 }, m: { 'n.lowTaxes': 4 }, appeal: { workers: 1, middle: 1 }, stake: { chamber: -1, cityWorkers: 1 } }, { pos: { econ: -0.2 } }),
  choice('n2-salt', 'taxes', 'State and local tax deduction', 'Whether state and local taxes can be deducted from federal income.', [
    { label: 'End the deduction', econ: 0.2, rev: 120, m: { 'n.lowTaxes': -3, 'n.states': -4 }, appeal: { affluent: -3, middle: -1 } },
    { label: 'Capped, as now' },
    { label: 'Lift the cap', note: 'A big cut for homeowners in high-tax states, few others.', econ: -0.1, rev: -90, m: { 'n.lowTaxes': 3, 'n.states': 3 }, appeal: { affluent: 3, middle: 0.5, workers: -0.5 } },
  ], 1, { purse: true }),
  designed('n2-tariffs', 'taxes', 'Targeted tariffs', 'Duties on chosen goods from chosen countries.',
    { rev: 150, ind: { standing: -1.5 }, m: { 'n.trade': -6, 'n.industry': 6, 'x.inflation': 0.3, 'x.trade': 0.3 }, appeal: { workers: 1.5, business: -1.5, middle: -0.8 }, stake: { labor: 3, chamber: -4, farm: -4 } }, [
      level('rate', 'Rate', 5, 60, 5, 25, '%'),
      multi('goods', 'What is taxed', [
        { label: 'Steel and aluminum', w: 1, add: { m: { 'n.industry': 2 }, stake: { labor: 1 } } },
        { label: 'Cars and parts', w: 1.5 },
        { label: 'Chips and electronics', w: 1.5, add: { m: { 'n.innovation': 1 } } },
        { label: 'Solar panels and batteries', w: 1, add: { m: { 'n.emissions': -2 }, stake: { greens: -1 } } },
        { label: 'Drugs and medical supplies', w: 0.8, h: 1.4, add: { m: { 'n.costs': -2 } } },
      ]),
      pick('who', 'From whom', [
        { label: 'Rivals only', h: 0.8 },
        { label: 'Everyone outside our trade deals', r: 1.4, h: 1.3 },
        { label: 'Allies and rivals alike', note: 'Allies retaliate too.', r: 2, h: 1.8, add: { ind: { standing: -2 }, m: { 'n.alliances': -4 } } },
      ]),
    ], { pos: { econ: -0.3, soc: 0.3 }, purse: true }),
  prog('n2-tradeAdjust', 'taxes', 'Help for workers hurt by trade', 'Wage insurance, retraining and relocation for towns that lose a plant.',
    { cost: 15, ind: { safetyNet: 1 }, m: { 'n.trade': 4, 'n.wages': 2 }, appeal: { workers: 1.5 }, stake: { labor: 3 } }, { pos: { econ: -0.3 } }),
  designed('n2-exportControls', 'taxes', 'Export controls on rivals', 'What may not be sold to countries that could use it against us.',
    { ind: { standing: 1.5 }, m: { 'n.trade': -4, 'n.readiness': 4, 'x.military': 1.5 }, stake: { chamber: -3, defense: 2 } }, [
      multi('what', 'What is controlled', [
        { label: 'Advanced chips', w: 1.5 },
        { label: 'Chipmaking machines', w: 1 },
        { label: 'Frontier AI models', w: 0.8, add: { m: { 'n.innovation': -1 } } },
        { label: 'Critical minerals and magnets', w: 0.6 },
      ]),
      pick('with', 'Who joins', [
        { label: 'We go alone', note: 'Our firms lose sales that allies then make.', e: 0.7, h: 1.2 },
        { label: 'Allies join', note: 'Slower to agree, much harder to evade.', e: 1.3, h: 0.8, add: { m: { 'n.alliances': 3 } } },
      ], 1),
      PENALTY,
    ], { pos: { soc: 0.2 } }),
  prog('n2-tradeEnforce', 'taxes', 'Trade enforcement office', 'Lawyers and investigators who chase dumping and stolen designs.',
    { cost: 3, m: { 'n.trade': 5, 'n.industry': 3 }, stake: { labor: 2, chamber: 1 } }),

  // ====================== defense & the world ======================
  designed('n2-procurement', 'safety', 'Pentagon buying reform', 'How the military buys what it needs.',
    { cost: -40, ind: { trust: 1 }, m: { 'n.readiness': 6, 'x.military': 2 }, stake: { defense: -5 } }, [
      multi('rules', 'What changes', [
        { label: 'Pass a full audit', w: 1, add: { ind: { trust: 0.5 } } },
        { label: 'Fixed-price contracts', w: 1.5 },
        { label: 'Open bids to new firms', w: 1, add: { m: { 'n.innovation': 2 } } },
        { label: 'Right to repair our own equipment', w: 0.8 },
      ]),
      pick('pace', 'How hard', [
        { label: 'New programs only', e: 0.5, h: 0.4, c: 0.5 },
        { label: 'New programs and renewals' },
        { label: 'Reopen existing contracts', e: 1.3, h: 1.8, c: 1.4 },
      ], 1),
    ], { pos: { econ: 0.3 } }),
  designed('n2-forceSize', 'safety', 'Grow the armed forces', 'More people in uniform, and the pay to keep them.',
    { cost: 60, ind: { standing: 1 }, m: { 'x.military': 5, 'n.readiness': 8 }, stake: { defense: 3 } }, [
      level('troops', 'More troops', 20, 200, 20, 100, ' thousand'),
      pick('branch', 'Where they go', [
        { label: 'Army and Marines' },
        { label: 'Navy', add: { m: { 'n.industry': 1 } } },
        { label: 'Air and Space Force', c: 1.15, add: { m: { 'n.innovation': 1 } } },
      ]),
      pick('pay', 'Pay', [
        { label: 'As it is', e: 0.85 },
        { label: 'A 10% raise for junior ranks', c: 1.2, add: { appeal: { young: 0.5 }, m: { 'n.readiness': 2 } } },
      ]),
    ], { pos: { soc: 0.5 }, purse: true }),
  designed('n2-securityAid', 'safety', 'Security aid to partners', 'Weapons and training for countries under threat.',
    { cost: 40, ind: { standing: 3 }, m: { 'n.alliances': 10 }, appeal: { workers: -1, young: -0.5 }, stake: { defense: 4 } }, [
      multi('who', 'Who gets it', [
        { label: 'Ukraine and Europe’s east', w: 1.5 },
        { label: 'Taiwan and the Pacific', w: 1.5 },
        { label: 'Israel and the Gulf', w: 1 },
        { label: 'Latin America', w: 0.5 },
      ]),
      pick('form', 'In what form', [
        { label: 'From our own stocks', note: 'Fast. Our shelves run low.', c: 0.8, add: { m: { 'n.readiness': -2 } } },
        { label: 'New weapons, built here', c: 1.2, add: { m: { 'n.industry': 2 }, stake: { defense: 2, labor: 1 } } },
        { label: 'Loans, to be repaid', c: 0.5, e: 0.7 },
      ], 1),
    ], { pos: { soc: 0.2 } }),
  choice('n2-burdenShare', 'safety', 'Allies who don’t pay their share', 'What to do about allies that spend little on defense.', [
    { label: 'Leave the ones who underspend', note: 'Money saved. Rivals test the gap.', soc: 0.5, cost: -60, ind: { standing: -5 }, m: { 'n.alliances': -12 }, appeal: { workers: 1 } },
    { label: 'Press them to pay more' },
    { label: 'Whatever it takes to hold them', soc: -0.2, cost: 50, ind: { standing: 2 }, m: { 'n.alliances': 6 } },
  ], 1),
  prog('n2-diplomats', 'safety', 'Rebuild the diplomatic corps', 'Embassies staffed, ambassadors confirmed, and a voice in every capital.',
    { cost: 8, ind: { standing: 2.5 }, m: { 'n.alliances': 7 }, stake: { cityWorkers: 1 } }, { pos: { soc: -0.2 } }),
  designed('n2-sanctions', 'safety', 'Sanctions on rivals', 'Cutting rival regimes off from banks, markets and technology.',
    { ind: { standing: 2 }, m: { 'n.alliances': 4, 'n.trade': -4, 'x.inflation': 0.1 }, stake: { chamber: -3, farm: -2 } }, [
      pick('scope', 'How far', [
        { label: 'Named officials and firms', e: 0.5, h: 0.4 },
        { label: 'Banks and energy' },
        { label: 'A full embargo', e: 1.3, h: 2 },
      ], 1),
      pick('with', 'Who joins', [
        { label: 'We act alone', e: 0.7 },
        { label: 'Only with allies', e: 1.2, h: 0.8, add: { m: { 'n.alliances': 3 } } },
      ], 1),
    ], { pos: { soc: 0.3 } }),
  designed('n2-borderStaff', 'safety', 'Border agents and officers', 'More people at the crossings and between them.',
    { cost: 25, ind: { safety: 1 }, m: { 'n.border': 10 }, appeal: { seniors: 1, young: -0.5 }, stake: { police: 2 } }, [
      level('agents', 'More agents', 2000, 20000, 2000, 8000, ''),
      multi('where', 'Where they go', [
        { label: 'The southern border', w: 2 },
        { label: 'Ports of entry', w: 1.5, note: 'Where most of the fentanyl comes through.', add: { ind: { safety: 0.5 } } },
        { label: 'The northern border', w: 0.5 },
        { label: 'The coasts', w: 0.5 },
      ]),
    ], { pos: { soc: 0.5 } }),
  designed('n2-asylumCourts', 'safety', 'Asylum courts', 'Enough judges to decide a claim in months, not years.',
    { cost: 12, ind: { cohesion: 1 }, m: { 'n.border': 8 } }, [
      level('judges', 'New judges', 100, 1500, 100, 600, ''),
      pick('standard', 'Rules for a claim', [
        { label: 'As they are' },
        { label: 'Stricter screening at the border', soc: 0.4, add: { m: { 'n.border': 3 }, appeal: { young: -0.5, seniors: 0.5 } } },
        { label: 'A lawyer for every applicant', soc: -0.4, c: 1.3, add: { ind: { trust: 0.5 } } },
      ]),
    ]),
  designed('n2-everify', 'safety', 'Workplace verification', 'Employers must check that new hires may work here.',
    { ind: { economy: -0.8 }, m: { 'n.border': 8, 'n.wages': 2 }, appeal: { business: -1.5, seniors: 1 }, stake: { farm: -4, builders: -3, chamber: -3 } }, [
      pick('who', 'Which employers', [
        { label: 'Federal contractors', e: 0.3, h: 0.25 },
        { label: 'Firms with 50 or more workers', e: 0.7, h: 0.6 },
        { label: 'Every employer' },
      ], 2),
      PENALTY,
      PHASE,
    ], { pos: { soc: 0.6 } }),
  choice('n2-legalStatus', 'safety', 'Undocumented long-time residents', 'People who came without papers and have lived here for years.', [
    { label: 'No path to status' },
    { label: 'Status for those brought as children', soc: -0.4, ind: { cohesion: 1, economy: 0.4 }, m: { 'n.border': 2 }, appeal: { young: 1.5, business: 0.5 } },
    { label: 'Status for all, with fines and back taxes', note: 'Paired with tougher enforcement from here on.', soc: -0.8, rev: 30, ind: { economy: 1.5, cohesion: -0.5 }, m: { 'n.border': 4 }, appeal: { business: 1.5, young: 1, seniors: -1.5 }, stake: { farm: 3, builders: 2 } },
  ], 0),
  prog('n2-fentanylScan', 'safety', 'Scan every truck at the crossings', 'Drive-through scanners for drugs and weapons.',
    { cost: 6, ind: { safety: 1.5, health: 0.5 }, m: { 'n.border': 6, 'n.trade': 1 }, stake: { police: 1 } }),
  designed('n2-vaChoice', 'safety', 'Veterans’ private care option', 'Veterans may see a private doctor on the VA’s bill.',
    { cost: 30, ind: { health: 0.6 }, m: { 'n.veterans': 8 }, appeal: { seniors: 1 }, stake: { hospital: 2, cityWorkers: -1 } }, [
      pick('when', 'When', [
        { label: 'After a 60-day wait', c: 0.5, e: 0.6, h: 0.5 },
        { label: 'After a 30-day wait' },
        { label: 'Any time, any doctor', note: 'Freedom for veterans. VA hospitals lose patients and money.', c: 1.6, e: 1.1, h: 1.6, econ: 0.4, add: { stake: { cityWorkers: -2, hospital: 2 } } },
      ], 1),
    ], { pos: { econ: 0.3 } }),
  prog('n2-vaStaff', 'safety', 'Hire VA doctors and nurses', 'Fill the open jobs in VA hospitals.',
    { cost: 25, ind: { health: 0.8 }, m: { 'n.veterans': 9 }, appeal: { seniors: 0.5 }, stake: { cityWorkers: 3 } }, { pos: { econ: -0.3 } }),
  designed('n2-giBill', 'safety', 'A bigger GI Bill', 'What the country pays toward a veteran’s next start.',
    { cost: 20, m: { 'n.veterans': 7, 'n.collegeCost': 2 }, appeal: { young: 0.5 } }, [
      pick('what', 'What it covers', [
        { label: 'College only', c: 0.8, e: 0.8 },
        { label: 'College and trade schools' },
        { label: 'Plus a grant toward a first home', c: 1.5, add: { m: { 'n.affordability': 1 } } },
      ], 1),
      pick('transfer', 'Who may use it', [
        { label: 'The veteran' },
        { label: 'The veteran, or a spouse or child', c: 1.3, e: 1.1 },
      ]),
    ]),
  designed('n2-vetHomeless', 'safety', 'End veteran homelessness', 'A home for every veteran sleeping outside.',
    { cost: 8, set: { homeless: -1 }, ind: { safetyNet: 1 }, m: { 'n.veterans': 7 } }, [
      pick('approach', 'Approach', [
        { label: 'Housing first', note: 'A key, then treatment. It keeps people housed.' },
        { label: 'Treatment first', note: 'Sobriety before a lease. Fewer stay the course.', e: 0.8, soc: 0.2 },
        { label: 'Shelters and job programs', c: 0.8, e: 0.7 },
      ]),
      FED_RUN('The VA', [{ label: 'Veterans’ charities', note: 'Trusted by veterans; uneven in reach.', c: 0.9, e: 0.95 }]),
    ]),
  prog('n2-toxicExposure', 'safety', 'Toxic exposure benefits', 'Care and compensation for burn pits and contaminated bases.',
    { cost: 18, ind: { health: 0.5 }, m: { 'n.veterans': 6 }, appeal: { seniors: 0.5, workers: 0.5 } }, { pos: { econ: -0.2 } }),
  prog('n2-claimsBacklog', 'safety', 'Clear the disability claims backlog', 'Claims decided in weeks, with fewer wrong denials.',
    { cost: 6, ind: { trust: 1 }, m: { 'n.veterans': 6 }, stake: { cityWorkers: 1 } }),

  // ====================== health ======================
  designed('n2-acaSubsidies', 'health', 'Marketplace premium help', 'Tax credits for people who buy their own insurance.',
    { cost: 70, ind: { health: 2 }, m: { 'n.coverage': 9, 'n.costs': 2 }, appeal: { middle: 1.5, workers: 1.5 }, stake: { hospital: 3 } }, [
      level('amount', 'Extra help per person', 200, 2000, 100, 800, '$ a year'),
      pick('who', 'Who qualifies', [
        { label: 'Up to four times the poverty line', note: 'A cliff: a dollar more and the help is gone.', c: 0.7, e: 0.8 },
        { label: 'Anyone, capped at 8.5% of income' },
        { label: 'Capped, and families of workers too', c: 1.15, e: 1.1 },
      ], 1),
    ], { pos: { econ: -0.4 }, purse: true }),
  choice('n2-medicaidFormula', 'health', 'Medicaid funding formula', 'How Washington shares the cost of Medicaid with the states.', [
    { label: 'Fixed block grants', note: 'States get a sum and the freedom to spend it. The sum does not grow with need.', econ: 0.8, cost: -150, ind: { health: -2 }, m: { 'n.coverage': -10, 'n.states': -6 }, appeal: { workers: -2, business: 1 }, stake: { hospital: -3 } },
    { label: 'A cap per enrollee', econ: 0.4, cost: -70, ind: { health: -0.8 }, m: { 'n.coverage': -4, 'n.states': -3 }, stake: { hospital: -1.5 } },
    { label: 'Open-ended match, as now' },
    { label: 'A higher match for states that expand', econ: -0.5, cost: 60, ind: { health: 2 }, m: { 'n.coverage': 8, 'n.states': 3 }, appeal: { workers: 1.5 }, stake: { hospital: 3 } },
  ], 2, { purse: true }),
  designed('n2-workRules', 'health', 'Work requirements for Medicaid', 'Adults must work, study or volunteer to keep coverage.',
    { cost: -40, ind: { health: -1 }, m: { 'n.coverage': -6, 'n.jobs': 1 }, appeal: { workers: -1.5, business: 1, seniors: 0.5 }, stake: { hospital: -2 } }, [
      pick('who', 'Who must comply', [
        { label: 'Adults without children' },
        { label: 'All adults able to work', e: 1.3, h: 1.6 },
      ]),
      level('hours', 'Hours a month', 20, 100, 10, 80, ' hours'),
      pick('check', 'How it is checked', [
        { label: 'Monthly paperwork', note: 'Many who work lose coverage over a missed form.', h: 1.5, e: 1.1 },
        { label: 'Yearly, from payroll records', h: 0.6, e: 0.9 },
      ], 1),
    ], { pos: { econ: 0.6, soc: 0.3 }, purse: true }),
  prog('n2-autoEnroll', 'health', 'Automatic enrollment', 'Anyone eligible for free coverage is signed up without a form.',
    { cost: 40, ind: { health: 1 }, m: { 'n.coverage': 7 }, appeal: { workers: 1 }, stake: { hospital: 2 } }, { pos: { econ: -0.3 }, purse: true }),
  designed('n2-priceTransparency', 'health', 'Health price transparency', 'Prices posted before the care, not after.',
    { ind: { health: 0.5 }, m: { 'n.costs': 6 }, stake: { hospital: -3 } }, [
      multi('what', 'What is posted', [
        { label: 'Hospital prices', w: 1.5 },
        { label: 'Insurers’ negotiated rates', w: 1 },
        { label: 'Drug list prices in ads', w: 0.5 },
      ]),
      PENALTY,
    ], { pos: { econ: 0.2 } }),
  prog('n2-siteNeutral', 'health', 'Same price for the same care', 'Medicare pays a hospital outpatient clinic what it pays a doctor’s office.',
    { cost: -25, m: { 'n.costs': 5, 'n.medicare': 3 }, appeal: { seniors: 0.5 }, stake: { hospital: -4 } }),
  designed('n2-drugCaps', 'health', 'Caps on drug costs', 'A ceiling on what patients pay at the pharmacy.',
    { cost: 15, m: { 'n.costs': 7, 'n.medicare': 2 }, appeal: { seniors: 2, workers: 1 }, stake: { hospital: -2, seniorsCouncil: 3 } }, [
      multi('caps', 'What is capped', [
        { label: 'Insulin at $35 a month', w: 1 },
        { label: 'Out-of-pocket at $2,000 a year', w: 1.5 },
        { label: 'Inhalers and epinephrine', w: 0.5 },
      ]),
      pick('who', 'For whom', [
        { label: 'People on Medicare' },
        { label: 'Everyone insured', note: 'Insurers pay the difference, and pass it on in premiums.', e: 1.5, h: 1.4, add: { appeal: { workers: 1, middle: 1 } } },
      ]),
    ], { pos: { econ: -0.3 } }),
  prog('n2-medicalDebt', 'health', 'End surprise bills and medical debt reports', 'No bill from a doctor you did not choose, and no credit hit for being sick.',
    { ind: { trust: 0.5 }, m: { 'n.costs': 4 }, appeal: { workers: 1, young: 0.5 }, stake: { hospital: -2 } }),
  designed('n2-drugImports', 'health', 'Drug imports from Canada and Europe', 'Buy the same medicines where they cost less.',
    { ind: { health: -0.2 }, m: { 'n.costs': 6 }, appeal: { seniors: 1.5 }, stake: { hospital: -3 } }, [
      pick('how', 'How', [
        { label: 'Through state programs' },
        { label: 'Any licensed foreign pharmacy', e: 1.4, h: 1.3 },
      ]),
    ], { pos: { econ: 0.3 } }),
  prog('n2-hospitalMergers', 'health', 'Block hospital mergers', 'Stop chains from buying up every hospital in a region.',
    { m: { 'n.costs': 4 }, appeal: { workers: 0.5 }, stake: { hospital: -3 } }, { pos: { econ: -0.3 } }),
  prog('n2-hsa', 'health', 'Bigger health savings accounts', 'Larger tax-free accounts for anyone with a high-deductible plan.',
    { cost: 20, m: { 'n.costs': 3, 'n.lowTaxes': 1 }, appeal: { affluent: 1.5, business: 1 }, stake: { hospital: 2 } }, { pos: { econ: 0.6 } }),
  choice('n2-medicareAge', 'health', 'Medicare eligibility age', 'When Americans can join Medicare.', [
    { label: 'Raise it to 67', note: 'The fund lasts longer. People of 65 must find insurance.', econ: 0.7, cost: -40, m: { 'n.medicare': 6, 'n.coverage': -3 }, appeal: { seniors: -3, workers: -1.5 }, stake: { seniorsCouncil: -5 } },
    { label: 'Keep it at 65' },
    { label: 'Lower it to 60', econ: -0.6, cost: 110, m: { 'n.coverage': 6, 'n.medicare': -2 }, appeal: { seniors: 2, workers: 1.5 }, stake: { hospital: -3, seniorsCouncil: 4 } },
  ], 1, { purse: true }),
  designed('n2-medicareAdvantage', 'health', 'Medicare Advantage rules', 'Rules for the private plans that now cover half of retirees.',
    { cost: -50, m: { 'n.medicare': 7, 'n.costs': 2 }, stake: { hospital: -5, seniorsCouncil: 2 } }, [
      multi('rules', 'What changes', [
        { label: 'Stop padding diagnoses for bigger payments', w: 1.5 },
        { label: 'Limit prior authorization', w: 1, add: { appeal: { seniors: 1 } } },
        { label: 'Minimum share spent on care', w: 0.6 },
      ]),
      PENALTY,
    ], { pos: { econ: -0.3 } }),
  choice('n2-premiumSupport', 'health', 'Medicare’s shape', 'Whether Medicare pays for care, or gives retirees money to buy a plan.', [
    { label: 'As it is' },
    { label: 'A fixed sum toward a private plan', note: 'Competition, and costs that grow slower. Retirees bear the risk.', econ: 0.9, cost: -150, m: { 'n.medicare': -4, 'n.costs': 2 }, appeal: { seniors: -3, business: 1 }, stake: { hospital: 4, seniorsCouncil: -6 } },
  ], 0, { purse: true }),
  prog('n2-medicareTax', 'health', 'Raise the Medicare tax on high earners', 'A higher rate on wages and investment income over $400,000.',
    { rev: 80, m: { 'n.medicare': 8, 'n.lowTaxes': -2 }, appeal: { affluent: -2.5 }, stake: { patron: -3, seniorsCouncil: 3 } }, { pos: { econ: -0.5 }, purse: true }),
  designed('n2-homeCare', 'health', 'Care at home for the elderly', 'Aides and nurses so people can stay out of nursing homes.',
    { cost: 90, ind: { health: 1.5, safetyNet: 1 }, m: { 'n.medicare': 8 }, appeal: { seniors: 3, middle: 1 }, stake: { seniorsCouncil: 4, labor: 2 } }, [
      pick('who', 'Who qualifies', [
        { label: 'Low-income seniors, through Medicaid', c: 0.5, e: 0.6 },
        { label: 'Everyone on Medicare' },
      ], 1),
      pick('aides', 'Who gives the care', [
        { label: 'Home care agencies' },
        { label: 'Family members, paid', note: 'A daughter who quit work to care is paid for it.', c: 0.8, e: 0.95, add: { appeal: { middle: 1 } } },
      ]),
    ], { pos: { econ: -0.5 }, purse: true }),
  prog('n2-medicareFraud', 'health', 'Medicare fraud strike force', 'Prosecutors and data teams for billing fraud.',
    { cost: -15, ind: { trust: 1 }, m: { 'n.medicare': 5 }, stake: { hospital: -1 } }),

  // ====================== work & retirement ======================
  designed('n2-ssPlan', 'social', 'A Social Security solvency plan', 'Pick the pieces of a fix, as the commissions do.',
    { m: { 'n.retirement': 16 } }, [
      multi('parts', 'What is in it', [
        { label: 'Raise the payroll tax cap', w: 1.5, econ: -0.3, add: { rev: 250, appeal: { affluent: -2 }, stake: { patron: -3, seniorsCouncil: 2 } } },
        { label: 'Raise the payroll tax one point', w: 1, econ: -0.1, add: { rev: 220, appeal: { workers: -1, business: -1 }, stake: { chamber: -2 } } },
        { label: 'Raise the full retirement age to 69', w: 1, econ: 0.3, add: { cost: -150, appeal: { seniors: -1.5, workers: -1.5 }, stake: { seniorsCouncil: -3 } } },
        { label: 'Slower cost-of-living raises', w: 0.8, econ: 0.2, add: { cost: -120, appeal: { seniors: -2 }, stake: { seniorsCouncil: -3 } } },
        { label: 'Smaller checks for high earners', w: 0.8, econ: 0.1, add: { cost: -100, appeal: { affluent: -1 } } },
      ], [0, 2]),
      pick('protect', 'Current retirees', [
        { label: 'Everyone shares the change' },
        { label: 'Held harmless: only the young are affected', e: 0.85, add: { appeal: { seniors: 1.5, young: -0.5 } } },
      ], 1),
    ], { purse: true, hint: 'The fund runs short in the 2030s. Every piece of a fix has someone who hates it.' }),
  prog('n2-ssMinimum', 'social', 'A minimum Social Security benefit', 'No one who worked thirty years retires below the poverty line.',
    { cost: 40, m: { 'n.retirement': 7, 'n.poverty': 4 }, appeal: { seniors: 2.5, workers: 1 }, stake: { seniorsCouncil: 4 } }, { pos: { econ: -0.4 }, purse: true }),
  designed('n2-retireAccounts', 'social', 'Retirement accounts for every worker', 'A savings account with a federal match for those whose job has none.',
    { cost: 60, m: { 'n.retirement': 9 }, appeal: { young: 1.5, workers: 1.5, middle: 1 }, stake: { labor: 1, chamber: -1 } }, [
      level('match', 'Federal match', 100, 2000, 100, 500, '$ a year'),
      pick('enroll', 'Enrollment', [
        { label: 'Sign up if you want', e: 0.5, c: 0.5, h: 0.3 },
        { label: 'Automatic, you can opt out' },
        { label: 'Mandatory', e: 1.3, c: 1.3, h: 2 },
      ], 1),
      pick('invest', 'Invested in', [
        { label: 'Low-cost index funds' },
        { label: 'Treasury bonds only', e: 0.8, h: 0.8 },
      ]),
    ], { purse: true }),
  prog('n2-personalAccounts', 'social', 'Personal accounts in Social Security', 'Workers may put part of their payroll tax in their own account.',
    { cost: 150, m: { 'n.retirement': -4, 'x.gdp': 0.05 }, appeal: { young: 1.5, affluent: 1.5, seniors: -3 }, stake: { seniorsCouncil: -6, chamber: 3, patron: 3 } },
    { pos: { econ: 1 }, purse: true, hint: 'Ownership for the young. The checks for today’s retirees still have to be paid.' }),
  designed('n2-overtime', 'social', 'Overtime pay threshold', 'Salaried workers below this line get time-and-a-half.',
    { ind: { economy: -0.3 }, m: { 'n.wages': 6 }, appeal: { workers: 1.5, business: -1.5 }, stake: { labor: 3, chamber: -3 } }, [
      level('line', 'Salary line', 40, 90, 5, 60, '$k'),
      pick('index', 'After that', [
        { label: 'Fixed until Congress acts', e: 0.85 },
        { label: 'Rises with wages every three years', e: 1.1, h: 1.1 },
      ], 1),
    ], { pos: { econ: -0.4 } }),
  prog('n2-nonCompetes', 'social', 'Ban non-compete agreements', 'Workers may leave for a rival or start their own firm.',
    { m: { 'n.wages': 5, 'n.innovation': 3 }, appeal: { workers: 1, young: 1, business: -1 }, stake: { chamber: -3 } }, { pos: { econ: -0.1 } }),
  prog('n2-rightToWork', 'social', 'National right-to-work law', 'No worker can be required to pay a union.',
    { m: { 'n.wages': -6, 'n.jobs': 3, 'x.gdp': 0.05 }, appeal: { business: 2.5, workers: -2 }, stake: { labor: -8, chamber: 5 } }, { pos: { econ: 0.8 } }),
  designed('n2-eitc', 'social', 'A bigger earned income credit', 'A tax credit that tops up low pay.',
    { cost: 70, ind: { safetyNet: 2, economy: 0.5 }, m: { 'n.poverty': 9, 'n.wages': 3, 'x.jobless': -0.05 }, appeal: { workers: 2.5, young: 1 } }, [
      level('boost', 'Bigger by', 10, 100, 10, 50, '%'),
      pick('who', 'Who qualifies', [
        { label: 'Working parents', c: 0.7, e: 0.8 },
        { label: 'Every low-paid worker, with or without children' },
      ], 1),
      pick('paid', 'Paid', [
        { label: 'Once a year, at tax time' },
        { label: 'In monthly advances', c: 1.05, e: 1.1 },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  designed('n2-snap', 'social', 'Food stamps (SNAP)', 'Grocery money for families who run short.',
    { cost: 60, ind: { safetyNet: 2.5, health: 0.5 }, m: { 'n.poverty': 8 }, appeal: { workers: 2 }, stake: { farm: 2 } }, [
      level('raise', 'Benefits raised by', 5, 40, 5, 20, '%'),
      pick('work', 'Work rules', [
        { label: 'None', c: 1.1, e: 1.1, econ: -0.2 },
        { label: 'For adults without children, as now' },
        { label: 'For parents and adults up to 65', note: 'Fewer on the rolls, some of them hungry.', c: 0.75, e: 0.7, econ: 0.3, add: { appeal: { business: 0.5 } } },
      ], 1),
      pick('buys', 'What it buys', [
        { label: 'Any food' },
        { label: 'No soda or candy', e: 0.95, soc: 0.2, add: { ind: { health: 0.5 } } },
      ]),
    ], { pos: { econ: -0.4 }, purse: true }),
  designed('n2-ssi', 'social', 'Modernize disability benefits (SSI)', 'Rules for the poorest disabled and elderly, unchanged since the 1980s.',
    { cost: 30, ind: { safetyNet: 1.5 }, m: { 'n.poverty': 5 }, appeal: { seniors: 1, workers: 1 } }, [
      pick('assets', 'Savings allowed', [
        { label: '$10,000' },
        { label: '$25,000', c: 1.2, e: 1.2 },
      ]),
      pick('marriage', 'Married couples', [
        { label: 'Benefits cut when they marry', c: 0.85, e: 0.85 },
        { label: 'No marriage penalty' },
      ], 1),
    ], { pos: { econ: -0.3 } }),
  choice('n2-tanf', 'social', 'Welfare-to-work (TANF)', 'Cash help for poor families, and what is asked in return.', [
    { label: 'Strict work rules and time limits', econ: 0.6, soc: 0.3, cost: -20, m: { 'n.poverty': -3, 'n.jobs': 2 }, appeal: { business: 1, workers: -1.5 } },
    { label: 'As it is' },
    { label: 'Cash first, then training', econ: -0.5, cost: 30, ind: { safetyNet: 1.5 }, m: { 'n.poverty': 5 }, appeal: { workers: 1.5 } },
  ], 1),
  prog('n2-babyBonds', 'social', 'Baby bonds', 'A savings account at birth, topped up for poorer children, opened at 18.',
    { cost: 60, m: { 'n.poverty': 4, 'n.retirement': 2 }, appeal: { young: 1.5, workers: 1 } }, { pos: { econ: -0.5 }, purse: true }),
  prog('n2-charity', 'social', 'A charity deduction for everyone', 'Gifts to charity cut taxes even for those who do not itemize.',
    { cost: 25, ind: { cohesion: 1 }, m: { 'n.poverty': 3 }, appeal: { middle: 1, seniors: 0.5 } }, { pos: { econ: 0.3, soc: 0.2 } }),
  designed('n2-ui', 'social', 'Unemployment insurance', 'What a laid-off worker gets, and for how long.',
    { cost: 40, ind: { safetyNet: 2 }, m: { 'n.poverty': 4, 'n.jobs': 2, 'x.jobless': 0.1 }, appeal: { workers: 2 }, stake: { labor: 3, chamber: -2 } }, [
      level('weeks', 'Weeks paid', 13, 52, 13, 26, ' weeks'),
      pick('benefit', 'Share of wages replaced', [
        { label: '40%', c: 0.7, e: 0.7 },
        { label: '50%' },
        { label: '70%', c: 1.4, e: 1.2, h: 1.3 },
      ], 1),
      pick('gig', 'Gig and self-employed workers', [
        { label: 'Not covered', c: 0.85, e: 0.9 },
        { label: 'Covered' },
      ], 1),
    ], { pos: { econ: -0.4 }, purse: true }),

  // ====================== housing ======================
  designed('n2-lihtc', 'housing', 'Low-income housing tax credit', 'Tax credits for builders who rent below market.',
    { cost: 40, set: { build: 0.2 }, m: { 'n.affordability': 8, 'n.supply': 4 }, appeal: { renters: 1.5, workers: 1 }, stake: { builders: 4 } }, [
      level('more', 'More credits', 10, 100, 10, 50, '%'),
      pick('band', 'For whom', [
        { label: 'Very low incomes only', e: 0.85, c: 1.1 },
        { label: 'Low incomes' },
        { label: 'Low and middle incomes', c: 1.1, e: 1.1, add: { appeal: { middle: 1 } } },
      ], 1),
      pick('term', 'Affordable for', [
        { label: '30 years' },
        { label: 'Forever', e: 1.1, h: 1.2, add: { stake: { builders: -1 } } },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  choice('n2-gse', 'housing', 'Fannie Mae and Freddie Mac', 'The federal mortgage giants behind most home loans.', [
    { label: 'Sell them and end the guarantee', note: 'Taxpayers off the hook. The thirty-year fixed mortgage gets rarer and dearer.', econ: 0.9, rev: 40, m: { 'n.affordability': -6 }, appeal: { middle: -1.5, young: -1 }, stake: { builders: -4, chamber: 2, patron: 3 } },
    { label: 'Release them, keep a backstop', econ: 0.4, rev: 30, m: { 'n.affordability': -2 }, stake: { builders: -1, patron: 2 } },
    { label: 'Keep them under federal control' },
    { label: 'Cheaper loans for first-time buyers', econ: -0.5, cost: 15, set: { demand: 0.1 }, m: { 'n.affordability': 5 }, appeal: { young: 1.5 }, stake: { builders: 3 } },
  ], 2),
  designed('n2-ruralHousing', 'housing', 'Rural housing loans', 'Mortgages and repairs where banks rarely lend.',
    { cost: 12, m: { 'n.affordability': 5, 'n.supply': 2 }, appeal: { workers: 0.5, seniors: 0.5 }, stake: { farm: 2, builders: 2 } }, [
      pick('form', 'Form', [
        { label: 'Direct loans' },
        { label: 'Guarantees on bank loans', c: 0.5, e: 0.8, econ: 0.2 },
        { label: 'Repair grants for owners', e: 0.9, add: { appeal: { seniors: 0.5 } } },
      ]),
    ]),
  designed('n2-renterCredit', 'housing', 'Renters’ tax credit', 'A refundable credit when rent eats more than a third of income.',
    { cost: 150, set: { demand: 0.1 }, m: { 'n.affordability': 10, 'n.poverty': 3 }, appeal: { renters: 3, workers: 2, young: 1.5 } }, [
      level('share', 'Share of the excess covered', 25, 100, 25, 50, '%'),
      pick('who', 'Income limit', [
        { label: 'Under $50,000', c: 0.6, e: 0.7 },
        { label: 'Under $80,000' },
        { label: 'Under $120,000', c: 1.4, e: 1.15 },
      ], 1),
    ], { pos: { econ: -0.5 }, purse: true, hint: 'Where homes are scarce, landlords capture some of it.' }),
  prog('n2-investorHomes', 'housing', 'Limit big investors buying houses', 'Funds with hundreds of homes pay a fee on each new purchase.',
    { set: { demand: -0.05 }, m: { 'n.affordability': 4 }, appeal: { young: 1.5, middle: 0.5, business: -1 }, stake: { builders: -1, patron: -2 } }, { pos: { econ: -0.3 } }),
  designed('n2-federalLand', 'housing', 'Federal land for housing', 'Surplus federal sites turned into homes.',
    { cost: 5, set: { build: 0.3 }, m: { 'n.supply': 8 }, stake: { builders: 4 } }, [
      multi('land', 'Which land', [
        { label: 'Closed military bases', w: 1 },
        { label: 'Post office and office sites', w: 1 },
        { label: 'Desert land near western cities', w: 1.2, add: { m: { 'n.lands': -2 } } },
      ]),
      pick('terms', 'On what terms', [
        { label: 'Sold at market', econ: 0.3, e: 0.9, add: { rev: 3 } },
        { label: 'Leased to builders who keep a share affordable' },
        { label: 'Public housing on it', c: 3, econ: -0.4, add: { m: { 'n.affordability': 3 }, appeal: { renters: 1 } } },
      ], 1),
    ], { capital: 10, months: 24 }),
  prog('n2-factoryHomes', 'housing', 'Factory-built homes', 'One national code for manufactured and modular homes.',
    { set: { build: 0.2 }, m: { 'n.supply': 6, 'n.affordability': 3 }, stake: { builders: 2 } }, { pos: { econ: 0.4 } }),
  choice('n2-lumberTariffs', 'housing', 'Tariffs on lumber and building materials', 'Duties on Canadian lumber, steel and appliances.', [
    { label: 'Drop them', econ: 0.4, rev: -15, set: { build: 0.15 }, ind: { standing: 0.5 }, m: { 'n.supply': 5 }, stake: { builders: 4, labor: -1 } },
    { label: 'As they are' },
    { label: 'Raise them', econ: -0.3, rev: 25, set: { build: -0.2 }, m: { 'n.supply': -5, 'n.industry': 2 }, stake: { builders: -4, labor: 2 } },
  ], 1, { purse: true }),
  designed('n2-buildVisas', 'housing', 'Visas for construction workers', 'Work visas for the trades the country is short of.',
    { set: { build: 0.3 }, m: { 'n.supply': 7, 'n.wages': -1 }, appeal: { business: 1.5, seniors: -1 }, stake: { builders: 5, labor: -3 } }, [
      level('visas', 'Visas a year', 25, 250, 25, 100, ' thousand'),
      pick('tie', 'Tied to the employer', [
        { label: 'Tied to one employer', h: 1.2, add: { stake: { labor: -1 } } },
        { label: 'Free to change jobs' },
      ], 1),
    ], { pos: { soc: -0.4 } }),
  prog('n2-housingBank', 'housing', 'A housing finance fund', 'Low-cost loans for mixed-income buildings that repay over time.',
    { cost: 30, set: { build: 0.3 }, m: { 'n.supply': 7, 'n.affordability': 3 }, appeal: { renters: 1.5 }, stake: { builders: 2, labor: 2 } }, { pos: { econ: -0.6 }, purse: true }),

  // ====================== education & science ======================
  designed('n2-titleI', 'education', 'Title I for poor schools', 'Federal money for schools with many poor children.',
    { cost: 50, ind: { schools: 2.5 }, m: { 'n.schools': 8 }, appeal: { workers: 1, middle: 0.5 }, stake: { teachers: 4 } }, [
      level('more', 'Increase', 10, 100, 10, 50, '%'),
      pick('formula', 'Who gets it', [
        { label: 'The formula as it is' },
        { label: 'Concentrated on the poorest districts', e: 1.2, add: { stake: { teachers: -0.5 } } },
        { label: 'It follows the child, to any school', econ: 0.4, soc: 0.4, e: 0.85, add: { stake: { teachers: -3 }, appeal: { middle: 0.5 } } },
      ]),
      pick('strings', 'Strings', [
        { label: 'Schools decide' },
        { label: 'Tied to tutoring and reading', e: 1.15, h: 1.1 },
      ]),
    ], { pos: { econ: -0.4 }, purse: true }),
  designed('n2-idea', 'education', 'Special education funding', 'The share of special education Washington promised and never paid.',
    { cost: 70, ind: { schools: 2 }, m: { 'n.schools': 6, 'n.states': 3 }, appeal: { middle: 1.5 }, stake: { teachers: 3 } }, [
      level('share', 'Federal share of the extra cost', 15, 40, 5, 40, '%'),
    ], { pos: { econ: -0.3 }, purse: true }),
  designed('n2-schoolChoice', 'education', 'Federal school choice credit', 'A tax credit for gifts to scholarship funds for private school.',
    { cost: 15, ind: { schools: 0.5 }, m: { 'n.schools': 3 }, appeal: { middle: 1.5, affluent: 1 }, stake: { teachers: -6 } }, [
      level('cap', 'Credits a year', 1, 10, 1, 5, '$bn'),
      pick('who', 'Scholarships for', [
        { label: 'Low-income families', e: 0.9, add: { appeal: { workers: 0.8 } } },
        { label: 'Any family' },
      ], 1),
      pick('schools', 'Which schools', [
        { label: 'Private and religious schools' },
        { label: 'Plus homeschool and micro-schools', soc: 0.2, h: 1.2 },
      ]),
    ], { pos: { econ: 0.6, soc: 0.4 }, purse: true }),
  prog('n2-reading', 'education', 'Science of reading grants', 'Phonics, tutors and teacher training where children can’t read.',
    { cost: 6, ind: { schools: 1.5 }, m: { 'n.schools': 6 }, appeal: { middle: 0.5 }, stake: { teachers: 1 } }),
  choice('n2-educationDept', 'education', 'The Education Department', 'What the federal education agency does, or whether it exists.', [
    { label: 'Close it and send the money to the states', econ: 0.8, soc: 0.4, cost: -10, ind: { trust: -0.5 }, m: { 'n.schools': -3, 'n.states': 3 }, appeal: { middle: 0.5 }, stake: { teachers: -5, cityWorkers: -3 } },
    { label: 'As it is' },
    { label: 'Strengthen civil rights and test oversight', econ: -0.3, cost: 3, m: { 'n.schools': 2 }, stake: { teachers: 1 } },
  ], 1),
  designed('n2-idr', 'education', 'Income-driven loan repayment', 'Loan payments capped at a share of income, the rest forgiven in time.',
    { cost: 50, m: { 'n.collegeCost': 9 }, appeal: { young: 3, middle: -0.3 } }, [
      pick('pay', 'Payment', [
        { label: '5% of income above the basics', c: 1.6, e: 1.3 },
        { label: '10%' },
        { label: '15%', c: 0.5, e: 0.6 },
      ], 1),
      pick('forgive', 'What is left is forgiven after', [
        { label: '10 years', c: 1.4, e: 1.15 },
        { label: '20 years' },
        { label: 'Never', c: 0.3, e: 0.6, econ: 0.3 },
      ], 1),
    ], { pos: { econ: -0.4 }, purse: true }),
  designed('n2-collegeRisk', 'education', 'Colleges share the risk on loans', 'Colleges repay part of what their students can’t.',
    { ind: { schools: 0.5 }, m: { 'n.collegeCost': 6 }, appeal: { young: 0.5, middle: 0.5 }, stake: { teachers: -1 } }, [
      pick('share', 'Share of unpaid loans colleges repay', [
        { label: '10%', e: 0.5, h: 0.5 },
        { label: '25%' },
        { label: '50%', note: 'Programs that don’t pay off close fast.', e: 1.4, h: 1.8 },
      ], 1),
    ], { pos: { econ: 0.4 } }),
  designed('n2-communityCollege', 'education', 'Free community college', 'Two years of college with no tuition.',
    { cost: 80, ind: { schools: 1.5 }, m: { 'n.collegeCost': 10, 'n.wages': 1 }, appeal: { young: 3, workers: 1.5 }, stake: { teachers: 2 } }, [
      pick('who', 'Who', [
        { label: 'Low and middle incomes', c: 0.6, e: 0.75 },
        { label: 'Everyone' },
      ], 1),
      pick('split', 'Who pays', [
        { label: 'Washington three quarters, states the rest' },
        { label: 'Washington all of it', c: 1.3, add: { m: { 'n.states': 2 } } },
      ]),
    ], { pos: { econ: -0.6 }, purse: true }),
  designed('n2-endowmentTax', 'education', 'Tax on rich college endowments', 'A tax on the investment income of the wealthiest universities.',
    { rev: 8, m: { 'n.collegeCost': 3 }, appeal: { middle: 0.5 }, stake: { teachers: -1 } }, [
      level('rate', 'Rate', 1.4, 21, 1.4, 8.4, '%'),
      pick('who', 'Which colleges', [
        { label: 'Over $2 million per student' },
        { label: 'Over $500,000 per student', r: 1.5, h: 1.4 },
      ]),
      pick('use', 'Money goes to', [
        { label: 'The Treasury' },
        { label: 'Grants for poorer students', add: { m: { 'n.collegeCost': 2 }, appeal: { young: 0.5 } } },
      ]),
    ], { pos: { econ: 0.2, soc: 0.5 } }),
  designed('n2-researchAgencies', 'education', 'Research agencies', 'More money for the agencies that fund the country’s science.',
    { cost: 40, ind: { schools: 0.8, economy: 0.8 }, m: { 'n.research': 12, 'n.innovation': 5 } }, [
      level('more', 'Increase', 10, 100, 10, 30, '%'),
      multi('who', 'Which agencies', [
        { label: 'National Science Foundation', w: 1 },
        { label: 'National Institutes of Health', w: 1.5, add: { ind: { health: 0.5 } } },
        { label: 'The energy labs', w: 1, add: { m: { 'n.emissions': 1 } } },
        { label: 'NASA science', w: 0.6 },
        { label: 'Defense research', w: 0.6, add: { m: { 'x.military': 1 } } },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  designed('n2-talentVisas', 'education', 'Visas for scientists and engineers', 'More green cards and work visas for the highly skilled.',
    { m: { 'n.research': 7, 'n.innovation': 7, 'x.gdp': 0.1 }, appeal: { business: 2, workers: -1, seniors: -0.5 }, stake: { chamber: 4, labor: -2 } }, [
      level('more', 'More visas a year', 50, 300, 50, 150, ' thousand'),
      pick('who', 'Who gets them', [
        { label: 'A lottery, as now', e: 0.8 },
        { label: 'Graduates of American universities' },
        { label: 'Highest wage offers first', e: 1.1, h: 0.8, add: { appeal: { workers: 0.5 } } },
      ], 1),
    ], { pos: { soc: -0.3 } }),
  prog('n2-overheadCap', 'education', 'Cap university overhead on grants', 'Research grants pay no more than 15% for buildings and administrators.',
    { cost: -20, m: { 'n.research': -5 }, stake: { teachers: -2 } }, { pos: { econ: 0.5, soc: 0.3 } }),
  prog('n2-researchSecurity', 'education', 'Guard research from foreign spying', 'Disclosure rules and security checks at labs with federal money.',
    { cost: 3, ind: { standing: 0.5 }, m: { 'n.research': 2, 'n.readiness': 2 } }, { pos: { soc: 0.2 } }),

  // ====================== parks & public lands ======================
  designed('n2-parksBacklog', 'parks', 'Clear the parks maintenance backlog', 'Roads, water systems and visitor centers long overdue for repair.',
    { cost: 10, ind: { parks: 3 }, m: { 'n.parks': 10 }, appeal: { affluent: 1, seniors: 0.5 }, stake: { greens: 2, labor: 1 } }, [
      level('share', 'Backlog fixed in five years', 20, 100, 10, 50, '%'),
      pick('pay', 'Paid by', [
        { label: 'The budget' },
        { label: 'Oil and gas royalties', econ: 0.2 },
        { label: 'Higher entry fees', c: 0.6, add: { appeal: { workers: -0.5, young: -0.5 } } },
      ]),
    ]),
  prog('n2-rangers', 'parks', 'Hire park rangers', 'Rangers and maintenance crews back to full strength.',
    { cost: 3, ind: { parks: 1.5 }, m: { 'n.parks': 6 }, stake: { cityWorkers: 2, greens: 1 } }),
  choice('n2-parkFees', 'parks', 'Park entry fees', 'What a visit to a national park costs.', [
    { label: 'Free for everyone', cost: 3, m: { 'n.parks': 2 }, appeal: { workers: 1, young: 1 } },
    { label: 'As they are' },
    { label: 'Foreign visitors pay more', rev: 1, m: { 'n.parks': 3 }, appeal: { seniors: 0.3 } },
    { label: 'Timed reservations at crowded parks', rev: 1, ind: { parks: 1 }, m: { 'n.parks': 4 }, appeal: { workers: -0.5 } },
  ], 1),
  designed('n2-concessions', 'parks', 'Private operators in the parks', 'Companies run more of what the Park Service runs now.',
    { rev: 1, m: { 'n.parks': 5 }, appeal: { affluent: 0.5 }, stake: { chamber: 2, cityWorkers: -2, greens: -1 } }, [
      pick('what', 'What they run', [
        { label: 'Lodges and food', h: 0.5 },
        { label: 'Campgrounds too' },
        { label: 'Park operations under contract', h: 1.6, add: { stake: { cityWorkers: -2 } } },
      ], 1),
    ], { pos: { econ: 0.6 } }),
  designed('n2-newParks', 'parks', 'New parks and monuments', 'Protect new places as national parks and monuments.',
    { ind: { parks: 2, environment: 1 }, m: { 'n.parks': 7 }, stake: { greens: 3, farm: -2, chamber: -1 } }, [
      multi('which', 'Which places', [
        { label: 'Desert and canyon land in the West', w: 1, add: { m: { 'n.lands': 2 }, stake: { farm: -1 } } },
        { label: 'Historic sites', w: 1, add: { ind: { cohesion: 0.5 } } },
        { label: 'Parks in and near cities', w: 0.8, add: { appeal: { young: 0.5 } } },
      ]),
    ], { pos: { soc: -0.2 } }),
  prog('n2-outdoorRec', 'parks', 'Outdoor recreation package', 'Trails, campgrounds, broadband at visitor centers and online passes.',
    { cost: 2, ind: { parks: 1 }, m: { 'n.parks': 4 }, appeal: { young: 0.5 } }),
  designed('n2-grazing', 'parks', 'Grazing fees on public land', 'What ranchers pay to graze cattle on federal land.',
    { rev: 1, ind: { environment: 1 }, m: { 'n.lands': 6 }, stake: { farm: -4, greens: 2 } }, [
      level('fee', 'Fee', 2, 12, 1, 5, '$ an animal a month', 'It has been about $1.35 for decades.'),
    ], { pos: { econ: -0.2 } }),
  choice('n2-landTransfer', 'parks', 'Federal land in the West', 'Who owns the half of the West that Washington does.', [
    { label: 'Transfer much of it to the states', note: 'Local control. States may sell what they can’t afford to manage.', econ: 0.6, soc: 0.5, m: { 'n.lands': -8, 'n.states': 4 }, appeal: { affluent: -1 }, stake: { greens: -6, farm: 4, chamber: 2 } },
    { label: 'Sell some near cities for homes', econ: 0.4, rev: 10, set: { build: 0.1 }, m: { 'n.lands': -4, 'n.supply': 3 }, stake: { greens: -3, builders: 3 } },
    { label: 'Keep it federal' },
  ], 2),
  designed('n2-wildfire', 'parks', 'Wildfire and forest management', 'Fewer catastrophic fires on federal land.',
    { cost: 15, ind: { environment: 1.5 }, m: { 'n.lands': 7, 'n.disaster': 5 }, stake: { greens: 1 } }, [
      multi('what', 'What it does', [
        { label: 'Thinning and controlled burns', w: 1.5 },
        { label: 'Year-round federal firefighters', w: 1.5, add: { stake: { cityWorkers: 1 } } },
        { label: 'Logging to clear dead timber', w: 1, econ: 0.2, add: { stake: { greens: -1.5, farm: 1 } } },
      ]),
      FED_RUN('The Forest Service'),
    ]),
  designed('n2-conserve', 'parks', 'Conserve 30% of land and water by 2030', 'A national goal for land and water left in its natural state.',
    { cost: 12, ind: { environment: 3 }, m: { 'n.lands': 9, 'n.emissions': 2 }, stake: { greens: 5, farm: -1 } }, [
      pick('how', 'How', [
        { label: 'Paying farmers and ranchers to conserve', add: { stake: { farm: 2 } } },
        { label: 'New protected areas', h: 1.5, add: { stake: { farm: -2 } } },
        { label: 'Both', c: 1.4, e: 1.25, h: 1.2 },
      ]),
    ], { pos: { econ: -0.3, soc: -0.3 } }),
  designed('n2-miningLaw', 'parks', 'Mining law reform', 'Miners on federal land pay royalties and a bond for cleanup, unlike since 1872.',
    { rev: 3, ind: { environment: 1 }, m: { 'n.lands': 5 }, stake: { chamber: -2, greens: 3 } }, [
      level('royalty', 'Royalty', 2, 12, 1, 8, '%'),
      pick('cleanup', 'Abandoned mines', [
        { label: 'Left as they are', e: 0.8 },
        { label: 'A fee pays to clean them up', c: 1, add: { m: { 'n.lands': 2 }, cost: 1 } },
      ], 1),
    ], { pos: { econ: -0.3 } }),
  prog('n2-criticalMines', 'parks', 'Fast-track critical mineral mines', 'Permits in two years for lithium, copper and rare earths.',
    { m: { 'n.lands': -5, 'n.industry': 4, 'n.innovation': 2 }, stake: { greens: -4, chamber: 3, labor: 1 } }, { pos: { econ: 0.5 } }),
  prog('n2-lwcf', 'parks', 'Fully fund land conservation', 'The Land and Water Conservation Fund, paid from offshore royalties.',
    { cost: 3, ind: { parks: 1, environment: 1 }, m: { 'n.lands': 5, 'n.parks': 3 }, stake: { greens: 3 } }),

  // ====================== infrastructure ======================
  designed('n2-gasTax', 'streets', 'Highway Trust Fund: the gas tax', 'Raise the federal fuel tax, unchanged since 1993.',
    { rev: 60, ind: { roads: 2 }, m: { 'n.roads': 10, 'n.energyPrice': -4 }, appeal: { workers: -1.5, middle: -1, seniors: -0.5 }, stake: { builders: 3, labor: 2, chamber: 1 } }, [
      level('cents', 'Raise by', 5, 30, 5, 15, '¢ a gallon'),
      pick('index', 'After that', [
        { label: 'Fixed' },
        { label: 'Rises with inflation', r: 1.2, h: 1.1 },
      ], 1),
      pick('ev', 'Electric cars', [
        { label: 'Exempt', r: 0.9 },
        { label: 'A yearly fee', add: { stake: { greens: -0.5 } } },
      ], 1),
    ], { pos: { econ: -0.2 }, purse: true }),
  prog('n2-fixItFirst', 'streets', 'Fix it first', 'Highway money goes to repair before new lanes.',
    { ind: { roads: 2 }, m: { 'n.roads': 8, 'n.emissions': 1 }, stake: { builders: -1, greens: 2 } }),
  designed('n2-bridges', 'streets', 'Bridge repair program', 'The bridges rated poor, fixed or replaced.',
    { cost: 15, ind: { roads: 2, safety: 0.3 }, m: { 'n.roads': 9 }, stake: { builders: 3, labor: 2 } }, [
      level('count', 'Bridges', 2000, 15000, 1000, 6000, ''),
      pick('who', 'Who picks them', [
        { label: 'The states' },
        { label: 'A federal list, worst first', e: 1.15, add: { m: { 'n.states': -1 } } },
      ]),
      FED_RUN('State highway departments'),
    ], { purse: true }),
  choice('n2-tolls', 'streets', 'Tolls on the interstates', 'Whether states may charge to drive the interstates.', [
    { label: 'Ban new tolls', econ: -0.1, m: { 'n.roads': -2 }, appeal: { workers: 0.5 } },
    { label: 'As now' },
    { label: 'Let states toll and lease them to private operators', econ: 0.6, rev: 20, m: { 'n.roads': 6, 'n.states': 3 }, appeal: { workers: -1.5, middle: -1 }, stake: { chamber: 2, labor: -1 } },
  ], 1),
  prog('n2-prevailingWage', 'streets', 'Suspend prevailing-wage rules', 'Federal projects need not pay local union-scale wages.',
    { cost: -10, m: { 'n.roads': 4, 'n.wages': -3 }, stake: { labor: -6, builders: 4 } }, { pos: { econ: 0.7 } }),
  prog('n2-safeStreets', 'streets', 'Safe streets grants', 'Money for towns to redesign the roads where people die.',
    { cost: 3, ind: { safety: 1, roads: 0.5 }, m: { 'n.roads': 4 } }),
  designed('n2-railCorridors', 'streets', 'New intercity rail corridors', 'Faster, more frequent trains between nearby cities.',
    { cost: 15, ind: { transit: 4 }, m: { 'n.rail': 12 }, appeal: { young: 1, seniors: 0.5 }, stake: { labor: 3 } }, [
      level('lines', 'Corridors', 5, 40, 5, 15, ''),
      pick('speed', 'Speed', [
        { label: 'Better conventional trains' },
        { label: '110 mph trains', c: 1.4, e: 1.3, k: 1.5 },
      ]),
      pick('runBy', 'Who runs them', [
        { label: 'Amtrak' },
        { label: 'Private operators bidding for each line', c: 0.85, e: 0.9, econ: 0.4, add: { stake: { labor: -2 } } },
      ]),
    ], { capital: 60, months: 36, pos: { econ: -0.3 } }),
  choice('n2-amtrak', 'streets', 'Amtrak’s subsidy', 'What Washington pays to keep passenger trains running.', [
    { label: 'End it outside the Northeast', econ: 0.7, cost: -8, ind: { transit: -3 }, m: { 'n.rail': -10 }, appeal: { young: -0.5 }, stake: { labor: -3 } },
    { label: 'As it is' },
    { label: 'Double it', econ: -0.4, cost: 8, ind: { transit: 2 }, m: { 'n.rail': 8 }, stake: { labor: 2 } },
  ], 1),
  designed('n2-freightSafety', 'streets', 'Freight rail safety rules', 'After the derailments: rules for the railroads.',
    { ind: { safety: 1 }, m: { 'n.rail': 6, 'n.industry': -1 }, stake: { labor: 2, chamber: -2 } }, [
      multi('rules', 'Rules', [
        { label: 'Two-person crews', w: 1, add: { stake: { labor: 2 } } },
        { label: 'Hot-bearing detectors every ten miles', w: 1 },
        { label: 'Tougher tank cars for hazardous loads', w: 1 },
      ]),
      PENALTY,
    ], { pos: { econ: -0.2 } }),
  designed('n2-transitGrants', 'streets', 'Transit capital grants', 'Federal money for new subway, light rail and bus lines.',
    { cost: 25, ind: { transit: 4, environment: 1 }, m: { 'n.rail': 9 }, appeal: { young: 1.5, workers: 1 }, stake: { labor: 2, greens: 2, builders: 1 } }, [
      level('share', 'Federal share', 30, 80, 10, 50, '%'),
      pick('strings', 'Conditions', [
        { label: 'None' },
        { label: 'Only where towns allow homes near stations', e: 1.2, add: { set: { build: 0.1 }, m: { 'n.supply': 2 } } },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  prog('n2-railPermits', 'streets', 'Fast-track rail permits', 'Rail on existing rights-of-way skips full environmental review.',
    { m: { 'n.rail': 5 }, stake: { labor: 1, greens: -1 } }, { pos: { econ: 0.3 } }),
  prog('n2-transitOps', 'streets', 'Help with transit operating costs', 'Federal money to keep buses and trains running, not just to build them.',
    { cost: 15, ind: { transit: 3 }, m: { 'n.rail': 6 }, stake: { labor: 2 } }, { pos: { econ: -0.4 } }),
  designed('n2-transmission', 'streets', 'Transmission line permitting', 'Who decides where new power lines go.',
    { m: { 'n.grid': 10, 'n.energyPrice': 4, 'n.emissions': 4 }, stake: { greens: 2, farm: -2, chamber: 2 } }, [
      pick('who', 'Who sites the lines', [
        { label: 'States, with deadlines', e: 0.5, h: 0.4 },
        { label: 'A federal backstop if states stall' },
        { label: 'Federal siting, with eminent domain', e: 1.3, h: 1.6, add: { m: { 'n.states': -2 }, stake: { farm: -2 } } },
      ], 1),
      pick('pays', 'Who pays', [
        { label: 'Those who benefit' },
        { label: 'Spread across every bill', e: 1.1, h: 1.2 },
      ]),
    ], { pos: { econ: 0.2 } }),
  designed('n2-connectivity', 'streets', 'Internet bill help', 'A monthly discount on home internet.',
    { cost: 10, m: { 'n.grid': 5, 'n.poverty': 1 }, appeal: { workers: 1, seniors: 0.5 } }, [
      level('amount', 'Discount', 10, 50, 5, 30, '$ a month'),
      pick('who', 'Who qualifies', [
        { label: 'Low-income households' },
        { label: 'Plus rural households', c: 1.3, e: 1.2, add: { stake: { farm: 1 } } },
      ]),
    ], { pos: { econ: -0.3 } }),
  choice('n2-jonesAct', 'streets', 'Shipping between American ports', 'The 1920 rule that only American-built ships may carry cargo between our ports.', [
    { label: 'Repeal it', econ: 0.7, m: { 'n.grid': 4, 'n.trade': 3, 'n.energyPrice': 2, 'n.industry': -3 }, stake: { labor: -4, defense: -2, chamber: 2 } },
    { label: 'Keep it' },
    { label: 'Keep it and fund American shipyards', econ: -0.3, cost: 15, m: { 'n.grid': 2, 'n.industry': 3, 'x.military': 1 }, stake: { labor: 3, defense: 2 } },
  ], 1),
  prog('n2-gridSecurity', 'streets', 'Harden the grid', 'Protection against attack, heat and storms for the substations that matter most.',
    { cost: 8, ind: { safety: 0.5 }, m: { 'n.grid': 7, 'n.disaster': 3 }, stake: { labor: 1 } }),
  prog('n2-spectrum', 'streets', 'Auction more airwaves', 'Federal spectrum sold for faster wireless.',
    { rev: 10, m: { 'n.grid': 5, 'n.innovation': 2 }, stake: { chamber: 2, defense: -1 } }, { pos: { econ: 0.3 } }),

  // ====================== economy ======================
  designed('n2-permitting', 'economy', 'Permitting reform', 'Faster environmental reviews and fewer lawsuits for big projects.',
    { ind: { economy: 1.5, environment: -0.5 }, m: { 'n.jobs': 6, 'n.grid': 3, 'x.gdp': 0.1 }, stake: { chamber: 4, builders: 3, labor: 2, greens: -2 } }, [
      pick('deadline', 'Review deadline', [
        { label: 'One year', e: 1.2, h: 1.3 },
        { label: 'Two years' },
        { label: 'No deadline, one review per project', e: 0.7, h: 0.7 },
      ], 1),
      pick('suits', 'Lawsuits', [
        { label: 'As now', e: 0.7, h: 0.6 },
        { label: 'Within 150 days of approval' },
      ], 1),
      pick('which', 'Which projects', [
        { label: 'Clean energy and power lines only', e: 0.6, h: 0.5, soc: -0.1, add: { stake: { greens: 2 } } },
        { label: 'All energy and infrastructure' },
        { label: 'Everything, mines and pipelines included', e: 1.2, h: 1.4, add: { stake: { greens: -2 } } },
      ], 1),
    ], { pos: { econ: 0.4 } }),
  prog('n2-workSharing', 'economy', 'Work-sharing instead of layoffs', 'Firms cut hours instead of jobs, and unemployment insurance fills the gap.',
    { cost: 5, m: { 'n.jobs': 5, 'n.wages': 1, 'x.jobless': -0.1 }, stake: { labor: 2, chamber: 1 } }),
  designed('n2-hiringCredit', 'economy', 'Hiring tax credit', 'A credit for each new hire from groups that struggle to find work.',
    { cost: 25, m: { 'n.jobs': 6, 'x.jobless': -0.15 }, appeal: { business: 1.5, workers: 0.5 }, stake: { chamber: 3 } }, [
      pick('who', 'For hiring', [
        { label: 'The long-term unemployed' },
        { label: 'Veterans and people leaving prison', add: { m: { 'n.veterans': 1 } } },
        { label: 'Anyone at all', note: 'Firms are paid for hires they would have made anyway.', c: 2, e: 1.3 },
      ]),
      level('credit', 'Credit per hire', 1000, 10000, 1000, 5000, '$'),
    ], { pos: { econ: 0.2 }, purse: true }),
  prog('n2-licensing', 'economy', 'Ease job licensing rules', 'Federal grants for states that cut licenses for barbers, florists and movers.',
    { cost: 1, m: { 'n.jobs': 4, 'n.wages': 1 }, appeal: { workers: 0.5, young: 0.5 } }, { pos: { econ: 0.4 } }),
  prog('n2-opportunityZones', 'economy', 'Opportunity zones', 'Tax breaks for investing in poor neighborhoods.',
    { cost: 10, m: { 'n.jobs': 3, 'n.poverty': 1 }, appeal: { affluent: 1, business: 1 }, stake: { patron: 2, builders: 2 } }, { pos: { econ: 0.4 } }),
  designed('n2-industrialFund', 'economy', 'Industrial strategy fund', 'Federal money to build what the country cannot afford to import.',
    { cost: 60, ind: { economy: 1.5, standing: 0.5 }, m: { 'n.industry': 12, 'x.trade': 0.2 }, appeal: { workers: 1.5 }, stake: { labor: 3, chamber: 2 } }, [
      multi('sectors', 'Which industries', [
        { label: 'Medicines and medical supplies', w: 1, add: { ind: { health: 0.3 } } },
        { label: 'Batteries and electric cars', w: 1, add: { m: { 'n.emissions': 1 } } },
        { label: 'Steel and aluminum', w: 0.8 },
        { label: 'Ships', w: 0.8, add: { m: { 'x.military': 1 } } },
        { label: 'Critical minerals', w: 0.6 },
      ]),
      pick('form', 'In what form', [
        { label: 'Grants' },
        { label: 'Loans and guarantees', c: 0.4, e: 0.7, econ: 0.2 },
        { label: 'The government takes a stake', c: 0.7, e: 0.9, econ: -0.3, add: { stake: { chamber: -1 } } },
      ]),
      pick('strings', 'Conditions', [
        { label: 'None', econ: 0.2 },
        { label: 'Union labor and no stock buybacks', e: 0.9, econ: -0.2, add: { stake: { labor: 3, chamber: -2 } } },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  prog('n2-expensing', 'economy', 'Full expensing for factories', 'Firms deduct the cost of new plants and machines at once.',
    { cost: 60, m: { 'n.industry': 7, 'x.gdp': 0.1, 'n.lowTaxes': 2 }, appeal: { business: 2.5 }, stake: { chamber: 5, labor: 1 } }, { pos: { econ: 0.6 }, purse: true }),
  prog('n2-farmCaps', 'economy', 'Cap farm payments', 'No farm collects more than $125,000 a year in subsidies.',
    { cost: -10, m: { 'n.industry': -1 }, appeal: { workers: 0.5 }, stake: { farm: -4 } }, { pos: { econ: 0.3 } }),
  prog('n2-mfgExtension', 'economy', 'Help for small factories', 'Engineers who help small manufacturers modernize.',
    { cost: 2, m: { 'n.industry': 4, 'n.innovation': 1 }, stake: { chamber: 1, labor: 1 } }),
  prog('n2-munitions', 'economy', 'Expand munitions production', 'Multi-year contracts so factories build lines for shells and missiles.',
    { cost: 20, m: { 'n.industry': 5, 'n.readiness': 3, 'x.military': 2 }, stake: { defense: 4, labor: 2 } }, { pos: { soc: 0.3 } }),
  designed('n2-aiRules', 'economy', 'Rules for artificial intelligence', 'What makers of powerful AI must do before release.',
    { ind: { trust: 1.5 }, m: { 'n.innovation': -2, 'n.trust': 3 }, appeal: { seniors: 0.5 }, stake: { chamber: -2 } }, [
      pick('approach', 'Approach', [
        { label: 'Voluntary standards', e: 0.4, h: 0.3, econ: 0.4 },
        { label: 'Testing and disclosure for the largest models' },
        { label: 'A license for powerful systems', e: 1.3, h: 1.7, econ: -0.4 },
      ], 1),
      pick('states', 'State laws', [
        { label: 'States may add their own' },
        { label: 'One national rule; states preempted', econ: 0.3, add: { m: { 'n.states': -2, 'n.innovation': 2 }, stake: { chamber: 2 } } },
      ]),
      PENALTY,
    ]),
  prog('n2-sbir', 'economy', 'Small business innovation grants', 'Seed money from federal agencies for small firms with new ideas.',
    { cost: 4, m: { 'n.innovation': 5 }, stake: { chamber: 1 } }),
  designed('n2-techHubs', 'economy', 'Regional tech hubs', 'Grants to turn regional universities and firms into the next tech centers.',
    { cost: 10, ind: { economy: 0.8 }, m: { 'n.innovation': 8, 'n.jobs': 2 }, stake: { chamber: 2 } }, [
      level('hubs', 'Hubs', 5, 30, 5, 10, ''),
      pick('chosen', 'How they are picked', [
        { label: 'Competition' },
        { label: 'One in every region', e: 0.85, add: { ind: { cohesion: 0.5 } } },
      ]),
    ], { pos: { econ: -0.2 } }),
  choice('n2-crypto', 'economy', 'Crypto rules', 'How digital currencies and exchanges are regulated.', [
    { label: 'Light, clear rules to keep it here', econ: 0.6, ind: { trust: -0.5 }, m: { 'n.innovation': 4 }, appeal: { young: 1 }, stake: { patron: 3 } },
    { label: 'As they are' },
    { label: 'Regulate it like securities', econ: -0.4, ind: { trust: 1 }, m: { 'n.innovation': -2 }, appeal: { young: -0.5 }, stake: { patron: -2 } },
  ], 1),
  designed('n2-privacy', 'economy', 'National data privacy law', 'What companies may collect and sell about you.',
    { ind: { trust: 2 }, m: { 'n.innovation': -2, 'n.trust': 3 }, appeal: { young: 1, seniors: 0.5 }, stake: { chamber: -2 } }, [
      pick('consent', 'Consent', [
        { label: 'You may opt out' },
        { label: 'They must ask first', e: 1.3, h: 1.5 },
      ]),
      pick('states', 'State laws', [
        { label: 'A floor; states may go further' },
        { label: 'One national rule', econ: 0.3, add: { m: { 'n.states': -1 }, stake: { chamber: 2 } } },
      ]),
      PENALTY,
    ]),
  prog('n2-startupVisa', 'economy', 'Start-up visas', 'Founders who raise money and hire Americans may stay.',
    { m: { 'n.innovation': 5, 'n.jobs': 1 }, appeal: { business: 1 }, stake: { chamber: 2 } }, { pos: { soc: -0.2 } }),

  // ====================== energy & climate ======================
  designed('n2-emissionRules', 'environment', 'Emission standards', 'Limits on what power plants, vehicles and wells may emit.',
    { ind: { environment: 5, economy: -1 }, m: { 'n.emissions': 14, 'n.energyPrice': -4 }, stake: { greens: 6, chamber: -4, labor: -1 } }, [
      multi('who', 'Covered', [
        { label: 'Power plants', w: 1.5 },
        { label: 'Cars and trucks', w: 1.5, add: { appeal: { workers: -0.5 } } },
        { label: 'Methane from oil and gas', w: 0.8 },
        { label: 'Factories', w: 0.7 },
      ]),
      pick('how', 'How strict', [
        { label: 'Modest', e: 0.5, h: 0.4 },
        { label: 'Ambitious' },
        { label: 'Zero by 2035', e: 1.3, h: 1.8 },
      ], 1),
      PHASE,
    ], { pos: { econ: -0.5 } }),
  designed('n2-cleanCredits', 'environment', 'Clean energy tax credits', 'Credits for building clean power and cleaner homes.',
    { cost: 80, ind: { environment: 4 }, m: { 'n.emissions': 12, 'n.energyPrice': 2 }, stake: { greens: 4, chamber: 2 } }, [
      level('credit', 'Credit', 10, 50, 5, 30, '%'),
      multi('what', 'What qualifies', [
        { label: 'Wind and solar', w: 1.5 },
        { label: 'Batteries', w: 0.8 },
        { label: 'Nuclear and geothermal', w: 0.8 },
        { label: 'Heat pumps and insulation', w: 0.8, add: { appeal: { middle: 0.5 } } },
        { label: 'Carbon capture', w: 0.5 },
      ]),
      pick('madeHere', 'Bonus for parts made here', [
        { label: 'No' },
        { label: 'Yes', c: 1.1, add: { m: { 'n.industry': 2 }, stake: { labor: 1 } } },
      ], 1),
    ], { pos: { econ: -0.3 }, purse: true }),
  prog('n2-epaCarbon', 'environment', 'Strip the EPA of carbon rules', 'Congress takes away the power to regulate greenhouse gases.',
    { ind: { environment: -3 }, m: { 'n.emissions': -8, 'n.energyPrice': 3 }, stake: { greens: -6, chamber: 4 } }, { pos: { econ: 0.6 } }),
  choice('n2-lng', 'environment', 'Natural gas exports', 'New terminals to ship gas to Europe and Asia.', [
    { label: 'Pause new terminals', econ: -0.3, m: { 'n.energyPrice': 3, 'n.emissions': 2, 'n.trade': -3, 'n.alliances': -2 }, stake: { greens: 3, chamber: -3, labor: -1 } },
    { label: 'Approve them as they come' },
    { label: 'Fast-track every terminal', econ: 0.4, m: { 'n.energyPrice': -3, 'n.trade': 5, 'n.alliances': 3, 'n.emissions': -2, 'x.trade': 0.2 }, stake: { greens: -3, chamber: 3, labor: 1 } },
  ], 1),
  choice('n2-spr', 'environment', 'Strategic petroleum reserve', 'The oil stored for an emergency.', [
    { label: 'Sell it down to cut gas prices', rev: 10, m: { 'n.energyPrice': 5, 'n.readiness': -3, 'x.inflation': -0.1 }, appeal: { workers: 1, middle: 0.5 } },
    { label: 'Refill it slowly' },
    { label: 'Refill it to the top', cost: 10, m: { 'n.energyPrice': -2, 'n.readiness': 3 } },
  ], 1),
  designed('n2-liheap', 'environment', 'Help with heating and cooling bills', 'Energy assistance for poor households.',
    { cost: 8, ind: { safetyNet: 1 }, m: { 'n.energyPrice': 5, 'n.poverty': 2 }, appeal: { workers: 1, seniors: 1 } }, [
      level('more', 'Increase', 25, 200, 25, 100, '%'),
      pick('who', 'Who', [
        { label: 'The poorest households' },
        { label: 'Plus seniors on fixed incomes', c: 1.3, add: { appeal: { seniors: 1 } } },
      ]),
    ], { pos: { econ: -0.3 } }),
  prog('n2-pipelines', 'environment', 'Approve new pipelines', 'Federal permits for oil and gas pipelines held up for years.',
    { m: { 'n.energyPrice': 6, 'n.emissions': -3, 'n.jobs': 1 }, stake: { greens: -5, labor: 2, chamber: 3 } }, { pos: { econ: 0.5 } }),
  prog('n2-gasHoliday', 'environment', 'Federal gas tax holiday', 'No federal tax at the pump for a year.',
    { rev: -55, m: { 'n.energyPrice': 6, 'n.roads': -4 }, appeal: { workers: 1.5, middle: 1 }, stake: { builders: -2 } }, { purse: true, hint: 'Economists say most of it goes to oil companies. Drivers notice it anyway.' }),
  prog('n2-dataCenters', 'environment', 'Data centers pay for their own power', 'New large users pay for the plants and lines built to serve them.',
    { m: { 'n.energyPrice': 5, 'n.innovation': -1 }, appeal: { middle: 0.5, workers: 0.5 }, stake: { chamber: -2 } }),
  designed('n2-efficiency', 'environment', 'Appliance efficiency standards', 'Rules for how much power furnaces, air conditioners and water heaters may use.',
    { m: { 'n.energyPrice': 4, 'n.emissions': 4 }, stake: { greens: 2, chamber: -1 } }, [
      multi('what', 'Covered', [
        { label: 'Furnaces and air conditioners', w: 1.5 },
        { label: 'Water heaters', w: 1 },
        { label: 'Gas stoves', w: 0.5, h: 2, soc: -0.2 },
      ], [0, 1]),
      pick('how', 'How strict', [
        { label: 'Modest', e: 0.6, h: 0.5 },
        { label: 'Strict', e: 1, h: 1 },
      ], 0),
    ], { pos: { econ: -0.3 } }),
  choice('n2-ethanol', 'environment', 'Ethanol in gasoline', 'The rule that blends corn ethanol into every gallon.', [
    { label: 'Repeal the mandate', econ: 0.5, m: { 'n.energyPrice': 2, 'n.emissions': 1 }, stake: { farm: -6 } },
    { label: 'As it is' },
    { label: 'Higher blends all year', m: { 'n.energyPrice': 2 }, stake: { farm: 4, greens: -1 } },
  ], 1),
  designed('n2-floodInsurance', 'environment', 'National flood insurance', 'What homeowners in flood zones pay for federal flood insurance.',
    { cost: -5, m: { 'n.disaster': 8 }, appeal: { owners: -1, seniors: -0.5 }, stake: { builders: -2 } }, [
      pick('premiums', 'Premiums', [
        { label: 'Subsidized, as before', e: 0.4, h: 0.3, c: 0 },
        { label: 'Priced to the risk, phased in' },
        { label: 'Priced to the risk at once', e: 1.2, h: 1.8 },
      ], 1),
      pick('buyouts', 'Homes flooded again and again', [
        { label: 'Rebuilt each time' },
        { label: 'Bought out', add: { m: { 'n.disaster': 2 }, cost: 2 } },
      ], 1),
    ], { pos: { econ: 0.3 } }),
  choice('n2-femaCost', 'environment', 'Who pays after disasters', 'How the cost of a disaster is split between Washington and the states.', [
    { label: 'States carry more; FEMA only for the worst', econ: 0.6, cost: -20, ind: { trust: -0.5 }, m: { 'n.disaster': -4, 'n.states': -5 } },
    { label: 'As it is' },
    { label: 'A bigger standing disaster fund', econ: -0.3, cost: 20, m: { 'n.disaster': 7, 'n.states': 3 } },
  ], 1, { purse: true }),
  designed('n2-buildingCodes', 'environment', 'Disaster-resistant building codes', 'New homes built to stand up to wind, fire and flood.',
    { cost: 3, m: { 'n.disaster': 7, 'n.supply': -1 }, stake: { builders: -2 } }, [
      pick('stick', 'How states are moved', [
        { label: 'Grants for states that adopt them' },
        { label: 'Disaster aid only where codes are adopted', e: 1.3, h: 1.6, add: { m: { 'n.states': -2 } } },
      ]),
    ]),
  prog('n2-weatherService', 'environment', 'Weather service and early warnings', 'Forecasters, radars and alerts that reach every phone.',
    { cost: 3, ind: { safety: 0.5 }, m: { 'n.disaster': 6 }, stake: { cityWorkers: 1 } }),
  designed('n2-reinsurance', 'environment', 'Federal catastrophe reinsurance', 'Washington backs home insurers so they stay in risky states.',
    { cost: 10, m: { 'n.disaster': 6, 'n.affordability': 1 }, appeal: { owners: 1 } }, [
      multi('perils', 'What it covers', [
        { label: 'Hurricanes', w: 1.5 },
        { label: 'Wildfires', w: 1 },
        { label: 'Earthquakes', w: 0.7 },
      ]),
    ], { pos: { econ: -0.3 } }),
  prog('n2-heatPlan', 'environment', 'Extreme heat plan', 'Cooling centers, alerts and work rules for the hottest days.',
    { cost: 2, ind: { health: 0.5 }, m: { 'n.disaster': 4 }, appeal: { seniors: 0.5, workers: 0.5 } }),

  // ====================== government ======================
  designed('n2-inspectors', 'civic', 'Independent inspectors general', 'The watchdogs inside every agency.',
    { cost: 1, ind: { trust: 2 }, m: { 'n.trust': 6 }, stake: { cityWorkers: 1 } }, [
      pick('removal', 'Who can fire them', [
        { label: 'The president, at will', e: 0.4 },
        { label: 'The president, for cause and with notice' },
        { label: 'For cause only, with a court check', e: 1.2, h: 1.2 },
      ], 1),
      multi('powers', 'Powers', [
        { label: 'Subpoena former officials', w: 1 },
        { label: 'Publish every report', w: 1 },
        { label: 'Their own lawyers', w: 0.5 },
      ]),
    ]),
  choice('n2-civilService', 'civic', 'The civil service', 'Whether career staff can be fired for politics.', [
    { label: 'Make many jobs at-will', note: 'Easier to fire poor performers, and loyal ones are easier to hire.', econ: 0.6, soc: 0.3, cost: -10, ind: { trust: -1.5 }, m: { 'n.trust': -3 }, appeal: { business: 1 }, stake: { cityWorkers: -7 } },
    { label: 'Merit rules as they are' },
    { label: 'Protect career staff from political firing', econ: -0.2, ind: { trust: 1 }, m: { 'n.trust': 3 }, stake: { cityWorkers: 4 } },
  ], 1),
  designed('n2-ethics', 'civic', 'Ethics rules for officials', 'What officials may take and do once they leave.',
    { ind: { trust: 3 }, m: { 'n.trust': 7 }, stake: { patron: -2, chamber: -1 } }, [
      multi('rules', 'Rules', [
        { label: 'No lobbying for five years after leaving', w: 1 },
        { label: 'No gifts or paid travel', w: 1 },
        { label: 'Presidents release their tax returns', w: 0.6 },
        { label: 'A binding ethics code for the Supreme Court', w: 1 },
      ]),
      PENALTY,
    ]),
  designed('n2-campaignMoney', 'civic', 'Campaign money rules', 'Who may give to campaigns, how much, and whether we know.',
    { ind: { trust: 2 }, m: { 'n.trust': 5 }, stake: { patron: -3, chamber: -1 } }, [
      pick('approach', 'Approach', [
        { label: 'Disclose every donor' },
        { label: 'Disclosure and tighter limits', e: 1.2, h: 1.3, soc: -0.2, add: { stake: { patron: -2 } } },
        { label: 'No limits, but instant disclosure', e: 0.8, h: 0.6, econ: 0.4, add: { stake: { patron: 2 } } },
      ]),
      multi('covers', 'Covers', [
        { label: 'Super PACs', w: 1.5 },
        { label: 'Nonprofits that spend on elections', w: 1 },
        { label: 'Online ads', w: 0.6 },
      ]),
    ]),
  designed('n2-electionSecurity', 'civic', 'Election security grants', 'Money and help for county election offices.',
    { cost: 2, ind: { trust: 2 }, m: { 'n.trust': 5, 'n.states': 1 } }, [
      multi('what', 'What it pays for', [
        { label: 'Paper ballots everywhere', w: 1.5 },
        { label: 'Audits after every election', w: 1 },
        { label: 'Cyber help for county offices', w: 1 },
        { label: 'Protection for election workers', w: 0.6 },
      ]),
    ]),
  designed('n2-budgetProcess', 'civic', 'Budget process reform', 'How Congress passes a budget, or fails to.',
    { ind: { trust: 2 }, m: { 'n.trust': 5, 'n.states': 1 }, stake: { cityWorkers: 2 } }, [
      multi('rules', 'Changes', [
        { label: 'No shutdowns: last year’s budget runs on', w: 1.5 },
        { label: 'Two-year budgets', w: 1 },
        { label: 'The president may veto single items', w: 0.8, econ: 0.2, add: { cost: -10 } },
        { label: 'No earmarks', w: 0.6, econ: 0.1 },
      ]),
    ]),
  choice('n2-fiscalRule', 'civic', 'The debt ceiling and fiscal rules', 'What limits how much the country borrows.', [
    { label: 'Scrap the debt ceiling', note: 'No more standoffs over default. One fewer brake on borrowing.', econ: -0.4, ind: { trust: 1.5 }, m: { 'n.trust': 4 } },
    { label: 'As it is' },
    { label: 'A deficit target with automatic cuts', econ: 0.5, cost: -40, m: { 'n.trust': 2, 'x.inflation': -0.1 }, stake: { cityWorkers: -1 } },
    { label: 'A balanced budget amendment', note: 'Borrowing ends except in war or recession. Something big has to give.', econ: 1, cost: -100, m: { 'n.states': -3, 'x.gdp': -0.1, 'x.inflation': -0.2 }, appeal: { business: 1.5, seniors: -1 }, stake: { cityWorkers: -3, seniorsCouncil: -3 } },
  ], 1, { purse: true }),
  prog('n2-termLimits', 'civic', 'Term limits for Congress', 'Push a constitutional amendment: twelve years in each chamber.',
    { ind: { trust: 1.5 }, m: { 'n.trust': 4 }, appeal: { middle: 0.5, young: 0.5 } }, { hint: 'Popular everywhere except in Congress.' }),
  designed('n2-civics', 'civic', 'Civics education grants', 'Teaching how the country works, and its history.',
    { cost: 2, ind: { cohesion: 1.5, schools: 0.3 }, m: { 'n.unity': 6 }, stake: { teachers: 1 } }, [
      multi('what', 'What is taught', [
        { label: 'American history and the founding', w: 1, soc: 0.2 },
        { label: 'How government works', w: 1 },
        { label: 'Debate and telling news from noise', w: 0.8, soc: -0.1 },
      ]),
    ]),
  choice('n2-statehood', 'civic', 'Statehood for DC and Puerto Rico', 'Whether the country adds a 51st or 52nd state.', [
    { label: 'Neither' },
    { label: 'Puerto Rico, if it votes yes', soc: -0.2, m: { 'n.unity': 3 } },
    { label: 'Both', note: 'Two more states and four more senators. The other party calls it a power grab.', soc: -0.7, ind: { cohesion: -1 }, m: { 'n.unity': -3 }, appeal: { young: 1, seniors: -1 } },
  ], 0),
  prog('n2-english', 'civic', 'English as the official language', 'Federal business conducted in English.',
    { ind: { cohesion: 0.5 }, m: { 'n.unity': 2 }, appeal: { seniors: 1.5, young: -1 } }, { pos: { soc: 0.7 } }),
  designed('n2-socialMedia', 'civic', 'Rules for social media', 'What platforms must do about children, bots and their algorithms.',
    { ind: { cohesion: 2, trust: 1 }, m: { 'n.unity': 6 }, appeal: { middle: 1, seniors: 0.5, young: -0.5 }, stake: { chamber: -2 } }, [
      multi('rules', 'Rules', [
        { label: 'Age checks for under-16s', w: 1, add: { appeal: { middle: 0.5 } } },
        { label: 'Label foreign bot networks', w: 1 },
        { label: 'Liability for what they amplify', w: 1, h: 1.5, add: { stake: { chamber: -2 } } },
        { label: 'Open algorithms to researchers', w: 0.6 },
      ]),
      PENALTY,
    ], { pos: { soc: 0.2 } }),
  prog('n2-localNews', 'civic', 'Support local news', 'A tax credit for every local reporter on the payroll.',
    { cost: 2, ind: { trust: 1, cohesion: 1 }, m: { 'n.unity': 4, 'n.trust': 2 } }, { pos: { econ: -0.2 } }),
  prog('n2-publicMedia', 'civic', 'Restore public broadcasting', 'Federal money for public radio and television stations.',
    { cost: 2, ind: { cohesion: 0.8 }, m: { 'n.unity': 3 }, appeal: { affluent: 0.5, seniors: 0.5 } }, { pos: { econ: -0.2, soc: -0.3 } }),
  choice('n2-court', 'civic', 'The Supreme Court', 'How long justices serve, and how many there are.', [
    { label: 'Eighteen-year terms', soc: -0.3, ind: { trust: 1 }, m: { 'n.trust': 3, 'n.unity': -1 } },
    { label: 'As it is' },
    { label: 'Add four justices', note: 'A new majority, and a precedent the other side will use.', soc: -0.8, ind: { trust: -2, cohesion: -2 }, m: { 'n.trust': -4, 'n.unity': -5 } },
  ], 1),
  designed('n2-blockGrants', 'civic', 'Flexible block grants', 'Fold narrow federal programs into broad grants the states spend as they see fit.',
    { ind: { trust: 0.5, safetyNet: -0.5 }, m: { 'n.states': 8 }, stake: { cityWorkers: -2 } }, [
      multi('programs', 'Programs folded in', [
        { label: 'Job training', w: 1 },
        { label: 'Child care', w: 1 },
        { label: 'Public health', w: 1 },
        { label: 'Housing', w: 1 },
        { label: 'Transportation', w: 1.5 },
      ]),
      pick('strings', 'Strings', [
        { label: 'Report only', e: 1.1, h: 1.2, econ: 0.3, add: { ind: { trust: -0.3 } } },
        { label: 'Broad goals and audits' },
      ], 1),
      pick('money', 'Money', [
        { label: 'The same money, fewer rules' },
        { label: 'Ten percent less, fewer rules', econ: 0.3, add: { cost: -20, m: { 'n.states': -2 } } },
      ]),
    ], { pos: { econ: 0.5 } }),
  designed('n2-revenueSharing', 'civic', 'Revenue sharing', 'A fixed share of federal income tax sent to states and cities, no strings.',
    { cost: 80, ind: { trust: 1 }, m: { 'n.states': 12 }, appeal: { middle: 0.5 }, stake: { cityWorkers: 3, teachers: 1, police: 1 } }, [
      level('share', 'Share of the income tax', 1, 5, 0.5, 2, '%'),
      pick('formula', 'Shared by', [
        { label: 'Population' },
        { label: 'Need', e: 1.1, add: { m: { 'n.poverty': 1 } } },
        { label: 'How hard states tax themselves', e: 0.9 },
      ]),
    ], { pos: { econ: -0.3 }, purse: true }),
  prog('n2-unfunded', 'civic', 'No unfunded mandates', 'Washington may not order states to do what it will not pay for.',
    { ind: { trust: 0.5 }, m: { 'n.states': 6 }, appeal: { business: 0.5 } }, { pos: { econ: 0.4 } }),
  choice('n2-preemption', 'civic', 'Federal preemption of state laws', 'Whether national rules override the states’ own.', [
    { label: 'Let states lead', note: 'Fifty experiments, and fifty rulebooks for every firm.', m: { 'n.states': 4, 'n.unity': -2 }, stake: { chamber: -3 } },
    { label: 'Case by case' },
    { label: 'One national rulebook for business', econ: 0.6, m: { 'n.states': -5, 'n.jobs': 2, 'x.gdp': 0.05 }, stake: { chamber: 5 } },
  ], 1),
  designed('n2-census', 'civic', 'The census', 'How the country is counted, which sets seats and federal money.',
    { cost: 1, ind: { trust: 1 }, m: { 'n.states': 4 } }, [
      pick('who', 'Who is counted for seats', [
        { label: 'Every resident, as now' },
        { label: 'Citizens only', soc: 0.7, add: { m: { 'n.unity': -3 }, ind: { cohesion: -1 }, appeal: { young: -0.5, seniors: 0.5 } } },
      ]),
      pick('method', 'Method', [
        { label: 'Door to door' },
        { label: 'Online first, with statistical fill-in', c: 0.7, e: 1.05 },
      ]),
    ]),
  prog('n2-pilt', 'civic', 'Pay states for federal land', 'Full payments in lieu of taxes to counties full of untaxable federal land.',
    { cost: 2, m: { 'n.states': 4 }, stake: { farm: 1 } }),
  prog('n2-waivers', 'civic', 'Waivers for state experiments', 'States may try their own way of running federal programs, if results are measured.',
    { ind: { trust: 0.5 }, m: { 'n.states': 5 } }, { pos: { econ: 0.3 } }),
];

/** Which part of its area each federal measure belongs to, where its scores alone don't say. */
export const NATION_TOPIC: Record<string, string> = {
  'n-income': 'n.lowTaxes', 'n-incomeShape': 'n.lowTaxes', 'n-corporate': 'n.lowTaxes', 'n-buyAmerican': 'n.trade',
  'n-irs': 'n.lowTaxes', 'n-childCredit': 'n.lowTaxes',
  'n-defense': 'n.readiness', 'n-guns': 'n.border', 'n-nuclearModern': 'n.readiness',
  'n-health': 'n.medicare', 'n-abortion': 'n.coverage', 'n-pandemic': 'n.costs',
  'n-social': 'n.retirement', 'n-immigration': 'n.poverty', 'n-paidLeave': 'n.wages',
  'n-housing': 'n.affordability', 'n-zoning': 'n.supply', 'n-vouchers': 'n.affordability', 'n-downPayment': 'n.affordability',
  'n-schools': 'n.schools', 'n-science': 'n.research', 'n-tradeSchools': 'n.schools',
  'n-parks': 'n.parks',
  'n-roads': 'n.roads', 'n-transit': 'n.rail',
  'n-regulation': 'n.jobs', 'n-industry': 'n.industry', 'n-cannabis': 'n.jobs', 'n-fed': 'n.jobs', 'n-farmBill': 'n.industry',
  // second wave
  'n2-capGains': 'n.lowTaxes', 'n2-wealthTax': 'n.lowTaxes', 'n2-estateTax': 'n.lowTaxes', 'n2-vat': 'n.lowTaxes', 'n2-directFile': 'n.lowTaxes', 'n2-salt': 'n.lowTaxes',
  'n2-tariffs': 'n.trade', 'n2-tradeAdjust': 'n.trade', 'n2-exportControls': 'n.trade', 'n2-tradeEnforce': 'n.trade',
  'n2-procurement': 'n.readiness', 'n2-forceSize': 'n.readiness',
  'n2-securityAid': 'n.alliances', 'n2-burdenShare': 'n.alliances', 'n2-diplomats': 'n.alliances', 'n2-sanctions': 'n.alliances',
  'n2-borderStaff': 'n.border', 'n2-asylumCourts': 'n.border', 'n2-everify': 'n.border', 'n2-legalStatus': 'n.border', 'n2-fentanylScan': 'n.border',
  'n2-vaChoice': 'n.veterans', 'n2-vaStaff': 'n.veterans', 'n2-giBill': 'n.veterans', 'n2-vetHomeless': 'n.veterans', 'n2-toxicExposure': 'n.veterans', 'n2-claimsBacklog': 'n.veterans',
  'n2-acaSubsidies': 'n.coverage', 'n2-medicaidFormula': 'n.coverage', 'n2-workRules': 'n.coverage', 'n2-autoEnroll': 'n.coverage',
  'n2-priceTransparency': 'n.costs', 'n2-siteNeutral': 'n.costs', 'n2-drugCaps': 'n.costs', 'n2-medicalDebt': 'n.costs', 'n2-drugImports': 'n.costs', 'n2-hospitalMergers': 'n.costs', 'n2-hsa': 'n.costs',
  'n2-medicareAge': 'n.medicare', 'n2-medicareAdvantage': 'n.medicare', 'n2-premiumSupport': 'n.medicare', 'n2-medicareTax': 'n.medicare', 'n2-homeCare': 'n.medicare', 'n2-medicareFraud': 'n.medicare',
  'n2-ssPlan': 'n.retirement', 'n2-ssMinimum': 'n.retirement', 'n2-retireAccounts': 'n.retirement', 'n2-personalAccounts': 'n.retirement',
  'n2-overtime': 'n.wages', 'n2-nonCompetes': 'n.wages', 'n2-rightToWork': 'n.wages',
  'n2-eitc': 'n.poverty', 'n2-snap': 'n.poverty', 'n2-ssi': 'n.poverty', 'n2-tanf': 'n.poverty', 'n2-babyBonds': 'n.poverty', 'n2-charity': 'n.poverty', 'n2-ui': 'n.poverty',
  'n2-lihtc': 'n.affordability', 'n2-gse': 'n.affordability', 'n2-ruralHousing': 'n.affordability', 'n2-renterCredit': 'n.affordability', 'n2-investorHomes': 'n.affordability',
  'n2-federalLand': 'n.supply', 'n2-factoryHomes': 'n.supply', 'n2-lumberTariffs': 'n.supply', 'n2-buildVisas': 'n.supply', 'n2-housingBank': 'n.supply',
  'n2-titleI': 'n.schools', 'n2-idea': 'n.schools', 'n2-schoolChoice': 'n.schools', 'n2-reading': 'n.schools', 'n2-educationDept': 'n.schools',
  'n2-idr': 'n.collegeCost', 'n2-collegeRisk': 'n.collegeCost', 'n2-communityCollege': 'n.collegeCost', 'n2-endowmentTax': 'n.collegeCost',
  'n2-researchAgencies': 'n.research', 'n2-talentVisas': 'n.research', 'n2-overheadCap': 'n.research', 'n2-researchSecurity': 'n.research',
  'n2-parksBacklog': 'n.parks', 'n2-rangers': 'n.parks', 'n2-parkFees': 'n.parks', 'n2-concessions': 'n.parks', 'n2-newParks': 'n.parks', 'n2-outdoorRec': 'n.parks',
  'n2-grazing': 'n.lands', 'n2-landTransfer': 'n.lands', 'n2-wildfire': 'n.lands', 'n2-conserve': 'n.lands', 'n2-miningLaw': 'n.lands', 'n2-criticalMines': 'n.lands', 'n2-lwcf': 'n.lands',
  'n2-gasTax': 'n.roads', 'n2-fixItFirst': 'n.roads', 'n2-bridges': 'n.roads', 'n2-tolls': 'n.roads', 'n2-prevailingWage': 'n.roads', 'n2-safeStreets': 'n.roads',
  'n2-railCorridors': 'n.rail', 'n2-amtrak': 'n.rail', 'n2-freightSafety': 'n.rail', 'n2-transitGrants': 'n.rail', 'n2-railPermits': 'n.rail', 'n2-transitOps': 'n.rail',
  'n2-transmission': 'n.grid', 'n2-connectivity': 'n.grid', 'n2-jonesAct': 'n.grid', 'n2-gridSecurity': 'n.grid', 'n2-spectrum': 'n.grid',
  'n2-permitting': 'n.jobs', 'n2-workSharing': 'n.jobs', 'n2-hiringCredit': 'n.jobs', 'n2-licensing': 'n.jobs', 'n2-opportunityZones': 'n.jobs',
  'n2-industrialFund': 'n.industry', 'n2-expensing': 'n.industry', 'n2-farmCaps': 'n.industry', 'n2-mfgExtension': 'n.industry', 'n2-munitions': 'n.industry',
  'n2-aiRules': 'n.innovation', 'n2-sbir': 'n.innovation', 'n2-techHubs': 'n.innovation', 'n2-crypto': 'n.innovation', 'n2-privacy': 'n.innovation', 'n2-startupVisa': 'n.innovation',
  'n2-emissionRules': 'n.emissions', 'n2-cleanCredits': 'n.emissions', 'n2-epaCarbon': 'n.emissions',
  'n2-lng': 'n.energyPrice', 'n2-spr': 'n.energyPrice', 'n2-liheap': 'n.energyPrice', 'n2-pipelines': 'n.energyPrice', 'n2-gasHoliday': 'n.energyPrice', 'n2-dataCenters': 'n.energyPrice', 'n2-efficiency': 'n.energyPrice', 'n2-ethanol': 'n.energyPrice',
  'n2-floodInsurance': 'n.disaster', 'n2-femaCost': 'n.disaster', 'n2-buildingCodes': 'n.disaster', 'n2-weatherService': 'n.disaster', 'n2-reinsurance': 'n.disaster', 'n2-heatPlan': 'n.disaster',
  'n2-inspectors': 'n.trust', 'n2-civilService': 'n.trust', 'n2-ethics': 'n.trust', 'n2-campaignMoney': 'n.trust', 'n2-electionSecurity': 'n.trust', 'n2-budgetProcess': 'n.trust', 'n2-fiscalRule': 'n.trust', 'n2-termLimits': 'n.trust',
  'n2-civics': 'n.unity', 'n2-statehood': 'n.unity', 'n2-english': 'n.unity', 'n2-socialMedia': 'n.unity', 'n2-localNews': 'n.unity', 'n2-publicMedia': 'n.unity', 'n2-court': 'n.unity',
  'n2-blockGrants': 'n.states', 'n2-revenueSharing': 'n.states', 'n2-unfunded': 'n.states', 'n2-preemption': 'n.states', 'n2-census': 'n.states', 'n2-pilt': 'n.states', 'n2-waivers': 'n.states',
};
