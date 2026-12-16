// Opportunities are earned through distinct kinds of completed work. Kept separate
// from the event RNG so opening a view or previewing a choice never changes a race.
import { addVolunteers } from './backing';
import { addRecord, fundsLabel, gain, message } from './core';
import type { GameState } from './types';

export const tracks = {
  field: ['Outreach', 'Office hours, town hall, canvass, rally or doors'],
  allies: ['Allies', 'Coffee, a meeting or stakeholder visit'],
  media: ['Media', 'Interview, press conference or ad'],
  finance: ['Donors', 'Finish a fundraiser'],
  law: ['Legislation', 'Pass a bill you sponsored'],
  turnout: ['Election', 'Debate prep or get out the vote'],
};
type Track = keyof typeof tracks;
export const credit: Partial<Record<string, Track>> = {
  'office-hours': 'field', 'town-hall': 'field', canvass: 'field', doors: 'field', rally: 'field',
  coffee: 'allies', meet: 'allies', stakeholder: 'allies', press: 'media', 'press-conf': 'media',
  'tv-ad': 'media', fundraiser: 'finance', passed: 'law', 'debate-prep': 'turnout', gotv: 'turnout',
};

export interface Spotlight {
  earned: Track[];
  completed: number;
  invitation?: number;
  previous?: number;
  nextDay?: number;
  result?: string;
}

export function progress(s: GameState) {
  const data: Spotlight = s.spotlight ?? { earned: [], completed: 0 };
  const goal = s.mode === 'relaxed' ? 2 : s.mode === 'expert' ? 4 : 3;
  return { ...data, goal, wait: Math.max(0, (data.nextDay ?? 0) - s.day) };
}

const invitations = [
  ['The empty studio', 'A guest just cancelled. The morning show offers you the whole hour.'],
  ['A surprise endorsement', 'A retired mayor wants to put their name behind your work. Where should they show up?'],
  ['The reunion', 'Former volunteers are back in town for one weekend. They want to help.'],
  ['Front page', 'A photographer has spent a week following your team. The editor wants one final scene.'],
  ['A seat at the table', 'A civic association invites you to lead its annual gathering. You pick the format.'],
  ['Standing room only', 'The line for your talk stretches around the block. The venue offers a second night.'],
] as const;

export function earnSpotlight(s: GameState, action: string) {
  const track = credit[action];
  if (!track) return;
  const p = progress(s);
  if (p.wait || p.invitation !== undefined || p.earned.includes(track)) return;
  const data: Spotlight = s.spotlight ??= { completed: 0, earned: [] };
  data.earned.push(track);
  if (data.earned.length < p.goal) return;
  const draw = Math.abs(s.seed + s.day * 13) % invitations.length;
  data.invitation = draw === data.previous ? (draw + 1) % invitations.length : draw;
  const [title, line] = invitations[data.invitation]!;
  message(s, { kind: 'result', title: 'Spotlight · ' + title, line: line + ' Choose your response in Briefing.', go: { tab: 'briefing' } });
}

type Move = 'public' | 'coalition' | 'organize' | 'summit' | 'sponsor' | 'disclose';
export function opportunity(s: GameState) {
  const { invitation, completed } = progress(s);
  if (invitation === undefined) return;
  const [title, line] = invitations[invitation]!;
  const ally = [...s.members].filter(m => m.rel < 95).sort((a,b) => Math.abs(a.rel) - Math.abs(b.rel))[0];
  const options: { id: Move; name: string; effect: string; cost: number }[] = [
    { id: 'public', name: ['Take live calls','Tour the markets','Host a listening circle','Visit a night shift','Hold an open forum','Answer unscreened questions'][invitation]!,
      effect: '+1 public record across all groups', cost: 10 },
  ];
  if (s.race) options.push({ id: 'organize', name: 'Launch a volunteer drive', effect: 'Recruit 12 volunteers or more with field staff', cost: 6 });
  else if (ally) options.push({ id: 'coalition', name: 'Share the stage with ' + ally.name, effect: '+14 relationship, up to 100', cost: 5 });
  if (invitation % 2 === 0 && s.stats.integrity >= 4) {
    options.push({ id: 'sponsor', name: ['Read a sponsor’s script', 'Host a VIP dinner', 'Give a donor the keynote'][invitation / 2]!,
      effect: '+' + fundsLabel(s, 1800) + ' campaign funds · −4 integrity', cost: 4 });
  } else if (invitation % 2 === 1 && s.stats.pc >= 6 && s.stats.integrity < 100) {
    options.push({ id: 'disclose', name: ['Disclose the endorsement terms', 'Open your books to the press', 'Publish the guest list'][(invitation - 1) / 2]!,
      effect: '+' + Math.min(4, 100 - s.stats.integrity).toFixed(0) + ' integrity · −6 capital', cost: 4 });
  }
  if (completed >= 1 && !s.candidate) options.push({ id: 'summit', name: 'Convene a unity summit', effect: 'Ease legislative anger by 6 and gain 8 capital', cost: 14 });
  return { title, line, options, ally };
}

export function takeOpportunity(s: GameState, id: Move): GameState {
  const event = opportunity(s);
  const move = event?.options.find(o => o.id === id);
  if (!event || !move || s.pending || s.gameOver || s.career.elect || s.stats.energy < move.cost) return s;
  const next = structuredClone(s);
  const p = next.spotlight!;
  gain(next, { energy: -move.cost });
  let effect: string;
  if (id === 'public') {
    addRecord(next, { all: 1 });
    effect = 'Approval ' + s.stats.approval.toFixed(1) + '% → ' + next.stats.approval.toFixed(1) + '%';
  } else if (id === 'sponsor') {
    gain(next, { funds: 1800, integrity: -4 });
    effect = move.effect;
  } else if (id === 'disclose') {
    gain(next, { pc: -6, integrity: 4 });
    effect = move.effect;
  } else if (id === 'organize') {
    effect = '+' + addVolunteers(next, 12) + ' volunteers';
  } else if (id === 'coalition') {
    const member = next.members.find(m => m.id === event.ally!.id)!;
    const old = member.rel;
    member.rel = Math.min(100, old + 14);
    effect = 'Relationship ' + Math.round(old) + ' → ' + Math.round(member.rel);
  } else {
    next.politics.anger = Math.max(0, s.politics.anger - 6);
    gain(next, { pc: 8 });
    effect = 'Anger −' + Math.round(s.politics.anger - next.politics.anger) + ' · Capital +' + Math.round(next.stats.pc - s.stats.pc);
  }
  p.completed++;
  p.nextDay = s.day + 30;
  p.earned = [];
  p.previous = p.invitation;
  p.invitation = undefined;
  p.result = move.name + ' · ' + effect + ' · −' + move.cost + ' energy';
  message(next, { kind: 'result', title: event.title, line: p.result });
  return next;
}
