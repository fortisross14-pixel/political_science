// F03: story arcs. Each begins from the state of the place (not from chance alone), names the
// people in it, runs three or four stages, and ends in a way that depends on what you chose and
// on what you had to work with: money, integrity, your standing with lawmakers.
// Text may use {who:role} for the arc's named people, besides the usual {place}, {hall}, {body}.
import type { EventDef, GameState } from '../engine/types';
import { driversOf, finances } from '../world/model';
import { placeDef } from '../world/places';

const fin = (s: GameState) => finances(placeDef(s.placeId), s.city, driversOf(s.city));
/** The reserve in years of revenue. */
const cushion = (s: GameState) => s.city.reserve / Math.max(1, fin(s).revenue);
const avgRel = (s: GameState) => s.members.reduce((a, m) => a + m.rel * m.seats, 0) / Math.max(1, s.members.reduce((a, m) => a + m.seats, 0));

export interface ArcDef {
  id: string;
  name: string;
  /** The first stage. */
  start: string;
  /** Whether the place is in the state that starts it. Checked on the 1st of each month. */
  when: (s: GameState) => boolean;
  /** The people in it: a role and a pool of fictional names. */
  cast: Record<string, string[]>;
}

export const ARCS: ArcDef[] = [
  {
    id: 'budget', name: 'The budget hole', start: 'arc-budget-1',
    when: (s) => s.seat === 'mayor' && s.placeId !== 'usa' && fin(s).balance < 0 && cushion(s) < 0.18 && cushion(s) > 0,
    cast: { director: ['Ruth Okafor', 'Daniel Brenner', 'Priya Natarajan', 'Tom Castellano'] },
  },
  {
    id: 'works', name: 'The overrun', start: 'arc-works-1',
    when: (s) => s.seat === 'mayor' && s.city.works.some((w) => (w.rate ?? 0) > 0 && w.done - s.day > 90),
    cast: { contractor: ['Hallorann Construction', 'Bexley & Sons', 'Meridian Civil', 'Granite State Builders'], auditor: ['Carol Whitfield', 'Marcus Lee', 'Janet Oyelaran'] },
  },
  {
    id: 'probe', name: 'The questions', start: 'arc-probe-1',
    when: (s) => s.seat === 'mayor' && s.stats.integrity < 55,
    cast: { reporter: ['Nadia Pruitt', 'Sam Whitlock', 'Elena Vargas', 'Owen Marsh'], aide: ['Kyle Dempsey', 'Laura Finch', 'Ben Adair'] },
  },
  {
    id: 'strike', name: 'The contract', start: 'arc-strike-1',
    when: (s) => s.seat === 'mayor' && s.placeId !== 'usa' && s.politics.approval.workers < 50 && cushion(s) < 0.3,
    cast: { union: ['Local 214', 'the Municipal Workers Council', 'AFSCME District 9'], leader: ['Rosa Delgado', 'Frank Mahoney', 'Denise Holt'] },
  },
];

export const ARC_EVENTS: EventDef[] = [
  // ---------- the budget hole ----------
  {
    id: 'arc-budget-1', arc: 'budget', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'A memo from the budget office', headline: 'Eight months of reserve left',
    line: '{who:director}, your budget director, has run the numbers. At this rate the reserve is gone before the next budget. She wants a decision this week.',
    options: [
      { label: 'Trim the three biggest budgets', line: 'Painful now, finished in a quarter.', fx: { special: 'trim', next: { inDays: 75, pick: (s) => (cushion(s) > 0.05 ? 'arc-budget-ok' : 'arc-budget-short') } } },
      { label: 'Raise the main tax a step', line: 'Revenue, and a headline you will not like.', fx: { special: 'raise', next: { inDays: 75, pick: (s) => (cushion(s) > 0.05 ? 'arc-budget-ok' : 'arc-budget-short') } } },
      { label: 'Ride it out', line: 'Growth may fix it. It may not.', fx: { next: { inDays: 90, pick: (s) => (cushion(s) > 0.08 ? 'arc-budget-ok' : 'arc-budget-rating') } } },
    ],
  },
  {
    id: 'arc-budget-ok', arc: 'budget', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The books close in the black', headline: '{who:director} was right',
    line: 'The quarter closed with the reserve holding. {who:director} wants to know what the papers should be told.',
    options: [
      { label: 'Give her the credit', line: 'A good director stays when she is thanked.', fx: { integrity: 2, groups: { all: 0.5 }, arcEnd: 'balanced' } },
      { label: 'Take the credit', line: 'It was your call, after all.', fx: { rec: 2, groups: { all: 1 }, integrity: -1, arcEnd: 'balanced' } },
    ],
  },
  {
    id: 'arc-budget-short', arc: 'budget', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'Still in the red', headline: 'It was not enough',
    line: '{who:director} is back. What you did slowed the bleeding but did not stop it. The next step is harder.',
    options: [
      { label: 'Cut again, deeper', line: 'Four more budgets give up a step.', fx: { special: 'emCut', groups: { workers: -1, young: -1 }, arcEnd: 'austerity' } },
      { label: 'Ask {body} for a joint plan', line: 'Share the blame and the votes. Works if they like you.', fx: { pc: -15, next: { inDays: 30, pick: (s) => (avgRel(s) > 5 ? 'arc-budget-deal' : 'arc-budget-rating') } } },
    ],
  },
  {
    id: 'arc-budget-deal', arc: 'budget', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'A budget deal', headline: '{body} signs on',
    line: 'Members from both sides stood with you: a little tax, a little less spending, and nobody has to own all of it.',
    options: [{ label: 'Sign it', line: 'Done is better than perfect.', fx: { special: 'trim', council: 4, groups: { all: 1 }, arcEnd: 'deal' } }],
  },
  {
    id: 'arc-budget-rating', arc: 'budget', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The rating agency calls', headline: '{place} put on watch',
    line: 'A credit rating agency has put {place} on negative watch. Borrowing just got dearer, and everyone read about it.',
    options: [
      { label: 'Announce an austerity plan', line: 'Win back the lenders, lose some neighbors.', fx: { special: 'trim', groups: { affluent: 1, business: 1, workers: -1.5 }, arcEnd: 'austerity' } },
      { label: 'Blame the last administration', line: 'It is not even wrong. It is not a plan either.', fx: { groups: { all: -1 }, integrity: -2, ind: { trust: -3 }, arcEnd: 'downgraded' } },
    ],
  },

  // ---------- the overrun ----------
  {
    id: 'arc-works-1', arc: 'works', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The contractor wants more', headline: '{who:contractor}: 20% over',
    line: '{who:contractor} says steel and labor cost more than bid. Pay, or they slow down. Your biggest project is theirs.',
    options: [
      { label: 'Pay the overrun', line: 'On time, over budget.', fx: { cost: 25, arcEnd: 'paid' } },
      { label: 'Cut the scope', line: 'On budget, and less of what was promised.', fx: { works: { e: -0.15 }, groups: { all: -0.5 }, arcEnd: 'scaled back' } },
      { label: 'Order an audit first', line: '{who:auditor} checks the books. It takes time.', fx: { works: { delay: 45 }, pc: -5, next: { inDays: 45, pick: (s) => (s.stats.integrity >= 60 || s.day % 3 !== 0 ? 'arc-works-padded' : 'arc-works-clean') } } },
    ],
  },
  {
    id: 'arc-works-padded', arc: 'works', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The audit is in', headline: 'Padded invoices',
    line: '{who:auditor} found invoices for work never done. {who:contractor} wants to settle quietly.',
    options: [
      { label: 'Refer it to prosecutors', line: 'The right thing, and another delay.', fx: { works: { delay: 60 }, integrity: 5, groups: { all: 1.5 }, ind: { trust: 2 }, arcEnd: 'prosecuted' } },
      { label: 'Settle and move on', line: 'The money back, no headlines. If it stays quiet.', fx: { integrity: -5, next: { inDays: 90, pick: (s) => (s.stats.integrity < 60 ? 'arc-works-leak' : 'arc-works-quiet') } } },
    ],
  },
  {
    id: 'arc-works-clean', arc: 'works', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The audit is in', headline: 'The costs are real',
    line: '{who:auditor} found nothing wrong: prices really did go up. Now you still have to decide.',
    options: [
      { label: 'Pay, with the audit to show for it', line: 'Nobody can say you did not check.', fx: { cost: 22, integrity: 2, arcEnd: 'paid' } },
      { label: 'Cut the scope', line: 'Less, but within what was voted.', fx: { works: { e: -0.15 }, arcEnd: 'scaled back' } },
    ],
  },
  {
    id: 'arc-works-leak', arc: 'works', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'It leaked', headline: 'The settlement is on the front page',
    line: 'Someone gave the paper the audit. The story is not the padding; it is that you hid it.',
    options: [
      { label: 'Release everything', line: 'Late, but complete.', fx: { integrity: 2, groups: { all: -2 }, arcEnd: 'leaked' } },
      { label: 'Say nothing', line: 'Wait for the next story.', fx: { integrity: -4, groups: { all: -3 }, anger: 8, arcEnd: 'leaked' } },
    ],
  },
  {
    id: 'arc-works-quiet', arc: 'works', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The settlement held', headline: 'Nobody heard',
    line: 'The money came back and the story never ran. {who:contractor} is quietly grateful.',
    options: [{ label: 'Close the file', line: 'And hope it stays closed.', fx: { funds: 1500, arcEnd: 'buried' } }],
  },

  // ---------- the questions ----------
  {
    id: 'arc-probe-1', arc: 'probe', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'A reporter calls', headline: '{who:reporter} has questions',
    line: '{who:reporter} is asking about favors to donors, and about your aide {who:aide}.',
    options: [
      { label: 'Sit down and answer everything', line: 'An uncomfortable hour, a fair story.', fx: { integrity: 4, groups: { all: -1 }, energy: -8, arcEnd: 'answered' } },
      { label: 'Let {who:aide} go', line: 'Someone has to take the fall.', fx: { integrity: 1, groups: { all: -0.5 }, next: { inDays: 40, pick: (s) => (s.stats.integrity < 50 ? 'arc-probe-subpoena' : 'arc-probe-fades') } } },
      { label: 'No comment', line: 'Make them work for it.', fx: { next: { inDays: 40, pick: (s) => (s.stats.integrity < 52 ? 'arc-probe-subpoena' : 'arc-probe-fades') } } },
    ],
  },
  {
    id: 'arc-probe-subpoena', arc: 'probe', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'A subpoena', headline: '{body} opens an inquiry',
    line: 'After {who:reporter}’s story, {body} has voted to investigate. They want your records and your testimony.',
    options: [
      { label: 'Testify', line: 'Under oath, on camera.', fx: { integrity: 3, groups: { all: -1.5 }, next: { inDays: 30, pick: (s) => (s.stats.integrity >= 50 ? 'arc-probe-cleared' : 'arc-probe-censure') } } },
      { label: 'Fight it in court', line: 'Executive privilege. It looks like what it is.', fx: { pc: -15, anger: 10, next: { inDays: 45, pick: (s) => (s.stats.integrity >= 56 ? 'arc-probe-cleared' : 'arc-probe-censure') } } },
    ],
  },
  {
    id: 'arc-probe-fades', arc: 'probe', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The story fades', headline: '{who:reporter} moves on',
    line: 'There was not enough for a second story. {who:reporter} will remember you, though.',
    options: [{ label: 'Back to work', line: 'And maybe fewer favors.', fx: { integrity: 1, arcEnd: 'faded' } }],
  },
  {
    id: 'arc-probe-cleared', arc: 'probe', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The inquiry ends', headline: 'Cleared',
    line: 'The committee found poor judgment, not crimes. Your opponents will still quote it.',
    options: [{ label: 'Say you are glad it is over', line: 'Gracious, brief.', fx: { groups: { all: 1 }, arcEnd: 'cleared' } }],
  },
  {
    id: 'arc-probe-censure', arc: 'probe', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The inquiry ends', headline: 'A formal censure',
    line: 'The committee recommends censure, and {body} agrees. It is on your record for good.',
    options: [
      { label: 'Apologize', line: 'Own it.', fx: { integrity: 3, groups: { all: -2 }, anger: 10, arcEnd: 'censured' } },
      { label: 'Call it politics', line: 'Half the town will agree with you.', fx: { integrity: -3, groups: { all: -2.5 }, anger: 18, arcEnd: 'censured' } },
    ],
  },

  // ---------- the contract ----------
  {
    id: 'arc-strike-1', arc: 'strike', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The contract is up', headline: '{who:union} wants 6%',
    line: '{who:leader} of {who:union} says the city’s workers have waited long enough. Talks start Monday.',
    options: [
      { label: 'Agree to 6%', line: 'Peace, at a price, every year.', fx: { cost: 18, groups: { workers: 2.5, business: -1, affluent: -0.5 }, arcEnd: 'settled high' } },
      { label: 'Counter at 3%', line: 'Meet in the middle, if they will.', fx: { next: { inDays: 21, pick: (s) => (s.politics.approval.workers >= 42 && cushion(s) > 0 ? 'arc-strike-deal' : 'arc-strike-walkout') } } },
      { label: 'Nothing this year', line: 'The money is not there.', fx: { groups: { workers: -1.5, business: 1 }, next: { inDays: 21, pick: () => 'arc-strike-walkout' } } },
    ],
  },
  {
    id: 'arc-strike-deal', arc: 'strike', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'A tentative deal', headline: '4%, and a handshake',
    line: '{who:leader} takes 4% back to the members. It passes. Both sides call it a win.',
    options: [{ label: 'Shake on it', line: 'Photo on the steps of {hall}.', fx: { cost: 10, groups: { workers: 1.5, all: 0.5 }, arcEnd: 'settled' } }],
  },
  {
    id: 'arc-strike-walkout', arc: 'strike', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'They walked out', headline: '{who:union} is on strike',
    line: 'Buses idle, trash piles up, picket lines outside {hall}. {who:leader} says they will stay out as long as it takes.',
    options: [
      { label: 'Settle at their number', line: 'Make it stop.', fx: { cost: 22, groups: { workers: 1, business: -1.5, all: -0.5 }, arcEnd: 'gave in' } },
      { label: 'Hold firm', line: 'Services suffer. Taxpayers may thank you.', fx: { ind: { transit: -4, parks: -3 }, groups: { workers: -3, business: 1.5, affluent: 1 }, next: { inDays: 25, pick: (s) => (s.politics.approval.workers < 35 ? 'arc-strike-bitter' : 'arc-strike-end') } } },
    ],
  },
  {
    id: 'arc-strike-end', arc: 'strike', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The strike ends', headline: 'Back to work at 3%',
    line: 'After weeks out, {who:union} took your number. The buses run again; nobody is happy.',
    options: [{ label: 'Move on', line: 'And repair what you can.', fx: { cost: 6, groups: { workers: 0.5 }, arcEnd: 'held firm' } }],
  },
  {
    id: 'arc-strike-bitter', arc: 'strike', seat: 'mayor', level: 'any', weight: 0, chainOnly: true, title: 'The strike ends badly', headline: 'They will not forget',
    line: '{who:leader} signs, and says on the steps that {who:union} will be at every one of your rallies until you are gone.',
    options: [{ label: 'Accept it', line: 'The price of holding the line.', fx: { groups: { workers: -2, young: -1 }, arcEnd: 'bitter' } }],
  },
];

export const arcDef = (id: string) => ARCS.find((a) => a.id === id);
