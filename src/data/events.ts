// Events that stop the clock. Text may use {place}, {member}, {mayor}, {group}, {district}.
import type { EventDef } from '../engine/types';

/** Treasury costs of event choices are scaled by this (one place to tune how much emergencies drain the reserve). */
export const EVENT_COST = 0.6;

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
    id: 'reporter-call', seat: 'any', level: 'any', weight: 2.5, title: 'A reporter calls', headline: 'On the record?',
    line: 'The local paper wants your take on the budget, by name.',
    options: [
      { label: 'Go on the record', line: 'Attention, and people will remember what you said.', fx: { rec: 5, pc: -5 } },
      { label: 'Background only', line: 'Help the story, keep your name out.', fx: { rec: 1, pc: 3 } },
      { label: 'No comment', line: 'Stay out of it.', fx: {} },
    ],
  },
  {
    id: 'colleague-deal', seat: 'any', level: 'any', weight: 2.5, member: true, title: 'A member wants a deal', headline: 'Your support for theirs',
    line: '{member} will back your next proposal if you back theirs.',
    options: [
      { label: 'Shake on it', line: 'You owe them a Yes; they owe you one.', fx: { rel: 15, deal: true } },
      { label: 'Politely decline', line: 'Keep your hands free.', fx: { rel: -8 } },
    ],
  },
  {
    id: 'party-chair', seat: 'any', level: 'any', weight: 1.5, title: 'The party chair calls', headline: 'County party dinner',
    line: 'They want you to speak on Friday. It means a long night.',
    options: [
      { label: 'Accept', line: 'Contacts and donors.', fx: { energy: -10, funds: 1500, rec: 2 } },
      { label: 'Decline', line: 'The job comes first.', fx: { pc: -3 } },
    ],
  },
  {
    id: 'donor-favor', seat: 'any', level: 'any', weight: 1.5, title: 'A donor asks a favor', headline: '{$5000} on the table',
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
    id: 'colleague-scandal', seat: 'any', level: 'any', weight: 1, member: true, title: 'A member in trouble', headline: 'Ethics complaint filed',
    line: '{member} is accused of steering a contract to a cousin. Reporters want your reaction.',
    options: [
      { label: 'Call for an investigation', line: 'Clean government, a lasting enemy.', fx: { integrity: 4, rec: 3, rel: -40 } },
      { label: 'Wait for the facts', line: 'Careful, and a little cowardly.', fx: { rel: 5 } },
      { label: 'Defend them', line: 'Loyalty, and a risk if it turns out true.', fx: { rel: 25, integrity: -4 } },
    ],
  },
  {
    id: 'viral-post', seat: 'any', level: 'any', weight: 1, title: 'Your post went viral', headline: '48,000 views',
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
      { label: 'Cut the four biggest budgets', line: 'Each loses a step. Services slip for years.', fx: { special: 'emCut' } },
      { label: 'Borrow', line: 'Fixes today. Payments for a decade.', fx: { special: 'borrow', integrity: -1 } },
    ],
  },
  {
    id: 'protest', seat: 'mayor', weight: 0, chainOnly: true, title: 'A protest at {hall}', headline: '{group} have had enough',
    line: 'Hundreds fill the steps. They say you have stopped listening to them.',
    options: [
      { label: 'Go out and meet them', line: 'Take the anger in person.', fx: { who: 4, energy: -10 } },
      { label: 'Stay inside', line: 'It will pass.', fx: { who: -2, groups: { all: -0.5 } } },
      { label: 'Clear the steps', line: 'Order is order.', fx: { who: -6, ind: { cohesion: -4, trust: -2 }, groups: { seniors: 0.5 } } },
    ],
  },
  // ---------- the governor's desk ----------
  {
    id: 'g-blizzard', seat: 'mayor', level: 'state', weight: 2, tags: ['snow'], title: 'A blizzard shuts the state', headline: 'Three feet of snow, 200,000 without power',
    line: 'Highways are closed and counties are asking for plows, shelters and the National Guard.', shock: { roads: -2 },
    options: [
      { label: 'Declare an emergency', line: 'Guard, plows and overtime, whatever it costs.', fx: { cost: 14, groups: { all: 1.5 } } },
      { label: 'Leave it to the counties', line: 'They have their own budgets.', fx: { groups: { all: -2, seniors: -1 } } },
    ],
  },
  {
    id: 'g-hurricane', seat: 'mayor', level: 'state', weight: 2, tags: ['heat'], title: 'A hurricane makes landfall', headline: 'Category 3 on the coast',
    line: 'Evacuation routes are jammed. The damage will run into the billions.', shock: { roads: -4, economy: -2 },
    options: [
      { label: 'Full mobilization', line: 'Shelters, Guard, emergency repairs.', fx: { cost: 40, groups: { all: 2 }, ind: { roads: 2 } } },
      { label: 'Wait for federal help', line: 'It will come. Eventually.', fx: { cost: 8, groups: { all: -1.8 } } },
    ],
  },
  {
    id: 'g-wildfire', seat: 'mayor', level: 'state', weight: 2, tags: ['fire'], title: 'Fire season', headline: '300,000 acres burning',
    line: 'Three fires at once, and smoke over every city in the state.', shock: { environment: -4, health: -2 },
    options: [
      { label: 'Hire every crew and tanker', line: 'Expensive. It saves towns.', fx: { cost: 30, groups: { all: 1.5 } } },
      { label: 'Protect the towns, let the forest burn', line: 'Foresters call it sensible. Voters see the smoke.', fx: { cost: 8, groups: { all: -1 }, ind: { environment: -2 } } },
    ],
  },
  {
    id: 'g-recession', seat: 'mayor', level: 'state', weight: 1, title: 'The recession reaches the state', headline: 'Layoffs in every region',
    line: 'The national economy has turned. Tax receipts are falling and the unemployment office has a line out the door.', shock: { economy: -3 }, cycle: -0.9,
    options: [
      { label: 'Spend the reserves to cushion it', line: 'Public works and aid now; the cupboard is bare afterward.', fx: { cost: 140, cycle: 0.3, groups: { workers: 1.5, all: 0.5 } } },
      { label: 'Extend unemployment benefits', line: 'Help for those laid off, and little else.', fx: { cost: 60, macro: { poverty: -0.4 }, groups: { workers: 2 } } },
      { label: 'Hold the line and wait', line: 'The budget survives. People remember who did nothing.', fx: { groups: { workers: -2, young: -1, business: 0.5 } } },
    ],
  },
  {
    id: 'g-downgrade', seat: 'mayor', level: 'state', weight: 0, chainOnly: true, title: 'A warning from the rating agencies', headline: 'The state’s credit is on watch',
    line: 'Thin reserves, a pension fund short of what it owes, and yearly gaps. Without a plan they will cut the rating, and everything you borrow for will cost more.',
    options: [
      { label: 'Promise a plan and put money aside', line: 'A payment into the reserves, announced with the agencies in the room.', fx: { cost: 90, macro: { credit: 6 } } },
      { label: 'Tell them the state is fine', line: 'It may even be true.', fx: { macro: { credit: -4 }, groups: { business: -1 } } },
    ],
  },
  {
    id: 'g-pension', seat: 'mayor', level: 'state', weight: 0, chainOnly: true, title: 'The pension fund is running dry', headline: 'Less than half of what was promised',
    line: 'Retired teachers and troopers are asking whether their checks are safe. The unions want a law that forces the state to pay in.',
    options: [
      { label: 'A large payment now', line: 'It hurts this year’s budget and calms everyone.', fx: { cost: 200, macro: { pension: 6, credit: 3 }, groups: { seniors: 1.5 } } },
      { label: 'Cut benefits for new hires', line: 'Cheaper in the long run. The unions will not forgive it.', fx: { macro: { pension: 3 }, groups: { workers: -2 }, council: -3 } },
      { label: 'Say the market will fix it', line: 'It sometimes does.', fx: { groups: { seniors: -2 }, macro: { credit: -3 } } },
    ],
  },
  {
    id: 'g-megadeal', seat: 'mayor', level: 'state', weight: 1.2, title: 'A chip maker comes calling', headline: '3,000 jobs for $900 million',
    line: 'They want tax credits, land and a new highway exit. Two other states are bidding.',
    options: [
      { label: 'Pay what it takes', line: 'A ribbon to cut, and a bill for a decade.', fx: { cost: 110, ind: { economy: 5 }, groups: { business: 3, workers: 2 }, rec: 2 } },
      { label: 'Offer half', line: 'They may go elsewhere.', fx: { cost: 50, ind: { economy: 2 }, groups: { business: 1 } } },
      { label: 'Walk away', line: 'No bidding wars.', fx: { groups: { business: -2 } } },
    ],
  },
  {
    id: 'g-hospitals', seat: 'mayor', level: 'state', weight: 1.2, title: 'Rural hospitals in trouble', headline: 'Three will close by summer',
    line: 'The nearest emergency room would be ninety minutes away for 60,000 people.', 
    options: [
      { label: 'Bail them out', line: 'Buys a few years.', fx: { cost: 25, ind: { health: 3 }, groups: { seniors: 2 } } },
      { label: 'Force a merger', line: 'One survives. Two towns are furious.', fx: { ind: { health: -1.5 }, groups: { seniors: -1 }, pc: -5 } },
      { label: 'Let them close', line: 'The market has spoken.', fx: { ind: { health: -3 }, groups: { seniors: -2.5, workers: -1 } } },
    ],
  },
  {
    id: 'g-teachers', seat: 'mayor', level: 'state', weight: 1.2, title: 'Teachers walk out', headline: 'Schools closed in forty districts',
    line: 'They want a raise and smaller classes. Parents are scrambling for child care.', shock: { schools: -2 },
    options: [
      { label: 'Find the money', line: 'A raise, paid by the state.', fx: { cost: 35, ind: { schools: 4 }, groups: { middle: 1.5, workers: 1 } } },
      { label: 'Hold firm', line: 'They will go back. Angry.', fx: { ind: { schools: -2 }, groups: { middle: -2, business: 1 } } },
    ],
  },
  {
    id: 'g-fed-cut', seat: 'mayor', level: 'state', weight: 1, title: 'Washington cuts health funds', headline: 'A hole in the Medicaid budget',
    line: 'Congress trimmed what it sends the states. Someone has to pay, or someone loses coverage.',
    options: [
      { label: 'Fill the gap', line: 'From the reserve, this year.', fx: { cost: 60 } },
      { label: 'Trim the rolls', line: 'Fewer people covered.', fx: { ind: { health: -3, safetyNet: -2 }, groups: { workers: -2.5 } } },
    ],
  },
  {
    id: 'g-town-bailout', seat: 'mayor', level: 'state', weight: 1.2, member: true, title: 'A town asks for a bailout', headline: '{town} can’t pay its bills',
    line: 'The mayor is at your door, and {member} is standing next to them.',
    options: [
      { label: 'Send the money', line: 'Other mayors will hear about it.', fx: { cost: 6, rel: 12 } },
      { label: 'Send an auditor instead', line: 'Help with strings.', fx: { cost: 2, rel: -4, integrity: 1 } },
      { label: 'Refuse', line: 'Towns must live within their means.', fx: { rel: -12 } },
    ],
  },
  {
    id: 'g-prison', seat: 'mayor', level: 'state', weight: 1, title: 'A riot at the state prison', headline: 'Two guards hurt, a wing burned',
    line: 'The prison holds twice the people it was built for.', shock: { safety: -2 },
    options: [
      { label: 'Fix the overcrowding', line: 'Early release for minor offenses, more staff.', fx: { cost: 10, ind: { cohesion: 2 }, groups: { young: 1, seniors: -1 } } },
      { label: 'Lock it down', line: 'Order first.', fx: { cost: 4, ind: { cohesion: -2 }, groups: { seniors: 1, young: -1.5 } } },
    ],
  },
  {
    id: 'g-windfall', seat: 'mayor', level: 'state', weight: 1, title: 'A legal settlement', headline: 'The state is owed a fortune',
    line: 'Drug makers settled. The first check is in, and everyone has a plan for it.',
    options: [
      { label: 'Addiction treatment', line: 'What the lawsuit was about.', fx: { ind: { health: 3, safetyNet: 1 } } },
      { label: 'Rebate checks', line: 'A little for every household.', fx: { groups: { all: 1.5 } } },
      { label: 'Bank it', line: 'Rainy days come.', fx: { cost: -30 } },
    ],
  },
  {
    id: 'g-revolt', seat: 'mayor', level: 'state', weight: 0.8, title: 'The legislature pushes back', headline: '“The governor isn’t listening”',
    line: 'Leaders of both chambers held a press conference to say you ignore them.',
    options: [
      { label: 'Invite the leaders to the mansion', line: 'Eat some crow.', fx: { council: 8, anger: -6, pc: -5 } },
      { label: 'Go over their heads', line: 'A statewide address of your own.', fx: { council: -8, anger: 6, rec: 3, groups: { all: 0.5 } } },
    ],
  },
  {
    id: 'g-agency', seat: 'mayor', level: 'state', weight: 1, title: 'A scandal in your cabinet', headline: 'Gifts from a contractor',
    line: 'Your transportation commissioner took trips paid for by a road builder.',
    options: [
      { label: 'Fire them today', line: 'Clean and quick.', fx: { integrity: 2, groups: { all: 0.5 } } },
      { label: 'Wait for the inquiry', line: 'Fair. The story runs for weeks.', fx: { groups: { all: -1.5 } } },
      { label: 'Defend them', line: 'Loyalty has a price.', fx: { integrity: -4, groups: { all: -1.5 }, loyalty: 0.2 } },
    ],
  },

  // ---------- in the legislature ----------
  {
    id: 'l-bridge', seat: 'council', level: 'upper', weight: 2.5, title: 'A bridge for your region', headline: 'On the repair list, or off it',
    line: 'The transportation budget is being written. The bridge in {district} is on the bubble.',
    options: [
      { label: 'Fight for it', line: 'Spend capital with the committee.', fx: { pc: -12, groups: { all: 2 } } },
      { label: 'Let it wait a year', line: 'Save your capital.', fx: { groups: { all: -0.6 } } },
    ],
  },
  {
    id: 'l-leader', seat: 'council', level: 'upper', weight: 2, title: 'A word from leadership', headline: 'The majority leader wants your vote',
    line: 'On the next bill, whatever you think of it.',
    options: [
      { label: 'Fall in line', line: 'Leadership remembers its friends.', fx: { pc: 12, integrity: -1 } },
      { label: 'Keep your own counsel', line: 'Popular at home. Cold in the hallway.', fx: { groups: { all: 0.6 }, pc: -5 } },
    ],
  },
  {
    id: 'l-townhall', seat: 'council', level: 'upper', weight: 2, title: 'An angry town hall', headline: 'Three hundred people, one microphone',
    line: 'They came to {district} to shout about taxes, and you are the one in the room.',
    options: [
      { label: 'Stay until the last question', line: 'Four hours. They respect it.', fx: { groups: { all: 1.5 }, energy: -12 } },
      { label: 'Leave on schedule', line: 'The video of you walking out gets shared.', fx: { groups: { all: -1.5 } } },
    ],
  },
  {
    id: 'l-lobbyist', seat: 'council', level: 'upper', weight: 1.5, title: 'A lobbyist’s dinner', headline: 'Steak, wine, and a check',
    line: 'The utility’s lobbyist would love to get to know you.',
    options: [
      { label: 'Go', line: 'Everyone does.', fx: { funds: 3000, integrity: -3 } },
      { label: 'Decline', line: 'Buy your own dinner.', fx: { integrity: 1 } },
    ],
  },
  {
    id: 'l-grant', seat: 'council', level: 'upper', weight: 2, title: 'A mayor asks for help', headline: 'A state grant, stuck on someone’s desk',
    line: 'A mayor in {district} needs it for a water plant and wants you to make calls.',
    options: [
      { label: 'Make the calls', line: 'Your region notices who delivers.', fx: { pc: -6, groups: { all: 1.2 }, rec: 1 } },
      { label: 'Tell them to wait their turn', line: 'The process is the process.', fx: { groups: { all: -0.5 } } },
    ],
  },
  // ---------- the president's desk ----------
  {
    id: 'n-ally', seat: 'mayor', level: 'nation', weight: 0, chainOnly: true, title: 'An ally is attacked', headline: 'Tanks cross a border',
    line: 'A treaty ally asks for weapons and for you to say, out loud, that America stands with them.', shock: { standing: -3 },
    options: [
      { label: 'Send weapons and money', line: 'Allies notice who shows up.', fx: { cost: 60, ind: { standing: 6 }, groups: { young: -1 } } },
      { label: 'Sanctions and a speech', line: 'Something, short of commitment.', fx: { ind: { standing: 2 } } },
      { label: 'Stay out of it', line: 'Not our war.', fx: { ind: { standing: -5 }, groups: { workers: 0.5 } } },
    ],
  },
  {
    id: 'n-attack', seat: 'mayor', level: 'nation', weight: 0.8, title: 'An attack on American soil', headline: 'The country is watching you',
    line: 'Dozens are dead. The networks have cleared their schedules for your address.', shock: { safety: -4, cohesion: 3 },
    options: [
      { label: 'Calm, and a measured response', line: 'Find who did it. Don’t be stampeded.', fx: { groups: { all: 2 }, ind: { standing: 2 } } },
      { label: 'Strike back hard, now', line: 'Missiles tonight; questions later.', fx: { cost: 120, groups: { all: 1, seniors: 1, young: -1.5 }, ind: { standing: -3, safety: 2 } } },
    ],
  },
  {
    id: 'n-recession', seat: 'mayor', level: 'nation', weight: 1.2, title: 'The markets are falling', headline: 'Down nine percent in a week',
    line: 'Layoff announcements have started. Your economists disagree with each other.', shock: { economy: -4 }, cycle: -1,
    options: [
      { label: 'Checks to every household', line: 'Fast, popular, and all of it borrowed. Prices will feel it next year.', fx: { cost: 600, ind: { economy: 3 }, cycle: 0.45, macro: { inflation: 0.6 }, groups: { all: 1.5 } } },
      { label: 'Rescue the banks', line: 'It works. People hate it.', fx: { cost: 300, ind: { economy: 2 }, cycle: 0.35, groups: { workers: -2.5, business: 2 } } },
      { label: 'Let the Fed handle it', line: 'It is their job, and they are slow.', fx: { ind: { economy: 1 }, groups: { all: -1 } } },
    ],
  },
  {
    id: 'n-inflation', seat: 'mayor', level: 'nation', weight: 0, chainOnly: true, title: 'Prices are running away', headline: 'Groceries up a tenth in a year',
    line: 'Every poll has the cost of living first. The central bank says it needs room to act; your party wants someone to blame.',
    options: [
      { label: 'Back the central bank in public', line: 'Higher rates, slower growth, and prices come down.', fx: { cycle: -0.35, macro: { inflation: -1.2 }, groups: { business: -1, seniors: 1 } } },
      { label: 'Release the oil reserve and cut fuel taxes', line: 'Relief at the pump this month. It does not last.', fx: { cost: 150, macro: { inflation: -0.7 }, groups: { all: 1 } } },
      { label: 'Blame corporate greed', line: 'Popular for a week. Prices do not read speeches.', fx: { groups: { workers: 1, business: -2 } } },
    ],
  },
  {
    id: 'n-jobless', seat: 'mayor', level: 'nation', weight: 0, chainOnly: true, title: 'The jobless lines', headline: 'One worker in twelve has no job',
    line: 'Unemployment has not been this high in a decade. Governors of both parties are asking Washington for help.',
    options: [
      { label: 'An emergency jobs and public works bill', line: 'Borrowed money, real paychecks.', fx: { cost: 500, cycle: 0.4, macro: { jobless: -0.8 }, groups: { workers: 2, young: 1 } } },
      { label: 'Extend unemployment insurance', line: 'Keeps families afloat while they look.', fx: { cost: 200, groups: { workers: 1.5 } } },
      { label: 'Cut taxes on hiring', line: 'Slower, cheaper, and business likes it.', fx: { cost: 150, cycle: 0.15, groups: { business: 1.5 } } },
    ],
  },
  {
    id: 'n-hurricane', seat: 'mayor', level: 'nation', weight: 1.5, title: 'A hurricane hits the Gulf Coast', headline: 'A million without power',
    line: 'Governors are on the phone asking for a disaster declaration.', shock: { roads: -2 },
    options: [
      { label: 'Everything the government has', line: 'Declare it now, go there tomorrow.', fx: { cost: 60, groups: { all: 1.5 }, energy: -10 } },
      { label: 'Let the states lead', line: 'Washington follows the paperwork.', fx: { cost: 15, groups: { all: -1.8 } } },
    ],
  },
  {
    id: 'n-virus', seat: 'mayor', level: 'nation', weight: 0.8, title: 'A new virus is spreading', headline: 'Hospitals in six states are full',
    line: 'Scientists want the country slowed down. Business wants it open.', shock: { health: -4 },
    options: [
      { label: 'Restrictions, and pay people to stay home', line: 'Saves lives. Costs a fortune and a season.', fx: { cost: 500, ind: { health: 5, economy: -3 }, groups: { seniors: 2, business: -2.5 } } },
      { label: 'Protect the vulnerable, keep working', line: 'A middle course.', fx: { cost: 120, ind: { health: 2 } } },
      { label: 'Keep everything open', line: 'The economy holds. The hospitals don’t.', fx: { ind: { health: -4 }, groups: { seniors: -3.5, business: 1.5 } } },
    ],
  },
  {
    id: 'n-court', seat: 'mayor', level: 'nation', weight: 0.8, title: 'A Supreme Court seat opens', headline: 'One nomination, forty years',
    line: 'The Senate must confirm whoever you send.',
    options: [
      { label: 'A respected moderate', line: 'Confirmed easily. Your own side shrugs.', fx: { council: 5, groups: { all: 0.5 } } },
      { label: 'A champion of your side', line: 'Your voters cheer. The other half of Congress goes to war.', fx: { council: -6, anger: 8, rec: 3, groups: { all: 0.8 } } },
    ],
  },
  {
    id: 'n-shutdown', seat: 'mayor', level: 'nation', weight: 1.2, title: 'A shutdown looms', headline: 'Congress won’t pass the spending bills',
    line: 'At midnight Friday the government runs out of authority to spend.',
    options: [
      { label: 'Cut a deal', line: 'Give something to get something.', fx: { pc: -10, council: 5, anger: -4 } },
      { label: 'Let it close and blame them', line: 'Parks shut, paychecks stop. Somebody gets blamed.', fx: { groups: { all: -2 }, anger: 6, ind: { economy: -1, trust: -2 } } },
    ],
  },
  {
    id: 'n-trade', seat: 'mayor', level: 'nation', weight: 1, title: 'A trade fight', headline: 'A rival puts tariffs on American farms',
    line: 'Soybeans are piling up in silos across the Midwest.',
    options: [
      { label: 'Hit back', line: 'Tariffs of your own.', fx: { ind: { economy: -2, standing: -2 }, groups: { workers: 1 } } },
      { label: 'Negotiate', line: 'Weeks of talks.', fx: { energy: -10, ind: { standing: 2 } } },
      { label: 'Pay the farmers', line: 'A check to cover their losses.', fx: { cost: 80, groups: { business: 1 } } },
    ],
  },
  {
    id: 'n-border', seat: 'mayor', level: 'nation', weight: 1, title: 'A surge at the border', headline: '9,000 crossings a day',
    line: 'Border towns are overwhelmed and the cameras are there.',
    options: [
      { label: 'More agents, more judges', line: 'Process people faster.', fx: { cost: 40, groups: { all: 0.5 } } },
      { label: 'Close the border', line: 'An emergency order.', fx: { ind: { cohesion: -3, standing: -1 }, groups: { seniors: 1.5, young: -2 } } },
      { label: 'Wait for Congress', line: 'It is their law to fix.', fx: { groups: { all: -1.5 } } },
    ],
  },
  {
    id: 'n-summit', seat: 'mayor', level: 'nation', weight: 1, title: 'A summit with a rival', headline: 'Two leaders, one table',
    line: 'They are offering a deal on arms and trade. It is not a great deal.',
    options: [
      { label: 'Sign it', line: 'A calmer world, and critics at home.', fx: { ind: { standing: 5 }, pc: -5, groups: { seniors: -0.5 } } },
      { label: 'Walk out', line: 'Tough, and nothing changes.', fx: { ind: { standing: -2 }, groups: { all: 0.5 } } },
    ],
  },
  {
    id: 'n-debt-ceiling', seat: 'mayor', level: 'nation', weight: 0, chainOnly: true, title: 'The debt ceiling', headline: 'The Treasury is out of room to borrow',
    line: 'The debt has grown again. Congress must raise the limit, and wants something for it.',
    options: [
      { label: 'Trade it for spending cuts', line: 'The three biggest programs lose a step.', fx: { special: 'trim', council: 4 } },
      { label: 'Demand a clean raise', line: 'They give in, furious.', fx: { anger: 7 } },
      { label: 'Go to the brink', line: 'Markets do not enjoy this.', fx: { ind: { economy: -2, standing: -2, trust: -2 }, groups: { all: -1 }, anger: 3 } },
    ],
  },

  // ---------- your own people ----------
  {
    id: 'team-scandal', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'A scandal on your team', headline: '{head} under fire',
    line: 'Reporters say your {post} steered contracts to friends. It is the lead story.',
    options: [
      { label: 'Fire them', line: 'Decisive. The post is empty until you fill it.', fx: { fire: true, integrity: 2, groups: { all: 0.5 } } },
      { label: 'Order an investigation', line: 'Fair, slow, and the story drags on.', fx: { groups: { all: -1.5 }, pc: -5 } },
      { label: 'Stand by them', line: 'Loyalty, if they are innocent.', fx: { groups: { all: -3 }, integrity: -4, loyalty: 0.3 } },
    ],
  },
  {
    id: 'team-quits', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'A resignation letter', headline: '{head} wants to leave',
    line: 'Your {post} has an offer elsewhere and feels ignored here.',
    options: [
      { label: 'Let them go', line: 'Appoint someone new in Team.', fx: { fire: true } },
      { label: 'Ask them to stay', line: 'A raise, and a promise to listen.', fx: { pc: -5, loyalty: 0.4 } },
    ],
  },
];

export const eventDef = (id: string): EventDef => {
  const ev = EVENTS.find((x) => x.id === id);
  if (!ev) throw new Error(`Unknown event ${id}`);
  return ev;
};
