// Events that stop the clock. Text may use {place}, {member}, {mayor}, {group}, {district}.
import type { EventDef } from '../engine/types';

export const EVENTS: EventDef[] = [
  // ---------- on the council ----------
  {
    id: 'water-main', seat: 'council', weight: 3, title: 'Water main break', headline: '40 homes without water',
    line: 'A main burst in {district} overnight. Residents are calling your cell.',
    options: [
      { label: 'Go to the site', line: 'Be there with the crews, in front of the cameras.', fx: { groups: { all: 2 }, rec: 2, energy: -10 } },
      { label: 'Call public works', line: 'Push the department quietly from your office.', fx: { groups: { all: 1 }, pc: -5 } },
      { label: 'Leave it to City Hall', line: 'It’s their job, not yours.', fx: { groups: { all: -1.5 } } },
    ],
  },
  {
    id: 'pothole-petition', seat: 'council', weight: 3, title: 'A petition', headline: '212 signatures',
    line: 'Neighbors in {district} want their street repaved this year.',
    options: [
      { label: 'Champion it', line: 'Push {mayor} to move it up the list.', fx: { groups: { all: 1.5 }, pc: -10 } },
      { label: 'Promise to look into it', line: 'Buy time without spending capital.', fx: { groups: { all: 0.4 }, integrity: -1 } },
    ],
  },
  {
    id: 'zoning-fight', seat: 'council', weight: 2, title: 'A fight on your block', headline: '48 apartments proposed',
    line: 'A developer wants to build in {district}. Homeowners are organizing against it; renters want the homes.',
    options: [
      { label: 'Back the neighbors', line: 'Protect the street as it is.', fx: { groups: { middle: 2, seniors: 2, affluent: 1.5, young: -2, workers: -1, business: -1.5 } } },
      { label: 'Back the housing', line: 'More homes, angrier neighbors.', fx: { groups: { middle: -2, seniors: -2, affluent: -1.5, young: 2.5, workers: 1.5, business: 1.5 }, rec: 2 } },
      { label: 'Broker a smaller version', line: 'Takes time and energy, pleases most.', fx: { groups: { all: 0.6 }, energy: -15, pc: -5 } },
    ],
  },
  {
    id: 'school-crossing', seat: 'council', weight: 2, title: 'School crossing', headline: 'Near miss at the crosswalk',
    line: 'Parents in {district} want a crossing guard outside the elementary school.',
    options: [
      { label: 'Find the money', line: 'Lean on the budget office.', fx: { groups: { middle: 2.5, workers: 2 }, pc: -10 } },
      { label: 'Organize volunteers', line: 'Cheaper, takes your time.', fx: { groups: { middle: 1.5, workers: 1 }, energy: -15 } },
    ],
  },
  {
    id: 'mayor-ask', seat: 'council', weight: 1.5, title: 'A call from City Hall', headline: '{mayor} wants a favor',
    line: 'They ask you to round up votes for their next proposal.',
    options: [
      { label: 'Help', line: 'Political capital with City Hall.', fx: { pc: 15, energy: -10, integrity: -1 } },
      { label: 'Stay independent', line: 'Your district likes it; City Hall won’t.', fx: { groups: { all: 0.6 }, pc: -5 } },
    ],
  },
  {
    id: 'neighbor-feud', seat: 'council', weight: 2, title: 'A fence dispute', headline: 'Two neighbors, one fence',
    line: 'Both call you every day. Both vote.',
    options: [
      { label: 'Mediate in person', line: 'An afternoon of diplomacy.', fx: { groups: { all: 0.4 }, energy: -8 } },
      { label: 'Send it to code enforcement', line: 'Let the rules decide; one of them will be angry.', fx: { groups: { all: -0.3 } } },
    ],
  },
  {
    id: 'storm-council', seat: 'council', weight: 2, tags: ['snow'], title: 'Snowstorm', headline: '30 inches overnight',
    line: 'Side streets in {district} haven’t been plowed in two days.',
    options: [
      { label: 'Ride along with a plow', line: 'Good pictures, a long day.', fx: { groups: { all: 1.5 }, energy: -15, rec: 2 } },
      { label: 'Blame City Hall', line: 'Popular at home, burns a bridge.', fx: { groups: { all: 1.2 }, pc: -10, rec: 3 } },
      { label: 'Ask for patience', line: 'The crews are doing their best.', fx: { groups: { all: -1.2 } } },
    ],
  },

  // ---------- either seat ----------
  {
    id: 'reporter-call', seat: 'any', weight: 2.5, title: 'A reporter calls', headline: 'On the record?',
    line: 'The local paper wants your take on the budget, by name.',
    options: [
      { label: 'Go on the record', line: 'Attention, and people will remember what you said.', fx: { rec: 5, pc: -5 } },
      { label: 'Background only', line: 'Help the story, keep your name out.', fx: { rec: 1, pc: 3 } },
      { label: 'No comment', line: 'Stay out of it.', fx: {} },
    ],
  },
  {
    id: 'colleague-deal', seat: 'any', weight: 2.5, member: true, title: 'A member wants a deal', headline: 'Your support for theirs',
    line: '{member} will back your next proposal if you back theirs.',
    options: [
      { label: 'Shake on it', line: 'You owe them a Yes; they owe you one.', fx: { rel: 15, deal: true } },
      { label: 'Politely decline', line: 'Keep your hands free.', fx: { rel: -8 } },
    ],
  },
  {
    id: 'party-chair', seat: 'any', weight: 1.5, title: 'The party chair calls', headline: 'County party dinner',
    line: 'They want you to speak on Friday. It means a long night.',
    options: [
      { label: 'Accept', line: 'Contacts and donors.', fx: { energy: -10, funds: 1500, rec: 2 } },
      { label: 'Decline', line: 'The job comes first.', fx: { pc: -3 } },
    ],
  },
  {
    id: 'donor-favor', seat: 'any', weight: 1.5, title: 'A donor asks a favor', headline: '$5,000 on the table',
    line: 'A contractor offers to host a fundraiser and hopes you’ll remember him at bid time.',
    options: [
      { label: 'Take the fundraiser', line: 'Money now, questions later.', fx: { funds: 5000, integrity: -6, followUp: { eventId: 'donor-story', inDays: 60 } } },
      { label: 'Turn it down', line: 'Clean hands, empty pockets.', fx: { integrity: 3 } },
    ],
  },
  {
    id: 'donor-story', seat: 'any', weight: 0, chainOnly: true, title: 'Pay-to-play story', headline: 'Your name in the headline',
    line: 'The paper links your fundraiser to a city contract.',
    options: [
      { label: 'Return the money', line: 'Cut the story short.', fx: { funds: -5000, groups: { all: -1 }, integrity: 2 } },
      { label: 'Deny everything', line: 'Hope it blows over.', fx: { groups: { all: -3 }, rec: 3, integrity: -4 } },
    ],
  },
  {
    id: 'colleague-scandal', seat: 'any', weight: 1, member: true, title: 'A member in trouble', headline: 'Ethics complaint filed',
    line: '{member} is accused of steering a contract to a cousin. Reporters want your reaction.',
    options: [
      { label: 'Call for an investigation', line: 'Clean government, a lasting enemy.', fx: { integrity: 4, rec: 3, rel: -40 } },
      { label: 'Wait for the facts', line: 'Careful, and a little cowardly.', fx: { rel: 5 } },
      { label: 'Defend them', line: 'Loyalty, and a risk if it turns out true.', fx: { rel: 25, integrity: -4 } },
    ],
  },
  {
    id: 'viral-post', seat: 'any', weight: 1, title: 'Your post went viral', headline: '48,000 views',
    line: 'Your video about {place} is all over local social media.',
    options: [
      { label: 'Ride the wave', line: 'More videos, more attention.', fx: { rec: 6, energy: -5, groups: { young: 1 } } },
      { label: 'Keep it low-key', line: 'Don’t look like a show-off.', fx: { rec: 2 } },
    ],
  },

  // ---------- the mayor's desk ----------
  {
    id: 'm-water-main', seat: 'mayor', weight: 2, title: 'Main break downtown', headline: 'Boil-water notice',
    line: 'A ninety-year-old main burst. Public works says the system has more like it.', shock: { roads: -3 },
    options: [
      { label: 'Emergency repair program', line: 'Replace the worst mains now.', fx: { cost: 25, ind: { roads: 5 }, groups: { all: 1 } } },
      { label: 'Fix this one, study the rest', line: 'Cheap today, a gamble tomorrow.', fx: { cost: 4, groups: { all: -0.8 } } },
    ],
  },
  {
    id: 'm-storm', seat: 'mayor', weight: 2, tags: ['snow'], title: 'Record snowstorm', headline: '52 inches in three days',
    line: 'Plow crews are on hour thirty. The overtime budget is gone and side streets are buried.', shock: { roads: -2 },
    options: [
      { label: 'Hire private plows', line: 'Streets open in two days.', fx: { cost: 12, groups: { all: 1.5 } } },
      { label: 'Ask for patience', line: 'The crews will get there.', fx: { groups: { all: -2, seniors: -1.5 } } },
      { label: 'Ask the governor for the Guard', line: 'Free, dramatic, and the state will remember you asked.', fx: { groups: { all: 1 }, rec: 4, pc: -15 } },
    ],
  },
  {
    id: 'm-heat', seat: 'mayor', weight: 2, tags: ['heat'], title: 'Heat wave', headline: '103°F for six days',
    line: 'Old people without air conditioning are ending up in the emergency room.', shock: { health: -1.5 },
    options: [
      { label: 'Open cooling centers', line: 'Libraries and gyms open all night.', fx: { cost: 3, groups: { seniors: 2.5, workers: 1.5 } } },
      { label: 'Issue a warning', line: 'Tell people to check on their neighbors.', fx: { groups: { seniors: -2 }, ind: { health: -1.5 } } },
    ],
  },
  {
    id: 'm-fire', seat: 'mayor', weight: 2, tags: ['fire'], title: 'Wildfire on the ridge', headline: 'Evacuation zone: 900 homes',
    line: 'The fire is four miles out and the wind is turning. Smoke covers {place}.', shock: { environment: -4, health: -2 },
    options: [
      { label: 'Order the evacuation early', line: 'Costly and safe.', fx: { cost: 10, groups: { all: 1.5 } } },
      { label: 'Wait for the next forecast', line: 'Most fires turn. Some don’t.', fx: { groups: { all: -2.5 }, integrity: -2 } },
    ],
  },
  {
    id: 'm-flood', seat: 'mayor', weight: 2, tags: ['flood', 'coast'], title: 'The river is rising', headline: 'Downtown under two feet of water',
    line: 'Shops are pumping out basements. The same blocks flooded six years ago.', shock: { roads: -3, economy: -2 },
    options: [
      { label: 'Emergency grants and a flood wall study', line: 'Help now, and a real fix on the table.', fx: { cost: 20, groups: { business: 2.5, all: 0.8 } } },
      { label: 'Sandbags and sympathy', line: 'The budget can’t take more.', fx: { cost: 2, groups: { business: -2.5, all: -0.5 } } },
    ],
  },
  {
    id: 'm-state-aid', seat: 'mayor', weight: 1, title: 'The state cuts aid', headline: 'A hole in your budget',
    line: 'The new state budget trims aid to towns and cities.',
    options: [
      { label: 'Lobby the capital', line: 'Spend time and capital to win some back.', fx: { pc: -15, cost: 8, energy: -10 } },
      { label: 'Absorb it', line: 'Take it from the reserve this year.', fx: { cost: 18 } },
    ],
  },
  {
    id: 'm-police-incident', seat: 'mayor', weight: 1.2, title: 'A police incident', headline: 'A video of an arrest goes viral',
    line: 'A teenager was thrown to the ground outside a store. A crowd is gathering at the station.', shock: { cohesion: -4, trust: -2 },
    options: [
      { label: 'Order an independent review', line: 'Reform-minded voters approve; the police union is furious.', fx: { groups: { workers: 2, young: 2.5, seniors: -1 }, integrity: 3, ind: { safety: -1, cohesion: 2 } } },
      { label: 'Back the officers', line: 'Wait for the internal investigation.', fx: { groups: { workers: -3, young: -3, seniors: 1, middle: 0.5 }, ind: { cohesion: -3 } } },
      { label: 'Meet the family first', line: 'Listen, then decide.', fx: { groups: { workers: 1, young: 1 }, energy: -10, ind: { cohesion: 1 } } },
    ],
  },
  {
    id: 'm-union', seat: 'mayor', weight: 1.2, title: 'Contract talks', headline: 'City workers want 4%',
    line: 'Their contract is up. They hint at a sick-out.',
    options: [
      { label: 'Give them 4%', line: 'Labor peace at a price.', fx: { cost: 10, groups: { workers: 1.5 } } },
      { label: 'Settle at 2%', line: 'A long night of bargaining.', fx: { cost: 5, energy: -15 } },
      { label: 'Hold the line', line: 'Zero now. Risky.', fx: { ind: { roads: -2 }, groups: { workers: -2, business: 1 }, pc: 5 } },
    ],
  },
  {
    id: 'm-employer', seat: 'mayor', weight: 1, title: 'An employer is shopping', headline: '300 jobs, two finalist towns',
    line: 'A food plant is choosing between {place} and a town two counties over.',
    options: [
      { label: 'Offer incentives', line: 'Tax breaks and land.', fx: { cost: 18, ind: { economy: 4 }, groups: { business: 2, workers: 1.5 }, rec: 2 } },
      { label: 'Sell them on the place', line: 'A personal pitch. Maybe enough.', fx: { energy: -10, ind: { economy: 1.5 } } },
      { label: 'Let them choose', line: 'No giveaways.', fx: { groups: { business: -1 } } },
    ],
  },
  {
    id: 'm-plant-closing', seat: 'mayor', weight: 1, title: 'A plant is closing', headline: '400 jobs gone by spring',
    line: 'The owners are moving production out of state. Workers ask what {place} will do.', shock: { economy: -5 },
    options: [
      { label: 'Retraining and emergency aid', line: 'Soften the landing.', fx: { cost: 9, groups: { workers: 2.5 }, ind: { safetyNet: 2 } } },
      { label: 'Hunt for a buyer', line: 'A long shot that takes your time.', fx: { energy: -15, pc: -5, ind: { economy: 2 } } },
      { label: 'It’s the market', line: 'Nothing a mayor can do.', fx: { groups: { workers: -3 } } },
    ],
  },
  {
    id: 'm-developer', seat: 'mayor', weight: 1.2, title: 'A developer’s offer', headline: '200 homes, if you bend the rules',
    line: 'They want an exception to the zoning. Neighbors are split.',
    options: [
      { label: 'Grant it', line: 'Homes and jobs; critics call it a giveaway.', fx: { groups: { business: 2, young: 1.5, workers: 1, middle: -1.5, seniors: -1.5 }, ind: { economy: 1.5 }, integrity: -1 } },
      { label: 'Only with affordable units', line: 'They may walk away.', fx: { groups: { workers: 1.5, business: -1 }, pc: -5 } },
      { label: 'Refuse', line: 'The rules are the rules.', fx: { groups: { middle: 1.5, seniors: 1.5, business: -2, young: -1 } } },
    ],
  },
  {
    id: 'm-council-revolt', seat: 'mayor', weight: 0.8, title: 'The council pushes back', headline: '“City Hall isn’t listening”',
    line: 'Several members held a press conference to say you ignore them.',
    options: [
      { label: 'Invite them to lunch', line: 'Eat some crow.', fx: { council: 8, anger: -6, pc: -5 } },
      { label: 'Go over their heads', line: 'A press conference of your own.', fx: { council: -8, anger: 6, rec: 3, groups: { all: 0.5 } } },
    ],
  },
  {
    id: 'm-festival', seat: 'mayor', weight: 1, title: 'The summer festival', headline: 'Organizers want the city to pay',
    line: 'Police and cleanup for the biggest weekend of the year.',
    options: [
      { label: 'Cover it', line: 'A great weekend.', fx: { cost: 4, groups: { all: 0.8, young: 1 }, ind: { parks: 1 } } },
      { label: 'They pay their own way', line: 'Fiscally sound; some grumbling.', fx: { groups: { all: -0.4, young: -1 } } },
    ],
  },
  {
    id: 'fiscal', seat: 'mayor', weight: 0, chainOnly: true, title: 'Fiscal emergency', headline: 'The reserve is empty',
    line: 'The comptroller says {place} can’t make payroll in eight weeks. The state is watching.',
    options: [
      { label: 'Emergency tax increase', line: 'Property tax up one step, now.', fx: { special: 'emTax' } },
      { label: 'Cut every service one step', line: 'Services slip for years.', fx: { special: 'emCut' } },
      { label: 'Borrow', line: 'Fixes today. Payments for a decade.', fx: { special: 'borrow', integrity: -1 } },
    ],
  },
  {
    id: 'protest', seat: 'mayor', weight: 0, chainOnly: true, title: 'A protest at City Hall', headline: '{group} have had enough',
    line: 'Hundreds fill the steps. They say you have stopped listening to them.',
    options: [
      { label: 'Go out and meet them', line: 'Take the anger in person.', fx: { who: 4, energy: -10 } },
      { label: 'Stay inside', line: 'It will pass.', fx: { who: -2, groups: { all: -0.5 } } },
      { label: 'Clear the steps', line: 'Order is order.', fx: { who: -6, ind: { cohesion: -4, trust: -2 }, groups: { seniors: 0.5 } } },
    ],
  },
];

export const eventDef = (id: string): EventDef => {
  const ev = EVENTS.find((x) => x.id === id);
  if (!ev) throw new Error(`Unknown event ${id}`);
  return ev;
};
