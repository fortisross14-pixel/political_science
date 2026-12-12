// The modal that stops the clock: a council meeting, a decision event or Election Day.
import { useEffect, useRef, useState } from 'react';
import { billDef } from '../data/bills';
import { eventDef } from '../data/events';
import { formatDay } from '../engine/calendar';
import {
  castVotes,
  chooseEventOption,
  member,
  playerWard,
  reelectionChance,
  resolveElection,
  sponsorName,
  wardView,
  whipCount,
} from '../engine/sim';
import type { Bill, GameState, Vote } from '../engine/types';
import { play } from './audio';
import type { Update } from './Game';
import { EffectChips, WardViewTag, WhipBar } from './bits';

export function PendingModal({ state, update }: { state: GameState; update: Update }) {
  const p = state.pending!;
  if (p.kind === 'meeting') return <Meeting state={state} update={update} uids={p.billUids} />;
  if (p.kind === 'event') return <EventModal state={state} update={update} eventId={p.eventId} memberId={p.memberId} />;
  return <Election state={state} update={update} />;
}

function EventModal({ state, update, eventId, memberId }: { state: GameState; update: Update; eventId: string; memberId?: string }) {
  const ev = eventDef(eventId);
  const who = memberId ? member(state, memberId).name : '';
  const first = useRef<HTMLButtonElement>(null);
  const choose = (i: number) => {
    play('click');
    update(chooseEventOption(state, i));
  };
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= ev.options.length) choose(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="modal-back">
      <div className="modal pop-in" role="dialog" aria-modal="true" aria-labelledby="ev-title">
        <div className="eyebrow">{formatDay(state.day)} · {ev.title}</div>
        <h2 className="headline" id="ev-title">{ev.headline}</h2>
        <p>{ev.line.replace('{member}', who)}</p>
        <div className="options">
          {ev.options.map((o, i) => (
            <button key={i} ref={i === 0 ? first : undefined} className="option" onClick={() => choose(i)}>
              <div className="option-top">
                <strong>{o.label}</strong>
                <kbd>{i + 1}</kbd>
              </div>
              <span>{o.line}</span>
              <EffectChips fx={o.effects} who={who} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function Election({ state, update }: { state: GameState; update: Update }) {
  const chance = reelectionChance(state);
  return (
    <div className="modal-back">
      <div className="modal pop-in" role="dialog" aria-modal="true">
        <div className="eyebrow">{formatDay(state.day)} · Election Day</div>
        <h2 className="headline">{Math.round(chance * 100)}% chance to win</h2>
        <p>
          Polls are open in {playerWard(state).name}. Your approval is {state.stats.approval.toFixed(0)}% and your war chest is $
          {Math.round(state.stats.funds).toLocaleString()}. The full campaign and election night arrive in a later update.
        </p>
        <button autoFocus className="btn primary big" onClick={() => update(resolveElection(state))}>
          Count the votes
        </button>
      </div>
    </div>
  );
}

function Meeting({ state, update, uids }: { state: GameState; update: Update; uids: number[] }) {
  const [votes, setVotes] = useState<Record<number, Vote>>({});
  const [after, setAfter] = useState<GameState | undefined>();
  const bills = uids.map((u) => state.bills.find((b) => b.uid === u)!);
  const ready = bills.every((b) => b.sponsor === 'player' || votes[b.uid]);

  if (after) return <Reveal before={state} after={after} uids={uids} onDone={() => update(after)} />;

  return (
    <div className="modal-back">
      <div className="modal wide pop-in" role="dialog" aria-modal="true">
        <div className="eyebrow">{formatDay(state.day)} · City Council, 7 pm</div>
        <h2>Tonight’s votes</h2>
        <div className="votes">
          {bills.map((b) => (
            <VoteRow key={b.uid} state={state} bill={b} vote={votes[b.uid]} setVote={(v) => {
              play('click');
              setVotes({ ...votes, [b.uid]: v });
            }} />
          ))}
        </div>
        <div className="modal-foot">
          <span className="muted">Your ward remembers every vote. Colleagues remember whether you stood with them.</span>
          <button className="btn primary big" disabled={!ready} onClick={() => {
            play('gavel');
            setAfter(castVotes(state, votes));
          }}>
            Cast votes
          </button>
        </div>
      </div>
    </div>
  );
}

function VoteRow({ state, bill, vote, setVote }: { state: GameState; bill: Bill; vote?: Vote; setVote: (v: Vote) => void }) {
  const def = billDef(bill.defId);
  const whip = whipCount(state, bill);
  const mine = bill.sponsor === 'player';
  const owe = bill.sponsor !== 'player' && bill.sponsor !== 'mayor' && (state.deals[bill.sponsor]?.iOwe ?? 0) > 0;
  const budget = bill.defId === 'city-budget' && state.budget;
  return (
    <div className="vote-row">
      <div className="vote-info">
        <div className="vote-title">
          <strong>{budget ? `FY${state.budget!.year + 1} city budget (${state.budget!.change >= 0 ? '+' : ''}${state.budget!.change}%)` : def.title}</strong>
          <WardViewTag v={wardView(state, bill.defId)} />
          {owe && <span className="tag gold">You promised {sponsorName(state, bill.sponsor)} a Yes</span>}
        </div>
        <div className="muted">{budget ? `${state.budget!.projects.length} project(s) for your ward are in it.` : def.line}</div>
        <div className="muted small">
          Sponsor: {sponsorName(state, bill.sponsor)}
          {!budget && ` · ${def.cost >= 0 ? `costs $${def.cost}k/yr` : `saves $${-def.cost}k/yr`}`}
        </div>
        <WhipBar rows={whip.rows} expected={whip.expectedYes} />
      </div>
      <div className="vote-buttons">
        {mine ? (
          <span className="tag gold">Your bill: you vote Yes</span>
        ) : (
          (['yes', 'no', 'abstain'] as Vote[]).map((v) => (
            <button key={v} className={`vote-btn v-${v} ${vote === v ? 'on' : ''}`} onClick={() => setVote(v)}>
              {v === 'yes' ? 'Yes' : v === 'no' ? 'No' : 'Abstain'}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

const SEAT_MS = 160;

/** Votes light up seat by seat, then the result is stamped (game-feel: one beat per vote). */
function Reveal({ before, after, uids, onDone }: { before: GameState; after: GameState; uids: number[]; onDone: () => void }) {
  const bills = uids.map((u) => after.bills.find((b) => b.uid === u)!);
  const reduce = document.documentElement.classList.contains('reduce-motion');
  const perBill = (before.members.length + 1) * SEAT_MS + 500;
  const [done, setDone] = useState(reduce);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (reduce) return;
    const timers = bills.map((b, i) =>
      setTimeout(() => {
        play('stamp');
        setTimeout(() => play(b.status === 'passed' ? 'pass' : 'fail'), 120);
      }, i * perBill + (before.members.length + 1) * SEAT_MS + 150),
    );
    timers.push(setTimeout(() => setDone(true), bills.length * perBill));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (done) btn.current?.focus();
  }, [done]);

  const order = ['you', ...before.members.map((m) => m.id)];
  const name = (id: string) => (id === 'you' ? 'You' : before.members.find((m) => m.id === id)!.name.split(' ')[1]);
  const news = after.inbox.find((m) => m.title === 'Council votes')?.body?.split('\n').filter((l) => !/PASSED|FAILED/.test(l)) ?? [];

  return (
    <div className="modal-back">
      <div className="modal wide">
        <div className="eyebrow">{formatDay(after.day)} · The votes are in</div>
        <h2>Results</h2>
        <div className="votes">
          {bills.map((b, bi) => (
            <div key={b.uid} className="reveal-row">
              <strong className="reveal-title">{b.defId === 'city-budget' ? 'City budget' : billDef(b.defId).title}</strong>
              <div className="reveal-seats">
                {order.map((id, si) => {
                  const v = b.result!.votes[id];
                  return (
                    <div key={id} className={`rseat ${v === 'yes' ? 'y' : v === 'no' ? 'n' : 'a'} ${id === 'you' ? 'me' : ''}`}
                      style={{ animationDelay: reduce ? '0ms' : `${bi * perBill + si * SEAT_MS}ms` }}>
                      <span>{v === 'yes' ? 'Yes' : v === 'no' ? 'No' : '—'}</span>
                      <small>{name(id)}</small>
                    </div>
                  );
                })}
              </div>
              <div className={`stamp ${b.status}`} style={{ animationDelay: reduce ? '0ms' : `${bi * perBill + order.length * SEAT_MS + 150}ms` }}>
                {b.status === 'passed' ? 'PASSED' : 'FAILED'} {b.result!.yes}–{b.result!.no}
              </div>
            </div>
          ))}
        </div>
        {done && news.length > 0 && <div className="reveal-news fade-in">{news.map((n, i) => <p key={i}>{n}</p>)}</div>}
        <div className="modal-foot">
          <span className="muted">
            {done ? (
              <>
                Ward approval {before.stats.approval.toFixed(0)}% → <b className={after.stats.approval >= before.stats.approval ? 'good-text' : 'bad-text'}>{after.stats.approval.toFixed(0)}%</b>. Colleagues took note.
              </>
            ) : 'Counting…'}
          </span>
          <button ref={btn} className="btn primary big" onClick={onDone}>{done ? 'Continue' : 'Skip'}</button>
        </div>
      </div>
    </div>
  );
}
