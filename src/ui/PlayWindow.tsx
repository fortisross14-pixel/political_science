// Design a campaign move: an ad campaign, door-knocking, a rally, a fundraiser, get-out-the-vote or
// debate prep. Choices on the left; on the right what it costs, when it happens and arrows by
// district. The exact numbers come in a message afterwards.
import { useEffect, useMemo, useState } from 'react';
import { formatDay } from '../engine/calendar';
import { districtName } from '../engine/campaign';
import { fundsLabel } from '../engine/core';
import { prospects } from '../engine/backing';
import { BUDGETS, HOMES, MEDIA, MEDIA_IDS, MEETS, meetGain, nextDebate, PLAY_DEF, type MeetHow, playArrows, playCost, playForecast, RAISES, SIZES, type Media, type PlayDesign } from '../engine/plays';
import { programAreas } from '../engine/program';
import { formatDay as fmtDay, MONTH_NAMES, PARTS, slotDay, slotOf, weekday, ymd } from '../engine/calendar';
import { bookingAt, CALENDAR, slotBlock, slotsUsedOn } from '../engine/schedule';
import { actionError, bookPlay } from '../engine/sim';
import type { GameState } from '../engine/types';
import type { Update } from './Game';
import { AdPreview } from './AdPreview';
import { placeOf } from '../engine/core';
import { placeDef } from '../world/places';

export type PlayKind = PlayDesign['kind'];
export const PLAY_KINDS: { kind: PlayKind; name: string; line: string }[] = [
  { kind: 'ad', name: 'Ad campaign', line: 'Media, message, where, budget and how long.' },
  { kind: 'doors', name: 'Door-knocking', line: 'Where, how many homes, what you say, who knocks.' },
  { kind: 'rally', name: 'Rally', line: 'Where, how big, about what.' },
  { kind: 'fundraiser', name: 'Fundraiser', line: 'Small donors, big donors or online.' },
  { kind: 'gotv', name: 'Get out the vote', line: 'Phone banks and rides in the last three weeks.' },
  { kind: 'prep', name: 'Debate prep', line: 'Mock debates before one you accepted.' },
  { kind: 'meet', name: 'Meet a stakeholder', line: 'Coffee, dinner, your stage or a visit: warm up an endorser.' },
];
/** Calendar actions that open this window instead of booking straight away. */
export const PLAY_OF_DEF: Record<string, PlayKind> = Object.fromEntries(Object.entries(PLAY_DEF).map(([k, v]) => [v, k as PlayKind]));

export function defaultPlay(state: GameState, kind: PlayKind): PlayDesign {
  const w = state.race?.districts.includes(state.player.districtId) ? state.player.districtId : state.race?.districts[0] ?? state.player.districtId;
  switch (kind) {
    case 'ad': return { kind, media: ['online'], topic: 'self', budget: 2, districts: [], weeks: 1 };
    case 'doors': return { kind, districts: [w], homes: 1000, pitch: 'self', who: state.candidate ? 'you' : 'volunteers' };
    case 'rally': return { kind, district: w, size: 'park', pitch: 'self' };
    case 'fundraiser': return { kind, type: 'small' };
    case 'gotv': return { kind, districts: [], effort: 1 };
    case 'prep': return { kind };
    case 'meet': return { kind, who: prospects(state).find((p) => p.status !== 'backing' && p.status !== 'against')?.id ?? '', how: 'dinner' };
  }
}

/** The cheapest version of a designed move: if even that can't be booked, the button is off. */
export function lightest(state: GameState, kind: PlayKind): PlayDesign {
  const d = defaultPlay(state, kind);
  if (d.kind === 'doors') return { ...d, homes: 300 };
  if (d.kind === 'ad') return { ...d, media: ['social'], budget: 1, districts: state.race?.districts.slice(0, 1) ?? [] };
  if (d.kind === 'rally') return { ...d, size: 'hall' };
  if (d.kind === 'meet') return { ...d, how: 'coffee' };
  return d;
}

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string; off?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={value === o.v} className={value === o.v ? 'on' : ''} disabled={!!o.off} title={o.off} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

function Field({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="pw-field">
      <div className="pw-label">{label}</div>
      {children}
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

/** Everywhere, or the districts you tick. */
function Where({ state, value, onChange, single }: { state: GameState; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  const all = state.race?.districts ?? [];
  if (all.length <= 1) return <p className="small">{all[0] ? districtName(state, all[0]) : ''} (the whole race)</p>;
  if (single) {
    return (
      <select value={value[0]} onChange={(e) => onChange([e.target.value])}>
        {all.map((id) => <option key={id} value={id}>{districtName(state, id)} · known {Math.round((state.opinion[id]?.rec ?? 0) * 100)}%</option>)}
      </select>
    );
  }
  const every = !value.length;
  const flip = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="pw-where">
      <label className="pw-tick"><input type="checkbox" checked={every} onChange={() => onChange(every ? [all[0]!] : [])} /> Everywhere</label>
      {!every && all.map((id) => (
        <label key={id} className="pw-tick"><input type="checkbox" checked={value.includes(id)} onChange={() => (value.length === 1 && value[0] === id ? undefined : flip(id))} /> {districtName(state, id)} <span className="muted small">known {Math.round((state.opinion[id]?.rec ?? 0) * 100)}%</span></label>
      ))}
    </div>
  );
}

export function PlayWindow({ state, update, kind, slot: slot0, who, onClose }: { state: GameState; update: Update; kind: PlayKind; slot?: number; who?: string; onClose: () => void }) {
  const [d, setD] = useState<PlayDesign>(() => { const x = defaultPlay(state, kind); return x.kind === 'meet' && who ? { ...x, who } : x; });
  const [slot, setSlot] = useState<number | undefined>(slot0);
  const set = (patch: Partial<PlayDesign>) => setD((x) => ({ ...x, ...patch }) as PlayDesign);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const race = state.race;
  const meta = PLAY_KINDS.find((x) => x.kind === kind)!;
  const cost = playCost(state, d);
  const err = actionError(state, PLAY_DEF[d.kind], slot, d);
  const forecast = useMemo(() => playForecast(state, d), [state, d]);
  const areaName = (id: string) => (race ? programAreas(race.placeId).find((a) => a.id === id)?.name ?? id : id);
  const plat = state.platform;
  const coreName = plat?.core.length ? plat.core.map(areaName).join(' and ') : undefined;
  const secondName = plat?.second.length ? plat.second.map(areaName).join(', ') : undefined;
  const rivals = race?.candidates.filter((c) => !c.player) ?? [];
  const book = () => {
    const next = bookPlay(state, d, slot);
    if (next === state) return;
    update(next);
    onClose();
  };
  const when = slot !== undefined ? `${formatDay(slotDay(slot), false)}, ${PARTS[slot % 3]!.toLowerCase()}` : 'your first free time';
  const time = cost.slots >= 3 ? `${Math.round(cost.slots / 3)} day${cost.slots >= 6 ? 's' : ''}` : cost.slots === 2 ? 'half a day' : 'a few hours';

  return (
    <div className="measure-win play-win" role="dialog" aria-modal="true" aria-label={meta.name}>
      <header className="mw-head">
        <button className="link mw-back" onClick={onClose}>‹ Back</button>
        <div className="mw-title">
          <div className="eyebrow">Campaign · {when}</div>
          <h2>{meta.name}</h2>
          <p className="muted">{meta.line}</p>
        </div>
        <button className="mw-close" aria-label="Close" onClick={onClose}>×</button>
      </header>
      <div className="mw-body">
        <div className="mw-grid">
          <div className="mw-controls">
            {d.kind === 'ad' && (
              <>
                <Field label="Media" note="Pick one or more. Each reaches different people; several at once overlap a little.">
                  <div className="pw-media">
                    {MEDIA_IDS.map((m: Media) => {
                      const on = d.media.includes(m);
                      return (
                        <button key={m} className={`pw-card ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set({ media: on ? d.media.filter((x) => x !== m) : [...d.media, m] })}>
                          <b>{MEDIA[m].name}</b>
                          <span className="muted small">{MEDIA[m].line}</span>
                          <span className="small">{fundsLabel(state, playCost(state, { kind: 'ad', media: [m], topic: 'self', budget: 2, districts: d.districts, weeks: 1 }).funds)} a week at medium</span>
                        </button>
                      );
                    })}
                  </div>
                </Field>
                <Field label="About" note={d.topic === 'attack' ? 'Hurts them more than it helps you; costs integrity and can backfire.' : d.topic === 'self' ? 'Gets your name known.' : 'Fewer people learn your name, but those who see it like what they hear.'}>
                  <Seg value={d.topic} onChange={(v) => set({ topic: v })} options={[
                    { v: 'self', label: 'You' },
                    { v: 'core', label: coreName ? `Core: ${coreName}` : 'Core item', off: coreName ? undefined : 'Set your platform first' },
                    { v: 'second', label: 'Secondary', off: secondName ? undefined : 'No secondary items' },
                    { v: 'attack', label: 'Attack', off: rivals.length ? undefined : 'Nobody to attack' },
                  ]} />
                  {d.topic === 'attack' && rivals.length > 1 && (
                    <select value={d.target ?? rivals[0]!.id} onChange={(e) => set({ target: e.target.value })}>
                      {rivals.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  )}
                </Field>
                <Field label="Where" note={(race?.districts.length ?? 0) > 1 ? 'Newspapers, billboards, online and social ads can be aimed at areas; radio and TV reach everyone and cost nearly the same either way.' : undefined}>
                  <Where state={state} value={d.districts} onChange={(v) => set({ districts: v })} />
                </Field>
                <Field label="Budget">
                  <Seg value={d.budget} onChange={(v) => set({ budget: v })} options={BUDGETS.map((b, i) => ({ v: (i + 1) as 1 | 2 | 3, label: b.name }))} />
                </Field>
                <Field label="How long" note="Longer runs cost more and land a little less per week.">
                  <Seg value={d.weeks} onChange={(v) => set({ weeks: v })} options={[{ v: 1, label: '1 week' }, { v: 2, label: '2 weeks' }, { v: 4, label: '1 month' }]} />
                </Field>
              </>
            )}
            {d.kind === 'doors' && (
              <>
                <Field label="Who knocks" note={state.candidate ? 'You in person count for more, and it takes your days.' : 'You hold office: your volunteers knock for you.'}>
                  <Seg value={d.who} onChange={(v) => set({ who: v })} options={[
                    { v: 'you', label: 'You', off: state.candidate ? undefined : 'Only when you hold no office' },
                    { v: 'volunteers', label: `Volunteers (${race?.volunteers ?? 0})` },
                  ]} />
                </Field>
                <Field label="Where"><Where state={state} value={d.districts} onChange={(v) => set({ districts: v })} /></Field>
                <Field label="How many homes" note={d.who === 'volunteers' ? `Needs ${HOMES[d.homes].vol} volunteers, and money for leaflets.` : undefined}>
                  <Seg value={d.homes} onChange={(v) => set({ homes: v })} options={[{ v: 300, label: '300' }, { v: 1000, label: '1,000' }, { v: 3000, label: '3,000' }]} />
                </Field>
                <Field label="What you say" note={d.pitch === 'listen' ? 'Ask, listen and take notes: people warm to it, fewer remember your name.' : undefined}>
                  <Seg value={d.pitch} onChange={(v) => set({ pitch: v })} options={[
                    { v: 'self', label: 'Who you are' },
                    { v: 'core', label: coreName ? `Your plan: ${coreName}` : 'Your plan', off: coreName ? undefined : 'Set your platform first' },
                    { v: 'listen', label: 'Listen' },
                  ]} />
                </Field>
              </>
            )}
            {d.kind === 'rally' && (
              <>
                <Field label="Where"><Where state={state} value={[d.district]} onChange={(v) => set({ district: v[0]! })} single /></Field>
                <Field label="How big" note={SIZES[d.size].line}>
                  <Seg value={d.size} onChange={(v) => set({ size: v })} options={(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((k) => ({ v: k, label: SIZES[k].name }))} />
                </Field>
                <Field label="About">
                  <Seg value={d.pitch} onChange={(v) => set({ pitch: v })} options={[
                    { v: 'self', label: 'Who you are' },
                    { v: 'core', label: coreName ? `Your plan: ${coreName}` : 'Your plan', off: coreName ? undefined : 'Set your platform first' },
                  ]} />
                </Field>
              </>
            )}
            {d.kind === 'fundraiser' && (
              <Field label="What kind" note={RAISES[d.type].line}>
                <Seg value={d.type} onChange={(v) => set({ type: v })} options={(Object.keys(RAISES) as (keyof typeof RAISES)[]).map((k) => ({ v: k, label: RAISES[k].name }))} />
              </Field>
            )}
            {d.kind === 'gotv' && (
              <>
                <Field label="Where" note="Each area takes 20 volunteers. A second drive in the same place does less."><Where state={state} value={d.districts} onChange={(v) => set({ districts: v })} /></Field>
                <Field label="How hard">
                  <Seg value={d.effort} onChange={(v) => set({ effort: v })} options={[{ v: 1, label: 'Phone banks' }, { v: 2, label: 'Phones and rides to the polls' }]} />
                </Field>
              </>
            )}
            {d.kind === 'meet' && (() => {
              const open = prospects(state).filter((p) => p.status !== 'backing' && p.status !== 'against');
              return (
                <>
                  <Field label="Who" note="Their current odds of endorsing you. Someone who said no will hear a new ask after you meet.">
                    <select value={d.who} onChange={(e) => set({ who: e.target.value })} aria-label="Who to meet">
                      {open.map((p) => <option key={p.id} value={p.id}>{p.name} · {Math.round(p.chance * 100)}%{p.status === 'declined' ? ' · said no' : ''}</option>)}
                    </select>
                  </Field>
                  <Field label="How" note={`${MEETS[d.how].line} Never money for them: paying for an endorsement is illegal.`}>
                    <Seg value={d.how} onChange={(v) => set({ how: v as MeetHow })} options={(Object.keys(MEETS) as MeetHow[]).map((k) => ({ v: k, label: MEETS[k].name }))} />
                  </Field>
                </>
              );
            })()}
            {d.kind === 'prep' && (
              <Field label="For">
                <p>{nextDebate(state) ? `${nextDebate(state)!.host}, ${formatDay(nextDebate(state)!.day, false)}. Ready level ${race?.prep ?? 0} of 3.` : 'Accept a debate on the Campaign page first.'}</p>
                <p className="muted small">Each session makes a punch more likely to land, policy answers stronger and stories warmer. It is used up at the next debate.</p>
              </Field>
            )}
          </div>
          <aside className="mw-verdict">
            {d.kind === 'ad' && (
              <AdPreview media={d.media} copy={{
                you: state.player.name, party: state.player.party, place: (race ? placeDef(race.placeId) : placeOf(state)).name,
                office: race?.office === 'mayor' ? (race ? placeDef(race.placeId) : placeOf(state)).title : 'council',
                topic: d.topic,
                issue: d.topic === 'core' ? plat?.core.map(areaName)[0]?.toLowerCase() : d.topic === 'second' ? plat?.second.map(areaName)[0]?.toLowerCase() : undefined,
                target: d.topic === 'attack' ? (rivals.find((c) => c.id === d.target) ?? rivals[0])?.name : undefined,
              }} />
            )}
            <div className="eyebrow">When</div>
            <SlotPicker state={state} design={d} value={slot} onChange={setSlot} />
            <div className="eyebrow">What it takes</div>
            <div className="chips">
              {cost.funds > 0 && <span className="chip down">−{fundsLabel(state, cost.funds)}</span>}
              {cost.energy > 0 && <span className="chip down">Energy −{cost.energy}</span>}
              {cost.pc > 0 && <span className="chip down">Capital −{cost.pc}</span>}
              <span className="chip">{time}</span>
            </div>
            {race && Object.keys(forecast).length > 0 && (
              <>
                <h3>Likely effect on your vote</h3>
                <div className="pw-arrows">
                  {race.districts.map((w) => {
                    const a = playArrows(forecast[w] ?? 0);
                    return (
                      <div key={w} className="pw-arrow-row">
                        <span>{districtName(state, w)}</span>
                        <span className={`arrows ${a > 0 ? 'up' : a < 0 ? 'down' : 'flat'}`} aria-label={a === 0 ? 'little or no change' : `${Math.abs(a) === 2 ? 'a lot' : 'a little'} ${a > 0 ? 'better' : 'worse'}`}>{a === 0 ? '–' : a > 0 ? '▲'.repeat(a) : '▼'.repeat(-a)}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="muted small">An estimate. The exact points come in a message afterwards{d.kind === 'ad' ? ', when the ads finish' : ''}, and they are never quite what was forecast.</p>
              </>
            )}
            {d.kind === 'meet' && d.who && (() => {
              const p = prospects(state).find((x) => x.id === d.who);
              const g = meetGain(state, d);
              return p ? <p className="small"><b>{p.name}</b>: odds of an endorsement {Math.round(p.chance * 100)}% now, about {Math.round(Math.min(0.95, p.chance + g) * 100)}% after.{(state.race?.met?.[d.who] ?? 0) > 0 ? ' Each meeting with the same people adds less.' : ''} Then ask on the Endorsements tab.</p> : null;
            })()}
            {d.kind === 'fundraiser' && <p className="small">Money for ads, rallies and leaflets. Donors who just gave are slower to give again.</p>}
            <div className="row-gap pw-book">
              <button className="btn primary" disabled={!!err} title={err} onClick={book}>{err ?? `Book it for ${when}`}</button>
              <button className="btn ghost" onClick={onClose}>Cancel</button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

/** A month at a glance: pick a day (busy days show dots, election and debate days a mark), then a part of the day. */
function SlotPicker({ state, design, value, onChange }: { state: GameState; design: PlayDesign; value?: number; onChange: (v: number | undefined) => void }) {
  const defId = PLAY_DEF[design.kind];
  const first = state.day + 1;
  const last = Math.min(state.day + CALENDAR.horizon, (state.race?.electionDay ?? Infinity) - 1);
  const [page, setPage] = useState(() => (value === undefined ? 0 : Math.floor((slotDay(value) - first + ((weekday(first) + 6) % 7)) / 28)));
  const start = first - ((weekday(first) + 6) % 7) + page * 28;
  const days = Array.from({ length: 28 }, (_, i) => start + i);
  const day = value === undefined ? undefined : slotDay(value);
  const okSlot = (x: number) => !actionError(state, defId, x, design);
  const openDay = (n: number) => n >= first && n <= last && [0, 1, 2].some((p) => okSlot(slotOf(n, p)));
  const mark = (n: number) => (state.race?.electionDay === n ? 'Election' : state.race?.debates?.some((x) => x.day === n && x.status === 'accepted') || state.race?.debateDay === n ? 'Debate' : undefined);
  const m = ymd(days[0]!);
  const m2 = ymd(days[27]!);
  return (
    <div className="slot-pick">
      <div className="slot-head">
        <button className={`btn small ${value === undefined ? '' : 'ghost'}`} onClick={() => onChange(undefined)}>First free time</button>
        <span className="row-gap">
          <button className="btn ghost small" aria-label="Earlier weeks" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
          <b className="small">{MONTH_NAMES[m.m]}{m2.m !== m.m ? ` – ${MONTH_NAMES[m2.m]}` : ''}</b>
          <button className="btn ghost small" aria-label="Later weeks" disabled={start + 28 > last} onClick={() => setPage(page + 1)}>›</button>
        </span>
      </div>
      <div className="slot-grid" role="grid" aria-label="Pick a day">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => <span key={i} className="slot-dow muted small">{w}</span>)}
        {days.map((n) => {
          const open = openDay(n);
          const used = n >= first ? slotsUsedOn(state, n) : 0;
          const mk = mark(n);
          return (
            <button key={n} className={`slot-day ${day === n ? 'on' : ''} ${mk ? 'mark' : ''}`} disabled={!open} title={`${fmtDay(n, false)}${mk ? ` · ${mk}` : ''}${used ? ` · ${used} of 3 parts booked` : ''}`}
              onClick={() => { const p = [0, 1, 2].find((q) => okSlot(slotOf(n, q))); if (p !== undefined) onChange(slotOf(n, p)); }}>
              <span>{ymd(n).d}</span>
              <i>{mk ? mk[0] : '•'.repeat(used)}</i>
            </button>
          );
        })}
      </div>
      {day !== undefined && (
        <div className="seg slot-parts" role="radiogroup" aria-label="Part of the day">
          {[0, 1, 2].map((p) => {
            const x = slotOf(day, p);
            const why = actionError(state, defId, x, design);
            const busy = bookingAt(state, x) || slotBlock(state, x);
            return <button key={p} role="radio" aria-checked={value === x} className={value === x ? 'on' : ''} disabled={!!why} title={why ?? (typeof busy === 'string' ? busy : undefined)} onClick={() => onChange(x)}>{PARTS[p]}</button>;
          })}
        </div>
      )}
    </div>
  );
}
