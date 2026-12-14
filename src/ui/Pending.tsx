// Whatever stopped the clock: a council meeting, a change on your desk, an event, a notice, an election.
import { answerWorks, worksText } from '../engine/works';
import { answerCrisis, crisisText } from '../engine/wars';
import { useEffect, useRef, useState } from 'react';
import { eventDef } from '../data/events';
import { formatDay } from '../engine/calendar';
import { answerOpening, chooseDebate, DEBATE_OPTIONS } from '../engine/campaign';
import { electorate, fundsLabel, placeOf } from '../engine/core';
import { castVotes, chooseEventOption, eventForecast, dismissNotice, eventText, proposalTitle, signOrVeto, sponsorName, whip } from '../engine/sim';
import type { GameState, Proposal, Vote } from '../engine/types';
import { GROUP_IDS } from '../world/groups';
import { leverDef } from '../world/levers';
import { chamber, support } from '../world/politics';
import { cap, isState, placeDef, theBody, unitName } from '../world/places';
import { play } from './audio';
import { FxChips, pct, ViewTag, WhipBar } from './bits';
import type { Update } from './Game';
import { answerOffer, offerText, relWord } from '../engine/lobby';
import { forecastChange } from '../engine/impact';
import { ArrowStrip } from './DistrictArrows';
import { NightModal } from './Night';

export function PendingModal({ state, update }: { state: GameState; update: Update }) {
  const p = state.pending!;
  const place = placeOf(state);
  switch (p.kind) {
    case 'meeting': return <Meeting state={state} update={update} uids={p.uids} />;
    case 'sign': return <Sign state={state} update={update} uid={p.uid} />;
    case 'night': return <NightModal state={state} update={update} />;
    case 'event': {
      const ev = eventDef(p.eventId);
      const who = state.members.find((m) => m.id === p.memberId)?.name;
      return (
        <Choice state={state} eyebrow={eventText(state, ev.title, p)} headline={eventText(state, ev.headline, p)} line={eventText(state, ev.line, p)}
          options={ev.options.map((o, i) => ({ label: eventText(state, o.label, p), line: eventText(state, o.line, p), extra: <><FxChips fx={o.fx} who={who} group={p.group} pop={state.city.pop} funds={(u) => fundsLabel(state, u)} /><ArrowStrip state={state} f={eventForecast(state, i)} /></> }))}
          onPick={(i) => update(chooseEventOption(state, i))} />
      );
    }
    case 'opening': {
      const retires = state.career.mayorRetires;
      const up = placeDef(state.career.target || state.placeId);
      return (
        <Choice state={state} eyebrow={`The race for ${up.title.toLowerCase()}${up.id !== place.id ? ` of ${up.name}` : ''} · November ${state.career.mayorYear}`}
          headline={retires ? `${up.mayor.name} won’t run again` : `${up.mayor.name} wants another term`}
          line={retires ? 'The seat is open. Others are already calling donors. If you run and lose, you keep the job you have.' : 'Beating an incumbent is hard: everyone knows them. If you run and lose, you keep the job you have.'}
          options={[{ label: `Run for ${up.title.toLowerCase()}`, line: up.id !== place.id ? `A ${up.level === 'nation' ? 'national' : 'statewide'} campaign, while you still ${state.seat === 'mayor' ? 'run' : 'serve'} ${place.name}.` : 'Campaign until November while still doing your job.' }, { label: 'Not this time', line: 'Stay where you are. You can still file until 1 June.' }]}
          onPick={(i) => update(answerOpening(state, i === 0))} />
      );
    }
    case 'debate':
      return <Choice state={state} eyebrow="The debate" headline="Ninety minutes, live" line="Every candidate on one stage. How do you play it?" options={DEBATE_OPTIONS} onPick={(i) => update(chooseDebate(state, i))} />;
    case 'offer': {
      const o = (state.offers ?? []).find((x) => x.id === p.offerId);
      if (!o) return <Choice state={state} eyebrow="Interest groups" headline="They changed their minds" line="The offer is no longer on the table." options={[{ label: 'Carry on', line: '' }]} onPick={() => update(answerOffer(state, false))} />;
      const t = offerText(state, o);
      return (
        <Choice state={state} eyebrow={`${t.name} · ${relWord(t.rel).toLowerCase()} toward you`}
          headline={o.block ? '“Make sure this does not pass.”' : `“${cap(t.ask)}. Can you get it done?”`}
          line={`${t.line} They want it ${o.block ? 'still stopped' : 'in force'} by ${t.by} (${t.change}). ${t.people}% of people support the change itself. They will never know how you did it, or what you spent: only whether it happened.`}
          options={[
            { label: 'Take the deal', line: `${t.funds} for your war chest and ${t.pc} political capital, today. Deliver and they stand with you at the next election. Fail and they tell everyone.`, extra: <div className="chips"><span className="chip up">War chest +{t.funds}</span><span className="chip up">Political capital +{t.pc}</span><span className="chip down">A promise due {t.by}</span></div> },
            { label: 'Decline', line: 'No money, no promise. They leave a little cooler.' },
          ]}
          onPick={(i) => update(answerOffer(state, i === 0))} />
      );
    }
    case 'crisis': {
      const c = crisisText(state, p.crisisId);
      return <Choice state={state} eyebrow="A crisis abroad · only you can answer it" headline={c.def.headline} line={c.def.line} options={c.options} onPick={(i) => update(answerCrisis(state, i))} />;
    }
    case 'works': {
      const t = worksText(state, p.workId, p.problem);
      return <Choice state={state} eyebrow={`Trouble on a project · ${t.name}`} headline={t.headline} line={t.line} options={t.options} onPick={(i) => update(answerWorks(state, i))} />;
    }
    case 'notice':
      return (
        <div className="modal-back">
          <div className="modal pop-in" role="dialog" aria-modal="true">
            <div className="eyebrow">{formatDay(state.day)} · {p.eyebrow}</div>
            <h2 className={`headline ${p.tone === 'bad' ? 'bad-text' : p.tone === 'good' ? 'good-text' : ''}`}>{p.headline}</h2>
            <p className="lead">{p.line}</p>
            <button autoFocus className="btn primary big" onClick={() => update(dismissNotice(state))}>Continue</button>
          </div>
        </div>
      );
  }
}

function Choice({ state, eyebrow, headline, line, options, onPick }: {
  state: GameState; eyebrow: string; headline: string; line: string;
  options: { label: string; line: string; extra?: React.ReactNode }[]; onPick: (i: number) => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const [picked, setPicked] = useState<number>();
  // The tick lands in the box before the memo leaves the desk.
  const pick = (i: number) => {
    if (picked !== undefined) return;
    play('click');
    if (document.documentElement.classList.contains('reduce-motion')) return onPick(i);
    setPicked(i);
    setTimeout(() => { setPicked(undefined); onPick(i); }, 260);
  };
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= options.length) pick(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="modal-back">
      <div className="modal pop-in" role="dialog" aria-modal="true">
        <div className="memo-head">
          <span>Memorandum for {state.player.name}</span>
          <span>{formatDay(state.day)}</span>
        </div>
        <div className="memo-re"><span className="memo-tag">Decision</span> {eyebrow}</div>
        <h2 className="headline">{headline}</h2>
        <p>{line}</p>
        <div className={`options ${picked !== undefined ? 'decided' : ''}`}>
          {options.map((o, i) => (
            <button key={i} ref={i === 0 ? first : undefined} className={`option ${picked === i ? 'picked' : ''}`} onClick={() => pick(i)}>
              <div className="option-top"><strong>{o.label}</strong><kbd>{i + 1}</kbd></div>
              <span>{o.line}</span>
              {o.extra}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** People's support and the outlook line for a proposal, as the meeting shows it. */
function viewsOf(state: GameState, p: Proposal) {
  const sup = support(placeOf(state), state.city, p.leverId, p.to);
  const sh = electorate(state);
  const view = GROUP_IDS.reduce((a, g) => a + sh[g] * sup.views[g], 0);
  const share = GROUP_IDS.reduce((a, g) => a + sh[g] * sup.byGroup[g], 0);
  return { view, share };
}

function Sign({ state, update, uid }: { state: GameState; update: Update; uid: number }) {
  const p = state.proposals.find((x) => x.uid === uid)!;
  const { share } = viewsOf(state, p);
  const yes = p.result?.yes ?? 0;
  const need = chamber(state).twoThirds;
  const l = leverDef(p.leverId);
  return (
    <Choice state={state} eyebrow="On your desk" headline={proposalTitle(p)}
      line={`${sponsorName(state, p.sponsor)} got it through ${theBody(placeOf(state))} ${yes}–${p.result?.no ?? 0}. ${pct(share)} of ${placeOf(state).name} is in favor. ${l.options[p.to]!.note ?? l.hint ?? ''}`}
      options={[
        { label: 'Sign it', line: 'It takes effect. The sponsor will remember.' },
        { label: 'Veto', line: yes >= need ? `They have ${yes} votes: enough to override you.` : `It dies: an override needs ${need} votes and they have ${yes}. They will resent it.` },
      ]}
      onPick={(i) => update(signOrVeto(state, i === 0))} />
  );
}

function Meeting({ state, update, uids }: { state: GameState; update: Update; uids: number[] }) {
  const [votes, setVotes] = useState<Record<number, Vote>>({});
  const [after, setAfter] = useState<GameState | undefined>();
  const council = state.seat === 'council';
  const props = uids.map((u) => state.proposals.find((p) => p.uid === u)!);
  const ready = !council || props.every((p) => p.sponsor === 'player' || votes[p.uid]);
  if (after) return <Reveal before={state} after={after} uids={uids} onDone={() => update(after)} />;
  return (
    <div className="modal-back">
      <div className="modal wide pop-in" role="dialog" aria-modal="true">
        <div className="eyebrow">{formatDay(state.day)} · {isState(placeOf(state)) ? `${cap(theBody(placeOf(state)))} in session` : 'Council meeting, 7 pm'}</div>
        <h2>{council ? 'Tonight’s votes' : 'Your proposal comes to a vote'}</h2>
        <div className="votes">
          {props.map((p) => <VoteRow key={p.uid} state={state} p={p} vote={votes[p.uid]} setVote={(v) => { play('click'); setVotes({ ...votes, [p.uid]: v }); }} />)}
        </div>
        <div className="modal-foot">
          <span className="muted">{council ? `Your ${unitName(placeOf(state))} judges every vote. Colleagues remember whether you stood with them.` : 'You don’t vote. The members decide; a majority passes it.'}</span>
          <button autoFocus={!council} className="btn primary big" disabled={!ready} onClick={() => { play('gavel'); setAfter(castVotes(state, votes)); }}>
            {council ? 'Cast votes' : 'Watch the vote'}
          </button>
        </div>
      </div>
    </div>
  );
}

function VoteRow({ state, p, vote, setVote }: { state: GameState; p: Proposal; vote?: Vote; setVote: (v: Vote) => void }) {
  const l = leverDef(p.leverId);
  const w = whip(state, p);
  const { view, share } = viewsOf(state, p);
  const council = state.seat === 'council';
  const mine = p.sponsor === 'player';
  const deal = council ? state.deals[p.sponsor] : undefined;
  const owe = !!deal && deal.iOwe > 0 && (!deal.theirs || deal.theirs.leverId === p.leverId);
  // Arrows: what voting yes (or no) does to you, district by district, if it passes.
  const yesF = forecastChange(state, p.leverId, p.to, council ? (vote === 'no' ? -0.35 : 0.5) : 0.8);
  return (
    <div className="vote-row">
      <div className="vote-info">
        <div className="vote-title">
          <strong>{proposalTitle(p)}</strong>
          <ViewTag v={view} who={council ? `Your ${unitName(placeOf(state))}` : placeOf(state).name} />
          {owe && <span className="tag gold">You promised {sponsorName(state, p.sponsor)} a Yes</span>}
        </div>
        <div className="muted small">{l.options[p.to]!.note ?? l.hint ?? l.line}</div>
        <div className="muted small">Proposed by {sponsorName(state, p.sponsor)} · {pct(share)} of {council ? `your ${unitName(placeOf(state))}` : 'the people'} in favor</div>
        <WhipBar rows={w.rows} expected={w.expectedYes} you={council} total={w.total} need={w.majority} />
        <div className="small vote-arrows"><span className="muted">{council ? (vote === 'no' ? 'If you vote no:' : 'If you vote yes:') : 'If it passes:'}</span> <ArrowStrip state={state} f={yesF} /></div>
      </div>
      <div className="vote-buttons">
        {!council ? <span className="tag gold">Your proposal</span> : mine ? <span className="tag gold">Yours: you vote Yes</span> : (
          (['yes', 'no', 'abstain'] as Vote[]).map((v) => (
            <button key={v} className={`vote-btn v-${v} ${vote === v ? 'on' : ''}`} onClick={() => setVote(v)}>{v === 'yes' ? 'Yes' : v === 'no' ? 'No' : 'Abstain'}</button>
          ))
        )}
      </div>
    </div>
  );
}

const SEAT_MS = 160;

/** Votes light up seat by seat, then the result is stamped. */
function Reveal({ before, after, uids, onDone }: { before: GameState; after: GameState; uids: number[]; onDone: () => void }) {
  const props = uids.map((u) => after.proposals.find((p) => p.uid === u)!).filter((p) => p.result);
  const reduce = document.documentElement.classList.contains('reduce-motion');
  const order = [...(before.seat === 'council' ? ['you'] : []), ...before.members.map((m) => m.id)];
  const perBill = order.length * SEAT_MS + 500;
  const [done, setDone] = useState(reduce || !props.length);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (reduce) return;
    const timers = props.map((p, i) => setTimeout(() => {
      play('stamp');
      setTimeout(() => play(p.result!.yes > p.result!.no ? 'pass' : 'fail'), 120);
    }, i * perBill + order.length * SEAT_MS + 150));
    timers.push(setTimeout(() => setDone(true), props.length * perBill));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (done) btn.current?.focus();
  }, [done]);
  const name = (id: string) => (id === 'you' ? 'You' : before.members.find((m) => m.id === id)!.name.split(' ').pop());
  const seatsOf = (id: string) => before.members.find((m) => m.id === id)?.seats ?? 1;
  const news = after.inbox.find((m) => m.title === 'The votes')?.body?.split('\n').filter((l) => !/PASSED|FAILED/.test(l)) ?? [];
  return (
    <div className="modal-back">
      <div className="modal wide" role="dialog" aria-modal="true">
        <div className="eyebrow">{formatDay(after.day)} · The votes are in</div>
        <h2>Results</h2>
        <div className="votes">
          {props.map((p, bi) => {
            const passed = p.result!.yes > p.result!.no;
            return (
              <div key={p.uid} className="reveal-row">
                <strong className="reveal-title">{proposalTitle(p)}</strong>
                <div className="reveal-seats">
                  {order.map((id, si) => {
                    const v = p.result!.votes[id];
                    return (
                      <div key={id} className={`rseat ${v === 'yes' ? 'y' : v === 'no' ? 'n' : 'a'} ${id === 'you' ? 'me' : ''}`} style={{ animationDelay: reduce ? '0ms' : `${bi * perBill + si * SEAT_MS}ms` }}>
                        <span>{v === 'yes' ? 'Yes' : v === 'no' ? 'No' : '—'}</span>
                        <small>{name(id)}{seatsOf(id) > 1 ? ` · ${seatsOf(id)}` : ''}</small>
                      </div>
                    );
                  })}
                </div>
                <div className={`stamp ${passed ? 'passed' : 'failed'}`} style={{ animationDelay: reduce ? '0ms' : `${bi * perBill + order.length * SEAT_MS + 150}ms` }}>
                  {passed ? 'PASSED' : 'FAILED'} {p.result!.yes}–{p.result!.no}
                </div>
              </div>
            );
          })}
        </div>
        {done && news.length > 0 && <div className="reveal-news fade-in">{news.map((n, i) => <p key={i}>{n}</p>)}</div>}
        <div className="modal-foot">
          <span className="muted">
            {done ? <>Approval {before.stats.approval.toFixed(0)}% → <b className={after.stats.approval >= before.stats.approval ? 'good-text' : 'bad-text'}>{after.stats.approval.toFixed(0)}%</b></> : 'Counting…'}
          </span>
          <button ref={btn} className="btn primary big" onClick={onDone}>{done ? 'Continue' : 'Skip'}</button>
        </div>
      </div>
    </div>
  );
}
