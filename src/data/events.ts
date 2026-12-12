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
      { label: 'Shake on it', line: 'A firm ally, and a debt to repay.', effects: { relationship: 25, pc: 10 } },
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
];

export const eventDef = (id: string): EventDef => {
  const ev = EVENTS.find((x) => x.id === id);
  if (!ev) throw new Error(`Unknown event ${id}`);
  return ev;
};
