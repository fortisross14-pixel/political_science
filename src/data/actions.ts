// Things you book on the calendar. A day has three slots: morning, afternoon, evening.
// Most things take one slot; the big ones take whole days. Energy is the limit on how much you can do.
import type { ActionDef } from '../engine/types';

export const ACTIONS: ActionDef[] = [
  { id: 'rally', name: 'Rally', line: 'A rally in a place you pick: they get to know you.', slots: 1, energy: 11, pc: 0, funds: 600, seat: 'any', group: 'Campaign', target: 'district', campaign: true },
  { id: 'doors', name: 'Door-knocking', line: 'Three days of doors in a place you pick. Wins hearts and Election Day volunteers.', slots: 9, energy: 20, pc: 0, funds: 0, seat: 'any', group: 'Campaign', target: 'district', campaign: true },
  { id: 'tv-ad', name: 'Ad campaign', line: 'Choose the media, the message, where, how much and for how long.', slots: 1, energy: 4, pc: 0, funds: 5000, seat: 'any', group: 'Campaign', campaign: true },
  { id: 'gotv', name: 'Get out the vote', line: 'Phone banks and rides to the polls in the last three weeks: more teams for Election Day.', slots: 1, energy: 5, pc: 0, funds: 200, seat: 'any', group: 'Campaign', campaign: true },
  { id: 'debate-prep', name: 'Debate prep', line: 'Mock debates with your staff before a debate you accepted.', slots: 2, energy: 6, pc: 0, funds: 0, seat: 'any', group: 'Campaign', campaign: true },
  { id: 'stakeholder', name: 'Meet a stakeholder', line: 'Coffee, a dinner, a seat on your stage or a visit: warm up someone whose endorsement you want.', slots: 1, energy: 5, pc: 4, funds: 0, seat: 'any', group: 'Campaign', campaign: true },
  { id: 'attack-ad', name: 'Attack ad', line: 'Hit your strongest opponent. Costs some integrity.', slots: 1, energy: 4, pc: 0, funds: 4000, seat: 'any', group: 'Campaign', campaign: true },

  { id: 'office-hours', name: 'Office hours', line: 'Hear out the people you represent.', slots: 1, energy: 9, pc: 0, funds: 0, seat: 'council', group: 'Your district' },
  { id: 'canvass', name: 'District canvass', line: 'Five days of knocking on doors at home.', slots: 15, energy: 30, pc: 0, funds: 0, seat: 'council', group: 'Your district' },
  { id: 'sponsor', name: 'Sponsor a change', line: 'File a policy change. Your staff drafts it, then it goes to a vote.', slots: 1, energy: 22, pc: 25, funds: 0, seat: 'council', group: 'Council' },
  { id: 'declare', name: 'Run for higher office', line: 'File to run this November. You keep the job you have if you lose.', slots: 1, energy: 6, pc: 10, funds: 0, seat: 'any', group: 'Yourself', special: 'declare' },

  { id: 'press-conf', name: 'Press conference', line: 'Set the story of the week from the podium.', slots: 1, energy: 9, pc: 0, funds: 0, seat: 'mayor', group: 'The city' },
  { id: 'town-hall', name: 'Town hall', line: 'Three hours of questions in a place you pick.', slots: 1, energy: 13, pc: 0, funds: 0, seat: 'mayor', group: 'The city', target: 'district' },

  { id: 'coffee', name: 'Coffee with a member', line: 'Build a relationship with one member.', slots: 1, energy: 6, pc: 0, funds: 0, seat: 'any', group: 'Council', target: 'member' },
  { id: 'lobby', name: 'Lobby on a vote', line: 'Press one member to vote Yes or No on a change that is coming up. Money makes the case louder.', slots: 1, energy: 9, pc: 10, funds: 0, seat: 'any', group: 'Council', target: 'memberProposal' },
  { id: 'deal', name: 'Trade votes', line: 'Their Yes on your next proposal for a favor owed.', slots: 1, energy: 6, pc: 5, funds: 0, seat: 'any', group: 'Council', target: 'member' },

  { id: 'meet', name: 'Take a meeting', line: 'Sit down with a group, a neighborhood or a lobby and hear what they want.', slots: 1, energy: 6, pc: 0, funds: 0, seat: 'any', group: 'People', target: 'meet' },

  { id: 'press', name: 'Newspaper interview', line: 'Get your name out. Some risk of a gaffe.', slots: 1, energy: 9, pc: 0, funds: 0, seat: 'any', group: 'Yourself' },
  { id: 'fundraiser', name: 'Fundraiser', line: 'Call donors and host a dinner for your war chest.', slots: 1, energy: 17, pc: 0, funds: 0, seat: 'any', group: 'Yourself' },
  { id: 'rest', name: 'Time off', line: 'Three days with family. Below 25 energy, recover an extra 10 on Relaxed or Standard.', slots: 9, energy: -35, pc: 0, funds: 0, seat: 'any', group: 'Yourself' },
];

export const actionDef = (id: string): ActionDef => {
  const a = ACTIONS.find((x) => x.id === id);
  if (!a) throw new Error(`Unknown action ${id}`);
  return a;
};

/** "Morning", "A full day", "3 days". */
export function lengthLabel(slots: number): string {
  if (slots <= 1) return '1 slot';
  if (slots < 3) return `${slots} slots`;
  const days = Math.ceil(slots / 3);
  return days === 1 ? 'A full day' : `${days} days`;
}
