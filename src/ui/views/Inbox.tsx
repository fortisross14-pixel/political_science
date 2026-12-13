import { useState } from 'react';
import { formatDay } from '../../engine/calendar';
import { placeOf } from '../../engine/core';
import type { GameState, Impact } from '../../engine/types';
import { bodyName, cap } from '../../world/places';
import type { Update } from '../Game';

const KIND: Record<string, string> = { info: 'Note', vote: 'Council', event: 'Decision', action: 'Done', summary: 'Summary', result: 'Result', request: 'Request' };

export function InboxView({ state, update }: { state: GameState; update: Update }) {
  const [sel, setSel] = useState<number | undefined>();
  const msg = state.inbox.find((m) => m.id === sel) ?? state.inbox[0];
  const open = (id: number) => {
    setSel(id);
    const target = state.inbox.find((m) => m.id === id);
    if (target && !target.read) update({ ...state, inbox: state.inbox.map((m) => (m.id === id ? { ...m, read: true } : m)) });
  };
  return (
    <div className="inbox">
      <div className="inbox-list">
        {state.inbox.some((m) => !m.read) && (
          <button className="btn small ghost" onClick={() => update({ ...state, inbox: state.inbox.map((m) => ({ ...m, read: true })) })}>
            Mark all read
          </button>
        )}
        {state.inbox.map((m) => (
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
          </>
        ) : (
          <p className="muted">No messages.</p>
        )}
      </div>
    </div>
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
