// Things you schedule on the calendar. They take days and run while the clock does.
import type { ActionDef } from '../engine/types';

export const ACTIONS: ActionDef[] = [
  { id: 'rally', name: 'Rally', line: 'A rally in one district: they get to know you.', days: 1, energy: 10, pc: 0, funds: 600, seat: 'any', group: 'Campaign', target: 'district', campaign: true },
  { id: 'doors', name: 'Door-knocking', line: 'Three days of doors in one district. Wins hearts and Election Day volunteers.', days: 3, energy: 20, pc: 0, funds: 0, seat: 'any', group: 'Campaign', target: 'district', campaign: true },
  { id: 'tv-ad', name: 'TV ad buy', line: 'A week of ads: every district hears your name.', days: 1, energy: 3, pc: 0, funds: 5000, seat: 'any', group: 'Campaign', campaign: true },
  { id: 'attack-ad', name: 'Attack ad', line: 'Hit your strongest opponent. Costs some integrity.', days: 1, energy: 3, pc: 0, funds: 4000, seat: 'any', group: 'Campaign', campaign: true },

  { id: 'office-hours', name: 'Office hours', line: 'Hear out the people of your district.', days: 1, energy: 8, pc: 0, funds: 0, seat: 'council', group: 'Your district' },
  { id: 'canvass', name: 'District canvass', line: 'Five days of knocking on doors across your district.', days: 5, energy: 30, pc: 0, funds: 0, seat: 'council', group: 'Your district' },
  { id: 'sponsor', name: 'Sponsor a change', line: 'Write a policy change and put it before the council.', days: 10, energy: 15, pc: 25, funds: 0, seat: 'council', group: 'Council' },
  { id: 'declare', name: 'Run for higher office', line: 'File to run this November. You keep the job you have if you lose.', days: 1, energy: 5, pc: 10, funds: 0, seat: 'any', group: 'Yourself', special: 'declare' },

  { id: 'press-conf', name: 'Press conference', line: 'Set the story of the week from the podium.', days: 1, energy: 8, pc: 0, funds: 0, seat: 'mayor', group: 'The city' },
  { id: 'town-hall', name: 'Town hall', line: 'Three hours of questions in one district.', days: 1, energy: 12, pc: 0, funds: 0, seat: 'mayor', group: 'The city', target: 'district' },

  { id: 'coffee', name: 'Coffee with a member', line: 'Build a relationship with one council member.', days: 1, energy: 5, pc: 0, funds: 0, seat: 'any', group: 'Council', target: 'member' },
  { id: 'lobby', name: 'Lobby for a vote', line: 'Work one member on a change that is coming up.', days: 1, energy: 8, pc: 10, funds: 0, seat: 'any', group: 'Council', target: 'memberProposal' },
  { id: 'deal', name: 'Trade votes', line: 'Their Yes on your next proposal for a favor owed.', days: 1, energy: 5, pc: 5, funds: 0, seat: 'any', group: 'Council', target: 'member' },

  { id: 'press', name: 'Newspaper interview', line: 'Get your name out. Some risk of a gaffe.', days: 1, energy: 8, pc: 0, funds: 0, seat: 'any', group: 'Yourself' },
  { id: 'fundraiser', name: 'Fundraiser', line: 'Call donors and host a dinner for your war chest.', days: 2, energy: 15, pc: 0, funds: 0, seat: 'any', group: 'Yourself' },
  { id: 'rest', name: 'Time off', line: 'Three days with family.', days: 3, energy: -35, pc: 0, funds: 0, seat: 'any', group: 'Yourself' },
];

export const actionDef = (id: string): ActionDef => {
  const a = ACTIONS.find((x) => x.id === id);
  if (!a) throw new Error(`Unknown action ${id}`);
  return a;
};
