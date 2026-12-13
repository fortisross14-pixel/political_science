// The dials. Pick an option to see who supports it and what it should do, then act.
import { useState } from 'react';
import { formatDay, nextMeeting } from '../../engine/calendar';
import { electorate, placeOf } from '../../engine/core';
import { actionError, changeError, decree, decreePreview, propose, requestWho, scheduleAction, sponsorName, TUNING } from '../../engine/sim';
import type { GameState } from '../../engine/types';
import { GROUP_IDS, GROUPS, INDICATOR_IDS, INDICATORS } from '../../world/groups';
import { areasOf, leverDef, leversOf } from '../../world/levers';
import { drivers, finances, fundNames, lockOf } from '../../world/model';
import { bodyName, cap, isState, theBody, unitName } from '../../world/places';
import { askLabel, councilForecast, support } from '../../world/politics';
import type { AreaId, Lever } from '../../world/types';
import { play } from '../audio';
import { Bar, money, pct, signed, WhipBar } from '../bits';
import type { Update } from '../Game';

export function PoliciesView({ state, update }: { state: GameState; update: Update }) {
  const [area, setArea] = useState<AreaId>('taxes');
  const [sel, setSel] = useState<{ leverId: string; to: number } | undefined>();
  const place = placeOf(state);
  const open = state.proposals.filter((p) => p.status === 'pending' || p.status === 'desk');
  const fin = finances(place, state.city, drivers(state.city.settings));
  const levers = leversOf(place).filter((l) => l.area === area);
  const selLever = sel ? leverDef(sel.leverId) : undefined;
  const valid = sel && selLever && state.city.settings[sel.leverId] !== sel.to;

  return (
    <div className="policies">
      <div className="area-tabs" role="tablist">
        {areasOf(place).map((a) => {
          const n = open.filter((p) => leverDef(p.leverId).area === a.id).length;
          const asks = state.politics.requests.filter((r) => leverDef(r.leverId).area === a.id).length;
          return (
            <button key={a.id} role="tab" aria-selected={area === a.id} className={area === a.id ? 'on' : ''} onClick={() => { setArea(a.id); setSel(undefined); }}>
              {a.name}
              {n > 0 && <span className="dot vote" title={`${n} before ${theBody(place)}`} />}
              {asks > 0 && <span className="dot ask" title={`${asks} request${asks > 1 ? 's' : ''}`} />}
            </button>
          );
        })}
      </div>
      <div className="pol-grid">
        <div className="lever-list">
          {levers.map((l) => (
            <LeverCard key={l.id} state={state} lever={l} sel={sel?.leverId === l.id ? sel.to : undefined} cost={l.fund ? fin.depts[l.fund] : undefined}
              onPick={(to) => { play('click'); setSel(to === state.city.settings[l.id] ? undefined : { leverId: l.id, to }); }} />
          ))}
        </div>
        <aside className="detail panel">
          {valid ? <Detail state={state} update={update} lever={selLever!} to={sel!.to} done={() => setSel(undefined)} /> : <Intro state={state} area={area} jump={(leverId, to) => { setArea(leverDef(leverId).area); setSel({ leverId, to }); }} />}
        </aside>
      </div>
    </div>
  );
}

function LeverCard({ state, lever, sel, cost, onPick }: { state: GameState; lever: Lever; sel?: number; cost?: number; onPick: (to: number) => void }) {
  const place = placeOf(state);
  const cur = state.city.settings[lever.id]!;
  const pending = state.proposals.find((p) => p.leverId === lever.id && (p.status === 'pending' || p.status === 'desk'));
  const asks = state.politics.requests.filter((r) => r.leverId === lever.id);
  return (
    <div className={`lever ${sel !== undefined ? 'active' : ''}`}>
      <div className="lever-top">
        <div>
          <strong>{lever.name}</strong>
          <span className="muted small"> {lever.line}</span>
        </div>
        {cost !== undefined && <span className="lever-cost">{money(cost)} a year</span>}
      </div>
      <div className={`track ${lever.kind}`} style={{ gridTemplateColumns: `repeat(${lever.options.length}, 1fr)` }}>
        {lever.options.map((o, i) => {
          const lock = lockOf(place, lever.id, i);
          const cls = [i === cur ? 'cur' : '', i === sel ? 'sel' : '', pending?.to === i ? 'pend' : '', lock ? 'locked' : '', asks.some((r) => r.to === i) ? 'asked' : ''].join(' ');
          return (
            <button key={i} className={`opt ${cls}`} disabled={!!lock} title={lock ?? o.note ?? o.label} onClick={() => onPick(i)}>
              {lock && <span aria-hidden>🔒 </span>}
              {o.label}
            </button>
          );
        })}
      </div>
      {pending && <div className="small gold-text">Before {theBody(place)}: “{lever.options[pending.to]!.label}”, proposed by {sponsorName(state, pending.sponsor).toLowerCase() === 'you' ? 'you' : sponsorName(state, pending.sponsor)}. Vote {formatDay(pending.voteDay, false)}.</div>}
    </div>
  );
}

function Intro({ state, area, jump }: { state: GameState; area: AreaId; jump: (leverId: string, to: number) => void }) {
  const a = areasOf(placeOf(state)).find((x) => x.id === area)!;
  const reqs = state.politics.requests;
  return (
    <>
      <div className="eyebrow">{a.name}</div>
      <h2>{a.line}</h2>
      <p className="muted">The lit option is in force. Pick another to see who supports it, what it should do, and how to make it happen.</p>
      <p className="muted small">People judge the obvious effect. The second-order effects are yours to foresee.</p>
      <h3>Requests ({reqs.length})</h3>
      {!reqs.length && <p className="muted small">Nobody is asking for anything right now.</p>}
      {reqs.map((r) => (
        <button key={r.id} className="req" onClick={() => jump(r.leverId, r.to)}>
          <strong>{requestWho(state, r)}</strong>
          <span>{askLabel(r.leverId, r.from, r.to)}</span>
          <span className="muted small">until {formatDay(r.deadline, false)}</span>
        </button>
      ))}
    </>
  );
}

function Detail({ state, update, lever, to, done }: { state: GameState; update: Update; lever: Lever; to: number; done: () => void }) {
  const place = placeOf(state);
  const city = state.city;
  const from = city.settings[lever.id]!;
  const a = lever.options[from]!;
  const b = lever.options[to]!;
  const sup = support(place, city, lever.id, to);
  const sh = electorate(state);
  const mine = GROUP_IDS.reduce((s, g) => s + sh[g] * sup.byGroup[g], 0);
  const council = councilForecast(state, { leverId: lever.id, to, sponsor: 'player' });
  const err = changeError(state, lever.id, to);
  const mayor = state.seat === 'mayor';
  const pre = mayor ? decreePreview(state, lever.id, to) : undefined;
  const asks = state.politics.requests.filter((r) => r.leverId === lever.id && Math.sign(to - r.from) === Math.sign(r.to - r.from) && Math.abs(to - r.from) >= Math.abs(r.to - r.from));
  const out = sup.out;
  const chips: { text: string; good: boolean }[] = [];
  for (const i of INDICATOR_IDS) if (Math.abs(out.dT[i]) >= 0.5) chips.push({ text: `${INDICATORS[i].name} ${signed(out.dT[i], 0)}`, good: out.dT[i] > 0 });
  if (Math.abs(out.dBalance) >= 1) chips.push({ text: `Budget ${money(out.dBalance)} a year`, good: out.dBalance > 0 });
  if (Math.abs(out.dBuild) >= 0.0005) chips.push({ text: `Home building ${signed(out.dBuild * 100, 1)}% a year`, good: out.dBuild > 0 });
  if (Math.abs(out.dDemand) >= 0.0005) chips.push({ text: `Housing demand ${signed(out.dDemand * 100, 1)}% a year`, good: false });
  if (Math.abs(out.dRent) >= 0.5) chips.push({ text: `Rents ${signed(out.dRent, 0)}`, good: out.dRent < 0 });
  if (Math.abs(out.dHomeless) >= 0.5) chips.push({ text: `Homelessness ${signed(out.dHomeless, 0)}`, good: out.dHomeless < 0 });
  const sponsorErr = !mayor ? (err ?? actionError(state, 'sponsor')) : undefined;
  const voteDay = nextMeeting(state.day, 1);

  return (
    <>
      <div className="eyebrow">{lever.fund ? fundNames(place)[lever.fund] : lever.name}</div>
      <h2 className="change-title"><span className="muted">{a.label}</span> → {b.label}</h2>
      {(b.note || lever.hint) && <p className="muted small">{b.note ? `${b.note.replace(/\.$/, '')}. ` : ''}{lever.hint ?? ''}</p>}

      <h3>Outlook</h3>
      <div className="chips">
        {chips.map((c) => <span key={c.text} className={`chip ${c.good ? 'up' : 'down'}`}>{c.text}</span>)}
        {!chips.length && <span className="chip">No direct effect on services or money</span>}
      </div>

      <h3>The people</h3>
      <div className="support-big">
        <span className={`support-num ${mine >= 0.55 ? 'good-text' : mine < 0.45 ? 'bad-text' : ''}`}>{pct(mine)}</span>
        <span className="muted">{mayor ? `of ${place.name} in favor` : `of your ${unitName(place)} in favor`}{!mayor && ` · ${pct(sup.people)} ${place.level === 'nation' ? 'nationwide' : isState(place) ? 'statewide' : 'citywide'}`}</span>
      </div>
      {sup.money <= -0.6 && <p className="small bad-text">It is not paid for: the hole it leaves in the budget is costing it support.</p>}
      {sup.money >= 0.6 && <p className="small good-text">It helps close the budget gap, and people give it credit for that.</p>}
      <div className="group-rows">
        {GROUP_IDS.map((g) => (
          <div key={g} className="group-row" title={GROUPS[g].line}>
            <span>{GROUPS[g].short} <span className="muted small">{pct(sh[g])}</span></span>
            <Bar value={sup.byGroup[g]} tone="auto" />
            <span className="small">{pct(sup.byGroup[g])}</span>
          </div>
        ))}
      </div>

      <h3>{cap(theBody(place))}</h3>
      <WhipBar rows={council.rows} expected={council.expectedYes} you={!mayor} total={council.total} need={council.majority} />
      {asks.map((r) => (
        <div key={r.id} className="small gold-text">★ {requestWho(state, r)} asked for this.</div>
      ))}

      <div className="detail-actions">
        {mayor ? (
          <>
            <button className="btn primary" disabled={!!err || state.stats.pc < TUNING.proposeCost} title={err ?? (state.stats.pc < TUNING.proposeCost ? 'Not enough political capital' : '')}
              onClick={() => { play('click'); update(propose(state, lever.id, to)); done(); }}>
              Send to {theBody(place)}
              <small>{TUNING.proposeCost} capital · vote {formatDay(voteDay, false)}</small>
            </button>
            <button className="btn danger" disabled={!!err || state.stats.pc < TUNING.decreeCost} title={err ?? (state.stats.pc < TUNING.decreeCost ? 'Not enough political capital' : '')}
              onClick={() => { play('stamp'); update(decree(state, lever.id, to)); done(); }}>
              Decree it today
              <small>{TUNING.decreeCost} capital · {bodyName(place)} anger +{Math.round(pre!.anger)}{lever.purse ? ' · may be struck down' : ''}</small>
            </button>
          </>
        ) : (
          <button className="btn primary" disabled={!!sponsorErr} title={sponsorErr}
            onClick={() => { play('click'); update(scheduleAction(state, 'sponsor', { leverId: lever.id, to })); done(); }}>
            Sponsor this change
            <small>10 days of work · 25 capital</small>
          </button>
        )}
      </div>
      {(err || sponsorErr) && <p className="small bad-text">{err ?? sponsorErr}</p>}
      {mayor && state.politics.anger >= 25 && <p className="small bad-text">{cap(theBody(place))}’s anger is {Math.round(state.politics.anger)} of 100. Censure at {TUNING.angerCensure}, removal proceedings at {TUNING.angerRemoval}.</p>}
    </>
  );
}
