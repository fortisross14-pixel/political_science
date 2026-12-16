import { useState } from 'react';
import { formatDay } from '../../engine/calendar';
import { placeOf } from '../../engine/core';
import type { GameState, Impact } from '../../engine/types';
import { bodyName, cap } from '../../world/places';
import type { Update } from '../Game';
import { ChartNoAxesColumnIncreasing, Gavel, Hand, Inbox as InboxIcon, StickyNote } from 'lucide-react';
import { PageTabs, usePageTab } from '../kit';
import { goOf, type Go } from '../../engine/briefing';

/** The words on a message's link, by where it goes. */
const LINK: Record<string, string> = { briefing: 'Open Briefing', hall: 'Open in the hall', calendar: 'Open the calendar', people: 'See the people', team: 'Open My team', campaign: 'Open the campaign' };

type Filter = 'all' | 'results' | 'asks' | 'council' | 'notes';
const FILTER: Record<Filter, (m: GameState['inbox'][number]) => boolean> = {
  all: () => true,
  results: (m) => m.kind === 'result' || m.kind === 'action' || m.kind === 'summary',
  asks: (m) => m.kind === 'request' || m.kind === 'event',
  council: (m) => m.kind === 'vote',
  notes: (m) => m.kind === 'info',
};

const KIND: Record<string, string> = { info: 'Note', vote: 'Council', event: 'Decision', action: 'Done', summary: 'Summary', result: 'Result', request: 'Request' };

export function InboxView({ state, update, go }: { state: GameState; update: Update; go?: (g: Go) => void }) {
  const [sel, setSel] = useState<number | undefined>();
  const [tab, setTab] = usePageTab<Filter>('inbox', 'all');
  const list = state.inbox.filter((m) => FILTER[tab](m));
  const unread = (f: Filter) => state.inbox.filter((m) => !m.read && FILTER[f](m)).length || undefined;
  const msg = list.find((m) => m.id === sel) ?? list[0];
  const open = (id: number) => {
    setSel(id);
    const target = state.inbox.find((m) => m.id === id);
    if (target && !target.read) update({ ...state, inbox: state.inbox.map((m) => (m.id === id ? { ...m, read: true } : m)) });
  };
  return (
    <>
    <PageTabs label="Inbox" value={tab} onChange={(t) => { setTab(t); setSel(undefined); }} tabs={[
      { id: 'all', name: 'All', icon: InboxIcon, count: unread('all') },
      { id: 'results', name: 'Results', icon: ChartNoAxesColumnIncreasing, count: unread('results') },
      { id: 'asks', name: 'Requests', icon: Hand, count: unread('asks') },
      { id: 'council', name: cap(bodyName(placeOf(state))), icon: Gavel, count: unread('council') },
      { id: 'notes', name: 'Notes', icon: StickyNote, count: unread('notes') },
    ]} />
    <div className="inbox tab-body" key={tab}>
      <div className="inbox-list">
        {!list.length && <p className="muted small">Nothing here.</p>}
        {state.inbox.some((m) => !m.read) && (
          <button className="btn small ghost" onClick={() => update({ ...state, inbox: state.inbox.map((m) => ({ ...m, read: true })) })}>
            Mark all read
          </button>
        )}
        {list.map((m) => (
          <button key={m.id} className={`msg ${m.id === msg?.id ? 'on' : ''} ${m.read ? '' : 'unread'}`} onClick={() => open(m.id)}>
            <div className="msg-top">
              <span className={`kind k-${m.kind}`}>{m.kind === 'vote' ? cap(bodyName(placeOf(state))) : KIND[m.kind]}</span>
              <span className="muted small">{formatDay(m.day, false)}</span>
            </div>
            <strong>{m.title}</strong>
            <span className="muted small clip">{m.line}</span>
          </button>
        ))}
      </div>
      <div className="inbox-read panel">
        {msg ? (
          <>
            <div className="eyebrow">{formatDay(msg.day)} · {KIND[msg.kind]}</div>
            <h2>{msg.title}</h2>
            <p className="lead">{msg.line}</p>
            {msg.impact && <ImpactRows rows={msg.impact} />}
            {msg.body && msg.body.split('\n').map((l, i) => <p key={i}>{l}</p>)}
            {go && goOf(msg) && <button className="btn small" onClick={() => go(goOf(msg)!)}>{LINK[goOf(msg)!.tab] ?? 'Open'} ›</button>}
          </>
        ) : (
          <p className="muted">No messages.</p>
        )}
      </div>
    </div>
    </>
  );
}

/** What something changed, as "label: before → after" rows. Green when it went your way, red when it did not. */
export function ImpactRows({ rows, title = 'What it changed' }: { rows: Impact[]; title?: string }) {
  if (!rows.length) return null;
  return (
    <div className="impact">
      <h3>{title}</h3>
      {rows.map((r, i) => (
        <div key={i} className={`impact-row ${r.tone}`}>
          <span>{r.label}</span>
          <span className="impact-vals">
            {r.before !== undefined && <><span className="muted">{r.before}</span><span className="impact-arrow" aria-label="to">→</span></>}
            <b>{r.after}</b>
          </span>
        </div>
      ))}
    </div>
  );
}
