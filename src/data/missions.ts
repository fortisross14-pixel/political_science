// D06: the first month in each office. Three decisions that only that office faces, on days 5, 14 and 24.
// They use the same event machinery as everything else; what differs is what is being decided.
import type { EventDef } from '../engine/types';

const base = { weight: 0, chainOnly: true, level: 'any' as const };

export const MISSIONS: Record<'council' | 'local' | 'state' | 'nation', EventDef[]> = {
  council: [
    {
      ...base, id: 'm-council-case', seat: 'council', title: 'Your first casework', headline: 'A flooded basement in {district}',
      line: 'A retired couple in {district} have had sewage in their basement three times this year. The city says it is their pipe; they say it is the city’s.',
      options: [
        { label: 'Go see it yourself', line: 'An afternoon, a photo, a call to public works.', fx: { energy: -8, groups: { seniors: 1.5, middle: 0.5 }, rec: 2 } },
        { label: 'Have your office write to public works', line: 'The usual way. It may take months.', fx: { groups: { seniors: 0.4 } } },
        { label: 'Push for a district-wide sewer study', line: 'Bigger than one basement, and {body} has to agree.', fx: { pc: -8, council: -1, groups: { middle: 1, seniors: 1, affluent: -0.5 } } },
      ],
    },
    {
      ...base, id: 'm-council-committee', seat: 'council', title: 'Committee assignments', headline: 'Where do you want to sit?',
      line: 'Leadership is handing out committee seats. Finance is where the money is decided; Public Safety is where the headlines are; Parks is where nobody fights.',
      options: [
        { label: 'Finance', line: 'Every budget passes through you. Colleagues will owe you, or resent you.', fx: { pc: 10, council: -1 } },
        { label: 'Public Safety', line: 'Hearings on camera, every month.', fx: { rec: 4, groups: { seniors: 0.5, young: -0.5 } } },
        { label: 'Parks and Recreation', line: 'Ribbon cuttings, and goodwill with everyone.', fx: { council: 3, groups: { middle: 0.5 } } },
      ],
    },
    {
      ...base, id: 'm-council-fund', seat: 'council', title: 'Your district fund', headline: 'A small pot, your call',
      line: 'Each member gets a little discretionary money for the district. People will see what you spend it on.',
      options: [
        { label: 'Streetlights on the dark blocks', line: 'Safer walks home.', fx: { ind: { safety: 1 }, groups: { workers: 1, seniors: 0.5 } } },
        { label: 'A summer youth program', line: 'Jobs for teenagers, and grateful parents.', fx: { groups: { young: 1.5, middle: 0.5 } } },
        { label: 'Grants for storefronts', line: 'New awnings on Main Street.', fx: { groups: { business: 1.5 }, ind: { economy: 0.5 } } },
      ],
    },
  ],
  local: [
    {
      ...base, id: 'm-local-capital', seat: 'mayor', level: 'local', title: 'Your first capital plan', headline: 'Five years of building, decided now',
      line: 'Public works has a list twice as long as the money. What goes first says what kind of leader you are.',
      options: [
        { label: 'Fix what is broken: roads and pipes', line: 'Nobody cuts a ribbon on a water main.', fx: { cost: 6, ind: { roads: 3 }, groups: { middle: 0.5, business: 0.5 } } },
        { label: 'Something people can see: a new park', line: 'A place, and a photo.', fx: { cost: 6, ind: { parks: 3 }, groups: { young: 1, affluent: 0.5 } } },
        { label: 'Bank it for a rainy day', line: 'The reserve grows; the potholes stay.', fx: { cost: -4, groups: { affluent: 0.5, workers: -0.5 } } },
      ],
    },
    {
      ...base, id: 'm-local-service', seat: 'mayor', level: 'local', title: 'The complaint line', headline: 'Trash pickup is two weeks behind',
      line: 'Calls about missed pickups have tripled. The sanitation chief says he is short of drivers; the union says he is short of a plan.',
      options: [
        { label: 'Pay overtime until it is cleared', line: 'Fast, and it costs.', fx: { cost: 3, groups: { all: 0.6, workers: 0.5 } } },
        { label: 'Redraw the routes', line: 'Free, slow, and somebody’s pickup day changes.', fx: { pc: -5, groups: { all: 0.2 }, ind: { trust: 1 } } },
        { label: 'Contract it out', line: 'A private hauler, cheaper per ton. The union will not forget.', fx: { cost: -2, groups: { business: 1, workers: -1.5 }, ind: { trust: -1 } } },
      ],
    },
    {
      ...base, id: 'm-local-budget', seat: 'mayor', level: 'local', title: 'Department heads want more', headline: 'Every department asks for 5%',
      line: 'It is budget season. Police, parks, libraries and public works each want more than last year. The finance director wants you to say no to someone.',
      options: [
        { label: 'Hold everyone flat', line: 'Fair, and nobody is happy.', fx: { pc: 6, groups: { affluent: 0.5, workers: -0.5 } } },
        { label: 'Police get theirs; the rest stay flat', line: 'A safety mayor.', fx: { cost: 3, ind: { safety: 1.5 }, groups: { seniors: 1, young: -1 } } },
        { label: '2% for everyone', line: 'Everybody gets something; the reserve pays.', fx: { cost: 5, groups: { workers: 0.5, middle: 0.5 }, council: 2 } },
      ],
    },
  ],
  state: [
    {
      ...base, id: 'm-state-grants', seat: 'mayor', level: 'state', title: 'Mayors at your door', headline: 'Every city wants the same grant money',
      line: 'Federal infrastructure money arrives through you. The big-city mayors want it by population; the small towns want it by need; the legislature wants a say.',
      options: [
        { label: 'By population', line: 'The cities win; the towns notice.', fx: { groups: { young: 1, workers: 0.5, seniors: -0.5 }, council: -2, ind: { roads: 1 } } },
        { label: 'By need', line: 'The poorest places first.', fx: { groups: { workers: 1.5, affluent: -0.5 }, macro: { poverty: -0.2 } } },
        { label: 'Let the legislature write the formula', line: 'They will thank you, and spread it thin.', fx: { council: 5, pc: 5, groups: { all: -0.3 } } },
      ],
    },
    {
      ...base, id: 'm-state-flood', seat: 'mayor', level: 'state', title: 'A flood warning', headline: 'Rivers rising in the south of the state',
      line: 'The weather service expects record crests by the weekend. Counties are asking what the state will do before it happens.',
      options: [
        { label: 'Send the Guard and sandbags now', line: 'Ready, costly if it misses.', fx: { cost: 2, groups: { all: 0.8 }, ind: { trust: 1.5 } } },
        { label: 'Wait for counties to ask', line: 'By the book. If it hits, the book is what they will quote.', fx: { groups: { all: -0.4 }, ind: { trust: -1 } } },
        { label: 'Declare an emergency early', line: 'Federal help comes faster. Some will call it theatre.', fx: { pc: -8, rec: 3, groups: { seniors: 0.8, workers: 0.5 } } },
      ],
    },
    {
      ...base, id: 'm-state-budget', seat: 'mayor', level: 'state', title: 'Your first state budget', headline: 'The legislature wants your priorities',
      line: 'Budget leaders from both chambers ask for one clear priority before they start writing. Whatever you pick, something else waits a year.',
      options: [
        { label: 'School funding formula', line: 'More for the districts that have least.', fx: { cost: 4, ind: { schools: 1.5 }, groups: { middle: 1, young: 1 } } },
        { label: 'A tax rebate', line: 'Money back to every household.', fx: { cost: 5, groups: { all: 0.8, affluent: 0.5 } } },
        { label: 'Pay down the pension debt', line: 'Nobody thanks you for this, except later.', fx: { cost: 4, macro: { pension: 2 }, groups: { seniors: 0.5 } } },
      ],
    },
  ],
  nation: [
    {
      ...base, id: 'm-nation-agenda', seat: 'mayor', level: 'nation', title: 'The first hundred days', headline: 'Your cabinet wants one priority',
      line: 'Your chief of staff says a new president gets one big thing through Congress before the honeymoon ends. Pick it.',
      options: [
        { label: 'Jobs and growth', line: 'Infrastructure and tax credits.', fx: { cost: 3, cycle: 0.15, groups: { workers: 1, business: 1 } } },
        { label: 'Health care', line: 'Cover more people. A fight with the insurers.', fx: { cost: 3, groups: { workers: 1, seniors: 1, business: -1 }, ind: { health: 1 } } },
        { label: 'The deficit', line: 'Restraint. The markets approve; few voters do.', fx: { cost: -3, groups: { affluent: 1, workers: -0.5 }, pc: 5 } },
      ],
    },
    {
      ...base, id: 'm-nation-briefing', seat: 'mayor', level: 'nation', title: 'Your first intelligence briefing', headline: 'An ally asks for help',
      line: 'A treaty ally facing a border dispute asks for a public show of support. Your advisors are split on how far to go.',
      options: [
        { label: 'A strong public statement and joint exercises', line: 'Allies reassured; rivals provoked.', fx: { groups: { seniors: 0.8, young: -0.5 }, macro: { military: 0.5 }, rec: 2 } },
        { label: 'Quiet diplomacy', line: 'Calls, not cameras.', fx: { integrity: 1, groups: { all: 0.2 } } },
        { label: 'Stay out of it', line: 'Not our fight, you say. The ally hears it too.', fx: { groups: { young: 0.5, seniors: -0.8 } } },
      ],
    },
    {
      ...base, id: 'm-nation-markets', seat: 'mayor', level: 'nation', title: 'Markets fall', headline: 'Stocks drop 6% in a week',
      line: 'A bank overseas failed and markets are nervous. Reporters want to know if the president is worried.',
      options: [
        { label: 'Reassure from the briefing room', line: 'Calm words, on camera.', fx: { rec: 2, groups: { affluent: 0.5 } } },
        { label: 'Announce a stand-by support plan', line: 'Ready if needed. Costs nothing yet; commits you.', fx: { pc: -10, cycle: 0.1, groups: { business: 1 } } },
        { label: 'Say it is the markets’ business', line: 'Hands off. If it gets worse, it is yours anyway.', fx: { cycle: -0.05, groups: { affluent: -0.5 } } },
      ],
    },
  ],
};

export const MISSION_EVENTS: EventDef[] = Object.values(MISSIONS).flat();
/** Days after taking office on which they come. */
export const MISSION_DAYS = [5, 14, 24];
