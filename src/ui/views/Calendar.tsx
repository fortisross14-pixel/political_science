// The calendar: the month on the left, one day on the right with its morning, afternoon and evening.
// Everything that takes your time is booked here.
import { useState } from 'react';
import { ACTIONS, actionDef, lengthLabel } from '../../data/actions';
import { dayOf, formatDay, isMeetingDay, MONTH_NAMES, PARTS, slotDay, slotOf, weekday, ymd } from '../../engine/calendar';
import { canDeclare, districtName } from '../../engine/campaign';
import { districtApproval, fundsLabel, placeOf } from '../../engine/core';
import { meetTargets } from '../../engine/lobby';
import { actionEndDay, booked, bookingAt, LOBBY, slotBlock } from '../../engine/schedule';
import { actionError, cancelAction, memberLabel, pendingProposals, proposalTitle, scheduleAction, whip } from '../../engine/sim';
import type { ActionDef, GameState, ScheduledAction } from '../../engine/types';
import { leverDef } from '../../world/levers';
import { bodyName, cap, placeWord, unitName } from '../../world/places';
import { play } from '../audio';
import type { Update } from '../Game';
import { CalendarDays, ChevronLeft, ChevronRight, ListChecks, Sparkles, Wand2 } from 'lucide-react';
import { PageTabs, usePageTab } from '../kit';
import { lightest, PLAY_OF_DEF, PlayWindow } from '../PlayWindow';
import { clearWeek, MANDATE_CAPS, mandateError, planWeek, plansFor, recommendPlan, WEEK_PLANS, type MandateLevel, type PlanResult } from '../../engine/delegate';

const GROUP_ORDER = ['Campaign', 'Your district', 'The city', 'Council', 'People', 'Yourself'] as const;

/** Who or what a booking is about, in a few words. */
function about(state: GameState, a: ScheduledAction): string {
  const m = a.memberId ? state.members.find((x) => x.id === a.memberId) : undefined;
  const p = a.uid !== undefined ? state.proposals.find((x) => x.uid === a.uid) : undefined;
  if (a.defId === 'lobby' && m) return `${m.name}, ${a.against ? 'against' : 'for'} ${p ? leverDef(p.leverId).name.toLowerCase() : 'a vote'}${a.spend ? `, with ${fundsLabel(state, a.spend)}` : ''}`;
  if (m) return m.name;
  if (a.districtId) return districtName(state, a.districtId);
  if (a.targetId) return meetTargets(state).find((t) => t.id === a.targetId)?.label ?? '';
  if (a.leverId) return leverDef(a.leverId).name;
  return '';
}

export function CalendarView({ state, update }: { state: GameState; update: Update }) {
  const place = placeOf(state);
  const now = ymd(state.day);
  const [cursor, setCursor] = useState({ y: now.y, m: now.m });
  const [picked, setPicked] = useState<number>();
  /** The day shown on the right: the one you clicked, or tomorrow, the first you can still plan. */
  const selDay = picked !== undefined && picked >= state.day ? picked : state.day + 1;
  /** The slot being filled, while the add panel is open. */
  const [adding, setAdding] = useState<number>();
  const [planned, setPlanned] = useState<{ title: string; r: PlanResult }>();
  const [tab, setTab] = usePageTab<'month' | 'plan' | 'booked'>('calendar', 'month');
  const apply = (title: string, r: PlanResult) => {
    play('click');
    setPlanned({ title, r });
    if (r.state !== state) update(r.state);
  };
  const first = dayOf(cursor.y, cursor.m, 1);
  const days = dayOf(cursor.m === 11 ? cursor.y + 1 : cursor.y, (cursor.m + 1) % 12, 1) - first;
  const lead = (weekday(first) + 6) % 7;
  const cells: (number | undefined)[] = [...Array<undefined>(lead).fill(undefined), ...Array.from({ length: days }, (_, i) => first + i)];
  const shift = (d: number) => {
    const m = cursor.m + d;
    setCursor({ y: cursor.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 });
  };
  const pol = state.politics;
  const electionDay = state.race?.electionDay ?? state.term.electionDay;
  const mine = booked(state);
  const committed = mine.reduce((s, a) => s + Math.max(0, actionDef(a.defId).energy), 0);
  const body = cap(bodyName(place));
  const pick = (d: number) => {
    setPicked(d);
    setAdding(undefined);
    const t = ymd(d);
    if (t.y !== cursor.y || t.m !== cursor.m) setCursor({ y: t.y, m: t.m });
  };
  const fixed = (d: number): { text: string; cls: string }[] => {
    const votes = state.proposals.filter((p) => p.voteDay === d && p.status === 'pending');
    const out: { text: string; cls: string }[] = [];
    if (d === electionDay) out.push({ text: 'Election Day', cls: 'ev-election' });
    if (d === state.race?.debateDay) out.push({ text: 'Debate', cls: 'ev-election' });
    if (d === pol.removalDay) out.push({ text: 'Removal hearing', cls: 'ev-election' });
    if (d === pol.recallDay) out.push({ text: 'Recall vote', cls: 'ev-election' });
    if (isMeetingDay(d)) out.push({ text: `${body} meets${votes.length ? ` · ${votes.length} vote${votes.length > 1 ? 's' : ''}` : ''}`, cls: 'ev-meeting' });
    return out;
  };

  return (
    <>
    <PageTabs label="Calendar" value={tab} onChange={setTab} tabs={[
      { id: 'month', name: 'Month', icon: CalendarDays },
      { id: 'plan', name: 'Plan the week', icon: Wand2 },
      { id: 'booked', name: 'Booked', icon: ListChecks, count: mine.length || undefined },
    ]} />
    {tab === 'plan' && (
      <div className="tab-body" key="plan">
        <section className="panel">
          <div className="week-plans" aria-label="Plan the week for me">
            <h2>Plan the next 7 days</h2>
            <div className="plan-cards">
              {WEEK_PLANS.filter((p) => plansFor(state).includes(p.id)).map((p) => (
                <button key={p.id} className="plan-card" onClick={() => apply(p.name, planWeek(state, p.id))}>
                  <Sparkles size={18} aria-hidden="true" />
                  <b>{p.name}</b>
                  <span className="muted small">{p.line}</span>
                </button>
              ))}
            </div>
            <button className="btn small ghost" title="Cancel what you booked for the coming week that has not started; what it cost comes back" onClick={() => apply('Week cleared', clearWeek(state))}>Clear the week</button>
            {planned && (
              <p className="small week-result" role="status">
                <b>{planned.title}:</b> {planned.r.booked.length ? planned.r.booked.join(', ') : 'nothing booked'}.
                {planned.r.skipped.length > 0 && <span className="muted"> Left out: {planned.r.skipped.join('; ')}.</span>}
              </p>
            )}
          </div>
        </section>
        <section className="panel"><Mandate state={state} update={update} /></section>
      </div>
    )}
    {tab === 'booked' && (
      <section className="panel tab-body" key="booked">
        <h2>Booked ahead</h2>
        {!mine.length && <p className="muted small">Nothing yet. You rest in the slots you keep free.</p>}
        {mine.map((a) => (
          <button key={a.slot} className="booked-row" onClick={() => { pick(slotDay(a.slot)); setTab('month'); }}>
            <strong>{actionDef(a.defId).name}</strong>
            <span className="muted small">{formatDay(slotDay(a.slot), false)}{a.slots < 3 ? `, ${PARTS[a.slot % 3]!.toLowerCase()}` : a.slots > 3 ? ` to ${formatDay(actionEndDay(a), false)}` : ''}</span>
          </button>
        ))}
      </section>
    )}
    {tab === 'month' && (
    <div className="cal-layout tab-body" key="month">
      <div className="calendar">
        <div className="cal-head">
          <button className="btn ghost" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={18} aria-hidden="true" /></button>
          <h2>{MONTH_NAMES[cursor.m]} {cursor.y}</h2>
          <button className="btn ghost" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={18} aria-hidden="true" /></button>
          <button className="btn ghost" onClick={() => { setCursor({ y: now.y, m: now.m }); pick(state.day + 1); }}>Today</button>
          <span className="muted small cal-energy">Energy {state.stats.energy.toFixed(0)}{committed > 0 && ` · ${committed} promised to what is booked`}</span>
        </div>
        <div className="cal-grid">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="cal-dow">{d}</div>)}
          {cells.map((d, i) => {
            if (d === undefined) return <div key={i} className="cal-cell empty" />;
            // One chip per booking that touches the day, in slot order.
            const acts = [...new Set([0, 1, 2].map((p) => bookingAt(state, slotOf(d, p))).filter(Boolean))] as ScheduledAction[];
            const staff = state.schedule.filter((a) => a.background && actionEndDay(a) === d);
            return (
              <button key={i} className={`cal-cell ${d === state.day ? 'today' : ''} ${d < state.day ? 'was' : ''} ${d === selDay ? 'picked' : ''}`} onClick={() => pick(d)} disabled={d < state.day}>
                <div className="cal-num">{ymd(d).d}</div>
                {fixed(d).map((f) => <div key={f.text} className={`ev ${f.cls}`}>{f.text}</div>)}
                {acts.map((a) => <div key={a.slot} className="ev ev-action">{a.slots < 3 && <span className="ev-part">{PARTS[a.slot % 3]![0]}</span>}{actionDef(a.defId).name}</div>)}
                {staff.map((a) => <div key={`s${a.slot}`} className="ev ev-bill">Bill drafted</div>)}
              </button>
            );
          })}
        </div>

      </div>

      <aside className="panel day-panel">
        {adding !== undefined ? (
          <AddPanel state={state} update={update} slot={adding} onClose={() => setAdding(undefined)} />
        ) : (
          <>
            <div className="eyebrow">{selDay === state.day ? 'Today' : selDay === state.day + 1 ? 'Tomorrow' : `In ${selDay - state.day} days`}</div>
            <h2>{formatDay(selDay)}</h2>
            {fixed(selDay).map((f) => <div key={f.text} className={`ev day-fixed ${f.cls}`}>{f.text}</div>)}
            {state.proposals.filter((p) => p.voteDay === selDay && p.status === 'pending').map((p) => (
              <div key={p.uid} className="day-vote small">
                <span>{proposalTitle(p)}</span>
                <span className="muted">{whip(state, p).expectedYes.toFixed(1)} yes expected</span>
              </div>
            ))}
            <div className="day-slots">
              {PARTS.map((part, pi) => {
                const slot = slotOf(selDay, pi);
                const a = bookingAt(state, slot);
                const block = slotBlock(state, slot);
                const past = selDay <= state.day;
                if (a) {
                  const def = actionDef(a.defId);
                  const total = Math.ceil(a.slots / 3);
                  const canCancel = slotDay(a.slot) > state.day;
                  return (
                    <div key={part} className="day-slot booked">
                      <span className="day-part">{part}</span>
                      <div className="day-what">
                        <strong>{def.name}</strong>
                        <span className="muted small">{about(state, a)}{a.slots >= 3 && `${about(state, a) ? ' · ' : ''}${total > 1 ? `day ${selDay - slotDay(a.slot) + 1} of ${total}` : 'all day'}`}</span>
                        {block && <span className="small">{block} this evening: you break for it.</span>}
                      </div>
                      {canCancel && <button className="btn small ghost" title="Cancel it and get back what it cost" onClick={() => { play('click'); update(cancelAction(state, state.schedule.indexOf(a))); }}>Cancel</button>}
                    </div>
                  );
                }
                if (block) return <div key={part} className="day-slot blocked"><span className="day-part">{part}</span><div className="day-what"><strong>{block}</strong></div></div>;
                if (past) return <div key={part} className="day-slot gone"><span className="day-part">{part}</span><div className="day-what muted small">{selDay === state.day ? 'Today is under way. Plan from tomorrow.' : ''}</div></div>;
                return (
                  <button key={part} className="day-slot free" onClick={() => { play('click'); setAdding(slot); }}>
                    <span className="day-part">{part}</span>
                    <div className="day-what"><span className="day-add">Add something</span></div>
                  </button>
                );
              })}
            </div>
            {state.schedule.filter((a) => a.background && actionEndDay(a) === selDay).map((a) => (
              <p key={a.slot} className="small">Your staff finishes drafting the change to {leverDef(a.leverId!).name.toLowerCase()}. It goes on the agenda.</p>
            ))}
          </>
        )}
      </aside>
    </div>
    )}
    </>
  );
}

/** Choose what goes in a slot, then who or what it is about. */
function AddPanel({ state, update, slot, onClose }: { state: GameState; update: Update; slot: number; onClose: () => void }) {
  const place = placeOf(state);
  const open = pendingProposals(state);
  const districts = state.race?.districts ?? place.districts.map((d) => d.id);
  const meets = meetTargets(state);
  const [defId, setDefId] = useState<string>();
  const [memberId, setMemberId] = useState(state.members[0]!.id);
  const [uid, setUid] = useState<number | undefined>(open[0]?.uid);
  const [districtId, setDistrictId] = useState(districts.includes(state.player.districtId) ? state.player.districtId : districts[0]!);
  const [targetId, setTargetId] = useState(meets[0]?.id);
  const [against, setAgainst] = useState(false);
  const [spend, setSpend] = useState(false);
  const groupName = (g: string) => (g === 'Council' ? cap(bodyName(place)) : g === 'The city' ? `The ${placeWord(place).toLowerCase()}` : g === 'Your district' ? `Your ${unitName(place)}` : g);

  const visible = (a: ActionDef) => {
    if (a.id === 'sponsor' || a.id === 'attack-ad') return false;
    if (a.seat !== 'any' && a.seat !== state.seat) return false;
    if (a.campaign) return !!state.race;
    if (a.special === 'declare') return canDeclare(state);
    return true;
  };
  const errorOf = (a: ActionDef) =>
    (PLAY_OF_DEF[a.id] ? actionError(state, a.id, slot, lightest(state, PLAY_OF_DEF[a.id]!)) : actionError(state, a.id, slot)) ?? (a.target === 'memberProposal' && !open.length ? 'Nothing on the agenda' : a.target === 'meet' && !meets.length ? 'Nobody to meet' : undefined);
  const book = (a: ActionDef) => {
    const next = scheduleAction(state, a.id, {
      memberId: a.target === 'member' || a.target === 'memberProposal' ? memberId : undefined,
      uid: a.target === 'memberProposal' ? uid : undefined,
      districtId: a.target === 'district' ? districtId : undefined,
      targetId: a.target === 'meet' ? targetId : undefined,
      against: a.id === 'lobby' && against ? true : undefined,
      spend: a.id === 'lobby' && spend ? LOBBY.spend : undefined,
    }, slot);
    if (next === state) return;
    play('click');
    update(next);
    onClose();
  };
  const chips = (a: ActionDef) => (
    <span className="chips">
      {a.energy > 0 && <span className="chip down">Energy −{a.energy}</span>}
      {a.energy < 0 && <span className="chip up">Energy +{-a.energy}</span>}
      {a.pc > 0 && <span className="chip down">Capital −{a.pc}</span>}
      {a.funds > 0 && <span className="chip down">−{fundsLabel(state, a.funds)}</span>}
    </span>
  );
  const when = `${formatDay(slotDay(slot), false)}, ${PARTS[slot % 3]!.toLowerCase()}`;

  const def = defId ? actionDef(defId) : undefined;
  if (def && PLAY_OF_DEF[def.id]) return <PlayWindow state={state} update={update} kind={PLAY_OF_DEF[def.id]!} slot={slot} onClose={onClose} />;
  if (def) {
    const p = open.find((x) => x.uid === uid);
    const row = p ? whip(state, p).rows.find((r) => r.member.id === memberId) : undefined;
    const short = spend && state.stats.funds < LOBBY.spend;
    return (
      <>
        <div className="eyebrow"><button className="link" onClick={() => setDefId(undefined)}>Back</button> · {when}</div>
        <h2>{def.name}</h2>
        <p className="muted small">{def.line}</p>
        {chips(def)}
        {def.target === 'district' && (
          <label className="field"><span>Where</span>
            <select value={districtId} onChange={(e) => setDistrictId(e.target.value)}>
              {districts.map((id) => (
                <option key={id} value={id}>{districtName(state, id)} · {state.race ? `known ${Math.round(state.opinion[id]!.rec * 100)}%` : `approval ${districtApproval(state, id).toFixed(0)}%`}</option>
              ))}
            </select>
          </label>
        )}
        {(def.target === 'member' || def.target === 'memberProposal') && (
          <label className="field"><span>Who</span>
            <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              {state.members.map((m) => <option key={m.id} value={m.id}>{memberLabel(state, m)} · {m.rel > 0 ? '+' : ''}{Math.round(m.rel)} with you</option>)}
            </select>
          </label>
        )}
        {def.target === 'memberProposal' && (
          <>
            <label className="field"><span>On which vote</span>
              <select value={uid} onChange={(e) => setUid(Number(e.target.value))}>
                {open.map((x) => <option key={x.uid} value={x.uid}>{proposalTitle(x)} · {formatDay(x.voteDay, false)}</option>)}
              </select>
            </label>
            <div className="field"><span>Push them toward</span>
              <div className="seg">
                <button className={!against ? 'on' : ''} onClick={() => setAgainst(false)}>A Yes</button>
                <button className={against ? 'on' : ''} onClick={() => setAgainst(true)}>A No</button>
              </div>
            </div>
            <label className="settings-row check">
              <input type="checkbox" checked={spend} onChange={(e) => setSpend(e.target.checked)} />
              <span>Put {fundsLabel(state, LOBBY.spend)} from your war chest behind it: a much louder case</span>
            </label>
            {row && <p className="small">Right now they are {Math.round(row.p * 100)}% likely to vote Yes.{p && p.voteDay < slotDay(slot) ? ' The vote is before this slot: pick an earlier one.' : ''}</p>}
          </>
        )}
        {def.target === 'meet' && (
          <label className="field"><span>With</span>
            <select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
              {(['lobby', 'group', 'district'] as const).map((kind) => {
                const list = meets.filter((t) => t.kind === kind);
                if (!list.length) return null;
                return (
                  <optgroup key={kind} label={kind === 'lobby' ? 'Interest groups' : kind === 'group' ? 'Voters' : `${cap(unitName(place))}s`}>
                    {list.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </optgroup>
                );
              })}
            </select>
            {targetId && <small className="muted">{meets.find((t) => t.id === targetId)?.line}</small>}
          </label>
        )}
        <div className="row-gap day-book">
          <button className="btn primary" autoFocus disabled={!!errorOf(def) || short} title={errorOf(def)} onClick={() => book(def)}>{errorOf(def) ?? (short ? 'Not enough money' : `Book it for ${when}`)}</button>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="eyebrow"><button className="link" onClick={onClose}>Back</button> · Add to your calendar</div>
      <h2>{when}</h2>
      {GROUP_ORDER.map((g) => {
        const items = ACTIONS.filter((a) => a.group === g && visible(a));
        if (!items.length) return null;
        return (
          <section key={g}>
            <h3>{groupName(g)}</h3>
            {items.map((a) => {
              const err = errorOf(a);
              return (
                <button key={a.id} className="pick-action" disabled={!!err} title={err ?? a.line} onClick={() => (a.target || PLAY_OF_DEF[a.id] ? setDefId(a.id) : book(a))}>
                  <span className="pick-top"><strong>{a.name}</strong><span className="muted small">{err ?? lengthLabel(a.slots)}</span></span>
                  <span className="muted small">{a.line}</span>
                  {PLAY_OF_DEF[a.id] ? <span className="muted small">You design it: the price depends on your choices.</span> : chips(a)}
                </button>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

/** F02: what your staff may do with your week without asking. */
function Mandate({ state, update }: { state: GameState; update: Update }) {
  const m = state.mandate ?? { level: 'off' as MandateLevel, cap: MANDATE_CAPS[1] };
  const rec = recommendPlan(state);
  const recName = WEEK_PLANS.find((p) => p.id === rec.plan)!.name;
  const noAct = mandateError(state);
  const set = (p: Partial<typeof m>) => update({ ...state, mandate: { ...m, ...p } });
  return (
    <div className="mandate">
      <span className="small muted">Your staff:</span>
      <div className="seg small-seg">
        <button className={m.level === 'off' ? 'on' : ''} onClick={() => set({ level: 'off' })} title="Your staff do nothing with your week unless you ask">Off</button>
        <button className={m.level === 'recommend' ? 'on' : ''} onClick={() => set({ level: 'recommend' })}>Recommend</button>
        <button className={m.level === 'act' ? 'on' : ''} disabled={!!noAct} title={noAct ?? 'Each Monday, if the coming week is empty, your chief of staff books what they recommend'} onClick={() => set({ level: 'act' })}>Book my week</button>
      </div>
      {m.level === 'act' && (
        <span className="small">
          spending at most{' '}
          {MANDATE_CAPS.map((c) => (
            <button key={c} className={`link ${m.cap === c ? 'on-link' : ''}`} onClick={() => set({ cap: c })}>{c ? fundsLabel(state, c) : 'nothing'}</button>
          )).reduce<React.ReactNode[]>((a, b, i) => (i ? [...a, ' · ', b] : [b]), [])}{' '}a week
        </span>
      )}
      {m.level !== 'off' && (
        <p className="small muted">
          They recommend <button className="link" onClick={() => update(planWeek(state, rec.plan).state)}>{recName.toLowerCase()}</button>: {rec.why}. They never vote, sign, decree, hire or spend past the limit for you.
        </p>
      )}
    </div>
  );
}
