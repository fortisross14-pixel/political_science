import { dayOf, ymd } from './calendar';
import { gain, message, recognizeAll } from './core';
import type { GameState } from './types';

type Reward = 'pc' | 'energy' | 'recognition' | 'integrity';
interface Story {
  title: string;
  lead: string;
  actions: [string, string];
  twist: string;
  choices: [string, Reward, string][];
}

const stories: Story[] = [
  {
    title: 'The missing stop',
    lead: 'Night workers say the last bus leaves ten minutes before their shift ends. Hear their case and find an ally to take it up.',
    actions: ['listen', 'coffee'],
    twist: 'The drivers have a fix. They can move the last departure if someone gets employers to agree on a shift change.',
    choices: [
      ['Broker a deal behind closed doors', 'pc', 'Both sides signed. Your colleagues know who got them to the table.'],
      ['Ride the first late bus with reporters', 'recognition', 'The photo of you handing out coffee on the midnight route made the front page.'],
    ],
  },
  {
    title: 'Follow the receipts',
    lead: 'A reporter spots identical invoices from two contractors. Compare notes with a colleague and go on the record.',
    actions: ['coffee', 'press'],
    twist: 'A clerk finds the duplicate charge. The contractor offers a refund before the story breaks.',
    choices: [
      ['Publish the full paper trail', 'integrity', 'The public can trace every payment. Even the opposition praised the disclosure.'],
      ['Build support for an audit', 'pc', 'Three skeptics signed on to an independent review.'],
    ],
  },
  {
    title: 'After the heat wave',
    lead: 'A library stayed open overnight when the power went out. Hear from residents and raise money for your outreach campaign.',
    actions: ['listen', 'fundraiser'],
    twist: 'The librarians have built a volunteer phone tree. They want a public champion.',
    choices: [
      ['Host the launch on local radio', 'recognition', 'Callers filled every remaining shift before the show ended.'],
      ['Let volunteers take the lead', 'energy', 'The librarians ran the launch. For once, your weekend stayed clear.'],
    ],
  },
  {
    title: 'The uncut interview',
    lead: 'A documentary crew wants to follow a day in office. Invite them to meet constituents and sit for an interview.',
    actions: ['listen', 'press'],
    twist: 'The best footage is an awkward exchange with a critic. The director offers you final cut.',
    choices: [
      ['Keep the tough questions', 'integrity', 'The critic shared the clip, surprised you let the whole exchange air.'],
      ['Record a follow-up together', 'recognition', 'The unlikely double act drew a second broadcast.'],
    ],
  },
  {
    title: 'The empty chair',
    lead: 'A student debate has lost its keynote speaker. Talk to the organizers and recruit a colleague to join you.',
    actions: ['coffee', 'listen'],
    twist: 'Students want to reverse the format. The politicians have to defend each other’s positions.',
    choices: [
      ['Agree to the switch', 'pc', 'Your rival rang the next morning with an invitation to work together.'],
      ['Let students run the debate instead', 'energy', 'The student chairs took over preparations and gave you an afternoon back.'],
    ],
  },
  {
    title: 'The fine print',
    lead: 'A donor wants their name on every invitation. Hold a fundraiser and take questions from the paper.',
    actions: ['fundraiser', 'press'],
    twist: 'The paper discovers the donor also backs your strongest opponent.',
    choices: [
      ['Disclose every contribution', 'integrity', 'Your public ledger became the standard other campaigns had to match.'],
      ['Challenge the rival to a joint interview', 'recognition', 'The station replayed your exchange all week.'],
    ],
  },
  {
    title: 'A very long line',
    lead: 'Residents are spending hours on hold for basic paperwork. Hear their stories and ask the press to investigate.',
    actions: ['listen', 'press'],
    twist: 'The reporter finds a shortcut available only to elected officials.',
    choices: [
      ['Give up the shortcut publicly', 'integrity', 'Your staff now waits like everyone else. The callers appreciate the gesture.'],
      ['Organize a push for automatic callbacks', 'pc', 'Colleagues who rarely agree signed the same letter.'],
    ],
  },
  {
    title: 'The last table',
    lead: 'Two party factions have stopped speaking. Meet a colleague and host a fundraiser to get everyone in one room.',
    actions: ['coffee', 'fundraiser'],
    twist: 'Both leaders arrive early. For the first time in months they are willing to talk.',
    choices: [
      ['Stay to negotiate a truce', 'pc', 'The factions agreed to bring the next dispute to you first.'],
      ['Leave them to talk in private', 'energy', 'They talked until dawn. You got a full night of sleep.'],
    ],
  },
];

const rewards = {
  pc: [8, 'political capital'], energy: [18, 'energy'], recognition: [2, 'recognition'], integrity: [3, 'integrity'],
} as const;

function rewardFor(s: GameState, requested: Reward): Reward {
  // Public appearances have little reach left once everyone knows you.
  if (requested !== 'recognition') return requested;
  const preview = { ...s, stats: { ...s.stats }, opinion: structuredClone(s.opinion) };
  recognizeAll(preview, rewards.recognition[0]);
  return Math.round(preview.stats.recognition) > Math.round(s.stats.recognition) ? requested : 'integrity';
}

function applyReward(s: GameState, reward: Reward) {
  const amount = rewards[reward][0];
  if (reward === 'recognition') recognizeAll(s, amount);
  else gain(s, { [reward]: amount });
}

export function benefit(s: GameState, requested: Reward) {
  const reward = rewardFor(s, requested);
  const preview = { ...s, stats: { ...s.stats }, opinion: structuredClone(s.opinion) };
  applyReward(preview, reward);
  const delta = Math.round(preview.stats[reward]) - Math.round(s.stats[reward]);
  return '+' + delta + ' ' + rewards[reward][1];
}

export function quarterlyStory(s: GameState) {
  const { y, m } = ymd(s.day);
  const q = Math.floor(m / 3);
  const quarter = y * 4 + q;
  const start = dayOf(y, q * 3, 1);
  const end = dayOf(y, q * 3 + 3, 1) - 1;
  const story = stories[(quarter - 2027 * 4) % stories.length]!;
  const actions = story.actions.map((a) => {
    const id = a === 'listen' ? (s.seat === 'mayor' ? 'town-hall' : 'office-hours') : a;
    return { id, done: (s.lastDone[id] ?? -1) >= start };
  });
  const outcome = s.quarterlyStory?.quarter === quarter ? s.quarterlyStory.outcome : undefined;
  return { story, quarter, end, actions, outcome, ready: !outcome && actions.every(a => a.done) };
}

export function resolveStory(s: GameState, index: number): GameState {
  const { story, quarter, ready } = quarterlyStory(s);
  const choice = story.choices[index];
  if (s.candidate || !ready || !choice || s.pending || s.gameOver || s.career.elect) return s;
  const [title, requested, outcome] = choice;
  const reward = rewardFor(s, requested);
  const next = structuredClone(s);
  applyReward(next, reward);
  next.quarterlyStory = { quarter, outcome };
  message(next, { title: story.title, line: outcome, kind: 'result', body: title, impact: [{
    label: rewards[reward][1],
    before: String(Math.round(s.stats[reward])), after: String(Math.round(next.stats[reward])), tone: 'up',
  }] });
  return next;
}
