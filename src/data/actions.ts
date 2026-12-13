// Things you schedule on the calendar. They take days and run while you press Continue.
import type { ActionDef } from '../engine/types';

export const ACTIONS: ActionDef[] = [
  { id: 'office-hours', name: 'Office hours', line: 'Hear out constituents at the ward office.', days: 1, energy: 8, pc: 0, funds: 0 },
  { id: 'canvass', name: 'Ward canvass', line: 'Knock on doors across your ward for five days.', days: 5, energy: 30, pc: 0, funds: 0 },
  { id: 'press', name: 'Interview with the Times', line: 'Get your name out citywide. Some risk of a gaffe.', days: 1, energy: 8, pc: 0, funds: 0, office: 'any' },
  { id: 'coffee', name: 'Coffee with a colleague', line: 'Build a relationship with one council member.', days: 1, energy: 5, pc: 0, funds: 0, targetMember: true, office: 'any' },
  { id: 'lobby', name: 'Lobby for a vote', line: 'Work one colleague on an upcoming bill.', days: 1, energy: 8, pc: 10, funds: 0, targetMember: true, targetBill: true, office: 'any' },
  { id: 'draft', name: 'Draft a bill', line: 'Write an ordinance and introduce it at the next meeting.', days: 10, energy: 15, pc: 25, funds: 0, targetIdea: true },
  { id: 'deal', name: 'Trade votes', line: 'Offer a colleague your Yes on their next bill for theirs on yours.', days: 1, energy: 5, pc: 5, funds: 0, targetMember: true, office: 'any' },
  { id: 'budget-ask', name: 'Fight for a ward project', line: 'Budget season only: get a project for your ward into the city budget.', days: 3, energy: 12, pc: 20, funds: 0, targetProject: true },
  { id: 'declare', name: 'Run for mayor', line: 'File petitions to run for mayor this November. You keep your seat if you lose.', days: 1, energy: 5, pc: 10, funds: 0, special: 'declare' },
  { id: 'rally', name: 'Rally', line: 'A rally in one ward: they get to know you.', days: 1, energy: 10, pc: 0, funds: 600, targetWard: true, campaign: true, office: 'any' },
  { id: 'doors', name: 'Door-knocking', line: 'Three days of doors in one ward. Wins hearts and Election Day volunteers.', days: 3, energy: 20, pc: 0, funds: 0, targetWard: true, campaign: true, office: 'any' },
  { id: 'tv-ad', name: 'TV ad buy', line: 'A week of ads on local TV: every ward hears your name.', days: 1, energy: 3, pc: 0, funds: 5000, campaign: true, office: 'any' },
  { id: 'attack-ad', name: 'Attack ad', line: 'Hit your strongest opponent. Costs some integrity.', days: 1, energy: 3, pc: 0, funds: 4000, campaign: true, office: 'any' },
  { id: 'press-conf', name: 'Press conference', line: 'Set the story of the week from the City Hall podium.', days: 1, energy: 8, pc: 0, funds: 0, office: 'mayor' },
  { id: 'town-hall', name: 'Town hall', line: 'Take questions for three hours in one ward.', days: 1, energy: 12, pc: 0, funds: 0, targetWard: true, office: 'mayor' },
  { id: 'propose', name: 'Send a bill to the council', line: 'Your staff writes it; the council votes two meetings later.', days: 5, energy: 10, pc: 20, funds: 0, targetIdea: true, office: 'mayor' },
  { id: 'directive', name: 'Sign a directive', line: 'Act without the council. Fast, narrow, sometimes challenged in court.', days: 1, energy: 5, pc: 0, funds: 0, targetDirective: true, office: 'mayor' },
  { id: 'fundraiser', name: 'Fundraiser', line: 'Call donors and host a dinner for your war chest.', days: 2, energy: 15, pc: 0, funds: 0, office: 'any' },
  { id: 'rest', name: 'Time off', line: 'Recharge with family for three days.', days: 3, energy: -35, pc: 0, funds: 0, office: 'any' },
];

export const actionDef = (id: string): ActionDef => {
  const a = ACTIONS.find((x) => x.id === id);
  if (!a) throw new Error(`Unknown action ${id}`);
  return a;
};
