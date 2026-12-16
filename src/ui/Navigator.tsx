import { useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { GameState } from '../engine/types';
import { placeOf } from '../engine/core';
import { areasOf } from '../world/levers';
import type { AreaId } from '../world/types';
import type { Tab } from './Game';
import type { HallTab } from './views/CityHall';

export type Destination = [label: string, tab: Tab, section?: string, hall?: HallTab, area?: AreaId];

export function Navigator({ state, close, jump }: {
  state: GameState; close: () => void; jump: (d: Destination) => void;
}) {
  const [query, setQuery] = useState('');
  const items: Destination[] = [
    ['Today’s priorities and Spotlight', 'briefing', 'now'],
    ['Plan a week of activities', 'calendar', 'plan'],
    ['Review scheduled work', 'calendar', 'booked'],
    ['Find voters on the map', 'people', 'map'],
    ['Review votes and legislation', 'hall', undefined, 'law'],
    ['Write a bill', 'bills'],
    ['Check election odds and polls', 'campaign', 'polls'],
    ['Hire staff', 'team', 'staff'],
    ['Take a course', 'you', 'train'],
    ['Budget, revenue and spending', 'hall', undefined, 'city'],
    ['Interest groups and deals', 'hall', undefined, 'lobbies'],
    ['Promises and program', 'briefing', 'program'],
    ['Read your messages', 'inbox'],
    ['Party connections', 'team', 'party'],
    ['Review your legacy', 'legacy'],
    ['Compare voter groups', 'people', 'groups'],
    ['Skills and strengths', 'you', 'skills'],
    ['Election platform', 'campaign', 'platform'],
  ];
  if (state.race) items.push(['Design campaign moves and ads', 'campaign', 'moves'], ['Seek endorsements', 'campaign', 'endorse']);
  for (const a of areasOf(placeOf(state))) items.push([a.name, 'hall', undefined, 'city', a.id]);
  const matches = items.filter(d => query.toLowerCase().trim().split(/\s+/).every(word => d.join(' ').toLowerCase().includes(word)));
  return <div className="modal-back" onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <section className="modal finder" role="dialog" aria-modal="true" aria-label="Find an action"
      onKeyDown={e => {
        if (e.key === 'Escape') close();
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement && matches[0]) jump(matches[0]);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const controls = [...e.currentTarget.querySelectorAll<HTMLElement>('input,.find-result')];
          controls.at((controls.indexOf(e.target as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)) % controls.length)?.focus();
        }
      }}>
      <div className="find-input"><Search size={20} /><input autoFocus value={query} onChange={e => setQuery(e.target.value)}
        placeholder="Find an action or policy…" aria-label="Search actions" />
        <button className="link" aria-label="Close search" onClick={close}><X size={18} /></button></div>
      <div className="find-results">
        {matches.map(d => <button key={d[0]} className="find-result" onClick={() => jump(d)}>
          <span>{d[0]}</span><small>{d[1] === 'hall' ? 'Government' : d[1]}</small><ArrowUpRight size={16} />
        </button>)}
        {!matches.length && <p>No matches. Try “budget”, “course” or “polls”.</p>}
      </div>
    </section>
  </div>;
}
