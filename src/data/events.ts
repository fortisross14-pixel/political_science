// Decision events that stop the clock. Effects apply to your stats; `relationship` to the member involved.
import type { EventDef } from '../engine/types';

export const EVENTS: EventDef[] = [
  {
    id: 'water-main',
    title: 'Water main break',
    headline: '40 homes without water',
    line: 'A main burst under your ward overnight. Residents are calling your cell.',
    weight: 3,
    options: [
      { label: 'Go to the site', line: 'Be there with the crews, in front of the cameras.', effects: { approval: 2.5, recognition: 2, energy: -10 } },
      { label: 'Call public works', line: 'Push the department quietly from your office.', effects: { approval: 1, pc: -5 } },
      { label: 'Leave it to the city', line: "It's the city's job, not yours.", effects: { approval: -2 } },
    ],
  },
  {
    id: 'pothole-petition',
    title: 'Pothole petition',
    headline: '212 signatures',
    line: 'Neighbors want a street on your ward repaved this year.',
    weight: 3,
    options: [
      { label: 'Champion it', line: 'Push the mayor to move it up the list.', effects: { approval: 2, pc: -10 } },
      { label: 'Promise to look into it', line: 'Buy time without spending capital.', effects: { approval: 0.5, integrity: -1 } },
    ],
  },
  {
    id: 'reporter-call',
    title: 'A reporter calls',
    headline: 'Watertown Daily Times',
    line: 'They want your take on the mayor’s budget troubles, on the record.',
    weight: 3,
    options: [
      { label: 'Go on the record', line: 'Citywide attention, and the mayor will notice.', effects: { recognition: 5, pc: -5 } },
      { label: 'Background only', line: 'Help the story, keep your name out.', effects: { recognition: 1, pc: 3 } },
      { label: 'No comment', line: 'Stay out of it.', effects: {} },
    ],
  },
  {
    id: 'colleague-deal',
    title: 'A colleague wants a deal',
    headline: 'Your vote for theirs',
    line: '{member} will back your next bill if you back theirs.',
    weight: 3,
    member: true,
    options: [
      { label: 'Shake on it', line: 'You owe them a Yes; they owe you one.', effects: { relationship: 15, deal: true } },
      { label: 'Politely decline', line: 'Keep your hands free.', effects: { relationship: -10 } },
    ],
  },
  {
    id: 'zoning-fight',
    title: 'Zoning fight on your block',
    headline: '48-unit building proposed',
    line: 'A developer wants to build apartments; the neighbors are organizing against it.',
    weight: 2,
    options: [
      { label: 'Back the neighbors', line: 'Protect the neighborhood character.', effects: { approval: 2, integrity: 0, pc: -5 } },
      { label: 'Back the housing', line: 'More homes, angrier neighbors.', effects: { approval: -2, recognition: 2, pc: 5 } },
      { label: 'Broker a smaller version', line: 'Takes time and energy, pleases most.', effects: { approval: 1, energy: -15, pc: -5 } },
    ],
  },
  {
    id: 'party-chair',
    title: 'The party chair calls',
    headline: 'County party dinner',
    line: 'They want you to speak at the dinner on Friday. It means a long night.',
    weight: 2,
    options: [
      { label: 'Accept', line: 'Party contacts and donors.', effects: { energy: -10, funds: 1500, recognition: 2 } },
      { label: 'Decline', line: 'Your ward comes first.', effects: { pc: -3 } },
    ],
  },
  {
    id: 'snowstorm',
    title: 'Lake-effect snowstorm',
    headline: '30 inches overnight',
    line: 'Side streets in your ward haven’t been plowed in two days.',
    weight: 2,
    options: [
      { label: 'Ride along with a plow', line: 'Good pictures, a long day.', effects: { approval: 2, energy: -15, recognition: 2 } },
      { label: 'Blame the mayor', line: 'Popular in the ward, burns a bridge.', effects: { approval: 1.5, pc: -10, recognition: 3 } },
      { label: 'Ask for patience', line: 'The crews are doing their best.', effects: { approval: -1.5 } },
    ],
  },
  {
    id: 'school-crossing',
    title: 'School crossing',
    headline: 'Near miss at the crosswalk',
    line: 'Parents want a crossing guard outside the elementary school.',
    weight: 2,
    options: [
      { label: 'Find the money', line: 'Lean on the budget office.', effects: { approval: 2.5, pc: -10 } },
      { label: 'Organize volunteers', line: 'Cheaper, takes your time.', effects: { approval: 1.5, energy: -15 } },
    ],
  },
  {
    id: 'donor-favor',
    title: 'A donor asks a favor',
    headline: '$5,000 on the table',
    line: 'A contractor offers to host a fundraiser and hopes you’ll remember him at bid time.',
    weight: 1.5,
    options: [
      { label: 'Take the fundraiser', line: 'Money now, questions later.', effects: { funds: 5000, integrity: -6, followUp: { eventId: 'donor-story', inDays: 60 } } },
      { label: 'Turn it down', line: 'Clean hands, empty pockets.', effects: { integrity: 3 } },
    ],
  },
  {
    id: 'donor-story',
    title: 'Pay-to-play story',
    headline: 'Your name in the headline',
    line: 'The Times links your fundraiser to a city contract.',
    weight: 0,
    chainOnly: true,
    options: [
      { label: 'Return the money', line: 'Cut the story short.', effects: { funds: -5000, approval: -1, integrity: 2 } },
      { label: 'Deny everything', line: 'Hope it blows over.', effects: { approval: -4, recognition: 3, integrity: -4 } },
    ],
  },
  {
    id: 'mayor-ask',
    title: 'The mayor asks for help',
    headline: 'Whip a vote for City Hall',
    line: 'Mayor DeLuca wants you to round up votes on his next bill.',
    weight: 1.5,
    options: [
      { label: 'Help him', line: 'Political capital with City Hall.', effects: { pc: 15, energy: -10, integrity: -1 } },
      { label: 'Stay independent', line: 'Your ward likes it; he won’t.', effects: { approval: 1, pc: -5 } },
    ],
  },
  {
    id: 'vfw-honor',
    title: 'Invitation from the VFW',
    headline: 'Veterans Day ceremony',
    line: 'They ask you to lay the wreath this year.',
    weight: 1,
    options: [
      { label: 'Attend', line: 'An honor and a photo.', effects: { approval: 1, recognition: 1, energy: -5 } },
      { label: 'Send a letter', line: 'You have a full calendar.', effects: {} },
    ],
  },
  {
    id: 'plant-closing',
    title: 'Plant layoffs',
    headline: '140 jobs cut',
    line: 'The plastics plant on Mill Street is laying off a shift. Workers ask what the city will do.',
    weight: 1.5,
    options: [
      { label: 'Stand with the workers', line: 'Show up at the union hall tonight.', effects: { approval: 2, recognition: 2, energy: -10 } },
      { label: 'Call the company', line: 'Quietly ask what would keep the shift.', effects: { pc: -10, recognition: 1 } },
      { label: 'Stay out of it', line: "It's a private business.", effects: { approval: -1.5 } },
    ],
  },
  {
    id: 'neighbor-feud',
    title: 'A fence dispute',
    headline: 'Two neighbors, one fence',
    line: 'Both call you every day. Both vote.',
    weight: 2,
    options: [
      { label: 'Mediate in person', line: 'An afternoon of diplomacy.', effects: { approval: 0.5, energy: -8 } },
      { label: 'Send it to code enforcement', line: 'Let the rules decide; one of them will be angry.', effects: { approval: -0.5 } },
    ],
  },
  {
    id: 'colleague-scandal',
    title: 'A colleague in trouble',
    headline: 'Ethics complaint filed',
    line: '{member} is accused of steering a city contract to a cousin. Reporters want your reaction.',
    weight: 1,
    member: true,
    options: [
      { label: 'Call for an investigation', line: 'Clean government, a lasting enemy.', effects: { integrity: 4, recognition: 3, relationship: -40 } },
      { label: 'Wait for the facts', line: 'Careful, and a little cowardly.', effects: { relationship: 5 } },
      { label: 'Defend them', line: 'Loyalty, and a risk if it turns out true.', effects: { relationship: 25, integrity: -4 } },
    ],
  },
  {
    id: 'endorsement-ask',
    title: 'Endorsement request',
    headline: 'A state assembly hopeful',
    line: 'A candidate for the assembly wants your endorsement. They might win.',
    weight: 1,
    options: [
      { label: 'Endorse', line: 'A friend in Albany if they win.', effects: { recognition: 2, pc: 5 } },
      { label: 'Stay neutral', line: 'No risk, no reward.', effects: {} },
    ],
  },
  {
    id: 'flooding',
    title: 'Black River flooding',
    headline: 'Basements under water',
    line: 'Spring melt flooded twelve basements in your ward.',
    weight: 1.5,
    options: [
      { label: 'Organize sandbags', line: 'Muddy boots, grateful neighbors.', effects: { approval: 2.5, energy: -15 } },
      { label: 'Press the city for pumps', line: 'Spend capital with public works.', effects: { approval: 1.5, pc: -10 } },
    ],
  },
  {
    id: 'student-interview',
    title: 'High school civics class',
    headline: '30 students, 30 questions',
    line: 'A teacher at the high school invites you to talk about local government.',
    weight: 1.5,
    options: [
      { label: 'Accept', line: 'Their parents will hear about it.', effects: { approval: 1, energy: -5 } },
      { label: 'Too busy', line: 'Maybe next semester.', effects: {} },
    ],
  },
  {
    id: 'viral-post',
    title: 'Your post went viral',
    headline: '48,000 views',
    line: 'Your video about the potholes on your street is all over local social media.',
    weight: 1,
    options: [
      { label: 'Ride the wave', line: 'More videos, more attention.', effects: { recognition: 6, energy: -5 } },
      { label: 'Keep it low-key', line: "Don't look like a show-off.", effects: { recognition: 2 } },
    ],
  },
  {
    id: 'union-ask',
    title: 'The firefighters’ union',
    headline: 'Endorsement on the table',
    line: 'They will back you next election if you support their staffing demand.',
    weight: 1,
    options: [
      { label: 'Commit to their demand', line: 'Union support, and a promise to keep.', effects: { funds: 2500, pc: -5, followUp: { eventId: 'union-bill', inDays: 120 } } },
      { label: 'Decline politely', line: 'Keep your hands free.', effects: { pc: 2 } },
    ],
  },
  {
    id: 'union-bill',
    title: 'The union calls in its chip',
    headline: 'Fire staffing vote',
    line: 'They need you to push the mayor on new hires, even though it costs money.',
    weight: 0,
    chainOnly: true,
    options: [
      { label: 'Keep your promise', line: 'Fight City Hall for them.', effects: { pc: -15, integrity: 3, approval: 1 } },
      { label: 'Back out', line: 'They will tell everyone.', effects: { integrity: -6, funds: -1500 } },
    ],
  },
  {
    id: 'mayor-rumor',
    title: 'A rumor about the mayor',
    headline: 'DeLuca may not run again',
    line: 'A friend at City Hall says the mayor is tired. Nothing official.',
    weight: 0.6,
    options: [
      { label: 'Start quietly preparing', line: 'Call donors, just in case.', effects: { funds: 1500, energy: -5 } },
      { label: 'Ignore it', line: 'Rumors are cheap.', effects: {} },
    ],
  },
];

export const eventDef = (id: string): EventDef => {
  const ev = EVENTS.find((x) => x.id === id);
  if (!ev) throw new Error(`Unknown event ${id}`);
  return ev;
};
