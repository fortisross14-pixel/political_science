// City Hall: the place and the body that governs it, in one room.
// "The city" shows every area with its score and rank; click one to open it.
// "Legislation" is the agenda, the members and what is being built. "Interest groups" is who wants what.
import { WorkRow } from '../WorkRow';
import { skillName } from '../../engine/skills';
import { talentOf } from '../../engine/staff';
import { Fragment, useMemo } from 'react';
import { formatDay } from '../../engine/calendar';
import { districtName } from '../../engine/campaign';
import { fundsLabel, placeOf } from '../../engine/core';
import { areaTrend, prioritiesOf } from '../../engine/insight';
import { allWishes, lobbiesOf, lobbyContent, lobbyName, lobbyState, offerLabel, relWord } from '../../engine/lobby';
import { actionError, dealTerms, pendingProposals, proposalTitle, requestWho, scheduleAction, sponsorName, TUNING, whip } from '../../engine/sim';
import type { GameState, Member } from '../../engine/types';
import { areaScore } from '../../world/areas';
import { areasOf, leverDef } from '../../world/levers';
import { debtRatio, driversOf, finances, FUND_IDS, fundNames, housingRates, rentIndex, viewOf } from '../../world/model';
import { cap, isNation, isState, stateDef, theBody, unitName } from '../../world/places';
import { askLabel, changeLabel } from '../../world/politics';
import { standing } from '../../world/rivals';
import type { AreaId } from '../../world/types';
import { isCommander } from '../../engine/wars';
import { AreaWindow, rankLabel } from '../AreaWindow';
import { NumbersPanel, WorldTab } from './Numbers';
import { PromiseBook } from './PromiseBook';
import { Bar, leanWord, money, signed, WhipBar } from '../bits';
import type { Update } from '../Game';

const PARTY: Record<string, string> = { D: 'Dem', R: 'Rep', I: 'Ind' };
const stance = (m: Member) => `${m.econ < -0.25 ? 'spends' : m.econ > 0.25 ? 'saves' : 'moderate'} · ${m.soc < -0.25 ? 'progressive' : m.soc > 0.25 ? 'conservative' : 'centrist'}`;

export type HallTab = 'city' | 'law' | 'lobbies' | 'promises' | 'world';
export interface HallOpen { area: AreaId; leverId?: string; to?: number }

export function CityHallView({ state, update, tab, setTab, open, setOpen, onBills }: { state: GameState; update: Update; tab: HallTab; setTab: (t: HallTab) => void; open?: HallOpen; setOpen: (o?: HallOpen) => void; onBills?: () => void }) {
  const place = placeOf(state);
  const st = isState(place);
  const nation = isNation(place);
  const offers = (state.offers ?? []).filter((o) => o.accepted).length;
  const agenda = pendingProposals(state).length;
  const jump = (leverId: string, to: number) => setOpen({ area: leverDef(leverId).area, leverId, to });
  const commander = isCommander(state);
  return (
    <div className="hall">
      <div className="area-tabs hall-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'city'} className={tab === 'city' ? 'on' : ''} onClick={() => setTab('city')}>{nation ? 'The nation' : st ? 'The state' : 'The city'}</button>
        <button role="tab" aria-selected={tab === 'law'} className={tab === 'law' ? 'on' : ''} onClick={() => setTab('law')}>Legislation{agenda > 0 && <span className="dot vote" />}</button>
        <button role="tab" aria-selected={tab === 'lobbies'} className={tab === 'lobbies' ? 'on' : ''} onClick={() => setTab('lobbies')}>Interest groups{offers > 0 && <span className="dot ask" />}</button>
        <button role="tab" aria-selected={tab === 'promises'} className={tab === 'promises' ? 'on' : ''} onClick={() => setTab('promises')}>Promises</button>
        {commander && <button role="tab" aria-selected={tab === 'world'} className={tab === 'world' ? 'on' : ''} onClick={() => setTab('world')}>War and peace{(state.world?.wars.length ?? 0) > 0 && <span className="dot vote" />}</button>}
      </div>
      {tab === 'city' && <CityTab state={state} openArea={(area) => setOpen({ area })} />}
      {tab === 'law' && <LawTab state={state} update={update} jump={jump} />}
      {tab === 'lobbies' && <LobbyTab state={state} update={update} jump={jump} />}
      {tab === 'promises' && <PromiseBook state={state} update={update} />}
      {tab === 'world' && commander && <WorldTab state={state} update={update} />}
      {open && (
        <AreaWindow state={state} update={update} area={open.area} first={open.leverId !== undefined && open.to !== undefined ? { leverId: open.leverId, to: open.to } : undefined}
          onClose={() => setOpen(undefined)} onArea={(area) => setOpen({ area })} onBills={onBills} />
      )}
    </div>
  );
}

function CityTab({ state, openArea }: { state: GameState; openArea: (a: AreaId) => void }) {
  const place = placeOf(state);
  const city = state.city;
  const drv = driversOf(city);
  const v = viewOf(city, drv);
  const h = housingRates(place, city, drv);
  const f = finances(place, city, drv);
  const rent = rentIndex(city, drv);
  const st = isState(place);
  const nation = isNation(place);
  const rank = useMemo(() => standing(place, city, state.day), [place, city, state.day]);
  const prio = prioritiesOf(state);
  const top = new Set(prio.slice(0, 3).map((p) => p.area));
  const gap = h.demandGrowth - h.net;
  const reading = gap > 0.008 ? 'More people want in than homes are being built: prices are climbing.' : gap < -0.008 ? 'Homes are being added faster than demand: prices are easing.' : 'Demand and building are roughly in step: prices are steady.';
  const max = Math.max(f.revenue, f.spending);
  const inRows: [string, number][] = [[st ? 'Income tax' : 'Property tax', st ? f.income : f.property], ['Sales tax', f.sales], [st ? 'Corporate tax' : 'Business tax', f.business], [nation ? 'Payroll taxes' : st ? 'Federal aid' : `State aid (${stateDef(place.state).name})`, f.aid], [nation ? 'Tariffs, fees, other' : st ? 'Gas tax, gambling, other' : 'Fees and other', f.other]];
  const outRows: [string, number][] = [...FUND_IDS.map((id) => [fundNames(place)[id], f.depts[id]] as [string, number]), ['Programs and rules', f.policies], [nation ? 'Other mandatory spending' : 'Pensions, insurance, debt', f.fixed + f.debt], ['Interest on the debt', f.interest]];
  const ratio = debtRatio(city);
  const where = st ? 'among the states' : nation ? '' : `in ${stateDef(place.state).name}`;
  const areas = areasOf(place);
  const name = (id: AreaId) => areas.find((a) => a.id === id)!.name;

  return (
    <div className="city">
      <section className="panel">
        <div className="eyebrow">{st || nation ? cap(place.name) : `${place.name}, ${stateDef(place.state).name}`} · {place.archetype} · {Math.round(city.pop).toLocaleString()} people</div>
        <h2>How the place is doing{rank ? `, and where it ranks ${where}` : ''}</h2>
        <p className="muted small">Your voters care most about <b>{prio.slice(0, 3).map((p) => name(p.area).toLowerCase()).join(', ')}</b>. Open an area to see its history and everything you can do in it.</p>
        <div className="area-cards">
          {areas.map((a) => {
            const score = areaScore(a.id, v);
            const trend = areaTrend(state, a.id, 3);
            const r = rank?.area[a.id];
            const votes = state.proposals.filter((p) => (p.status === 'pending' || p.status === 'desk') && leverDef(p.leverId).area === a.id).length;
            const asks = state.politics.requests.filter((q) => leverDef(q.leverId).area === a.id).length;
            return (
              <button key={a.id} className={`area-card ${top.has(a.id) ? 'prio' : ''}`} onClick={() => openArea(a.id)} title={a.line}>
                <span className="area-card-top">
                  <span className="ind-name">{a.name}</span>
                  {top.has(a.id) && <span className="tag gold" title="One of the three things your voters care most about">matters most</span>}
                </span>
                <span className="area-card-mid">
                  <span className={`ind-value ${score >= 62 ? 'good' : score < 42 ? 'bad' : ''}`}>{score.toFixed(0)}</span>
                  <span className={`small ${trend >= 0.5 ? 'good-text' : trend <= -0.5 ? 'bad-text' : 'muted'}`}>{Math.abs(trend) < 0.5 ? 'steady' : `${signed(trend, 1)} in 3 months`}</span>
                </span>
                <span className="meter"><i style={{ width: `${score}%` }} /></span>
                <span className="area-card-foot small">
                  <span>{r ? <><b>{rankLabel(r)}</b> <span className="muted">· avg {r.avg.toFixed(0)}</span></> : <span className="muted">of 100</span>}</span>
                  <span>{votes > 0 && <span className="dot vote" title={`${votes} before ${theBody(place)}`} />}{asks > 0 && <span className="dot ask" title={`${asks} request${asks > 1 ? 's' : ''}`} />}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <NumbersPanel state={state} />

      {rank && (
        <section className="panel">
          <h2>Next to the others {where}</h2>
          <table className="tbl compare">
            <thead><tr><th>Area</th><th>{place.name}</th><th /><th>Average</th><th>Best</th><th>Rank</th></tr></thead>
            <tbody>
              {areas.map((a) => {
                const r = rank.area[a.id]!;
                return (
                  <tr key={a.id} className="click" onClick={() => openArea(a.id)}>
                    <td><strong>{a.name}</strong>{top.has(a.id) && <span className="muted small"> · matters most</span>}</td>
                    <td><b>{r.score.toFixed(0)}</b></td>
                    <td className="compare-bar"><Bar value={r.score / 100} tone="auto" /><i className="avg-mark" style={{ left: `${r.avg}%` }} title={`Average ${r.avg.toFixed(0)}`} /></td>
                    <td>{r.avg.toFixed(0)}</td>
                    <td className="small">{r.best.name} <span className="muted">{r.best.score.toFixed(0)}</span></td>
                    <td><b className={r.rank <= 3 ? 'good-text' : r.rank > r.of - 3 ? 'bad-text' : ''}>{rankLabel(r)}</b></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted small">A place that climbs the table for schools or safety draws families in: more demand for homes, higher prices and rents, and a bigger tax base.</p>
        </section>
      )}

      <div className="two">
        <section className="panel">
          <h2>Housing</h2>
          <p className="lead">{reading}</p>
          <div className="tiles">
            <Tile label="Home prices" value={city.price.toFixed(0)} sub={`${signed(city.price - place.price, 0)} since you started · 100 is affordable`} tone={city.price > 140 ? 'bad' : undefined} />
            <Tile label="Demand" value={`${signed(h.demandGrowth * 100, 1)}%`} sub={Math.abs(city.pull ?? 0) >= 0.0005 ? `a year · ${signed((city.pull ?? 0) * 100, 1)}% from your rankings` : 'a year'} />
            <Tile label="Homes built" value={`${signed(h.net * 100, 1)}%`} sub="a year, net" />
            <Tile label="Rent pressure" value={rent.toFixed(0)} sub={drv.rentCap ? 'held down by rent rules' : 'follows prices'} tone={rent > 140 ? 'bad' : undefined} />
            <Tile label="Displacement" value={city.displacement.toFixed(0)} sub={city.displacement > 30 ? 'working families are leaving' : 'few are pushed out'} tone={city.displacement > 30 ? 'bad' : undefined} />
            <Tile label="Homelessness" value={city.homeless.toFixed(0)} sub={`${signed(city.homeless - place.homeless, 0)} since you started`} tone={city.homeless > 30 ? 'bad' : undefined} />
          </div>
        </section>

        <section className="panel">
          <div className="eyebrow">{nation ? `National debt ${money(-city.reserve)} · ${ratio.toFixed(1)} years of revenue${ratio > city.s0.debt + 0.05 ? ', and rising' : ''}` : `Reserve ${money(city.reserve)}`}</div>
          <h2 className={f.balance >= 0 ? 'good-text' : 'bad-text'}>{f.balance >= 0 ? 'Surplus' : 'Deficit'} of {money(Math.abs(f.balance))} a year</h2>
          <div className="fin">
            <div>
              <div className="fin-head"><span>Coming in</span><b>{money(f.revenue)}</b></div>
              {inRows.filter(([, x]) => x > 0).map(([k, x]) => <div key={k} className="fin-row"><span>{k}</span><span>{money(x)}</span><i style={{ width: `${(x / max) * 100}%` }} /></div>)}
            </div>
            <div>
              <div className="fin-head"><span>Going out</span><b>{money(f.spending)}</b></div>
              {outRows.filter(([, x]) => x > 0).map(([k, x]) => <div key={k} className="fin-row out"><span>{k}</span><span>{money(x)}</span><i style={{ width: `${(x / max) * 100}%` }} /></div>)}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: 'bad' | 'good' }) {
  return (
    <div className="tile">
      <div className="ind-name">{label}</div>
      <div className={`tile-value ${tone ?? ''}`}>{value}</div>
      <div className="muted small">{sub}</div>
    </div>
  );
}

function LawTab({ state, update, jump }: { state: GameState; update: Update; jump: (leverId: string, to: number) => void }) {
  const open = pendingProposals(state);
  const past = state.proposals.filter((p) => p.status !== 'pending' && p.status !== 'desk').sort((a, b) => b.voteDay - a.voteDay).slice(0, 8);
  const lobbyErr = actionError(state, 'lobby');
  const coffeeErr = actionError(state, 'coffee');
  const pol = state.politics;
  const mayor = state.seat === 'mayor';
  const place = placeOf(state);
  const st = isState(place);
  const mood = pol.anger >= TUNING.angerRemoval ? 'Moving to remove you' : pol.anger >= TUNING.angerCensure ? 'Censured you' : pol.anger >= TUNING.angerWarn ? 'Openly hostile' : pol.anger >= 20 ? 'Irritated' : 'Calm';
  const works = state.city.works ?? [];
  const lobbyTip = lobbyErr ?? 'Takes the next free slot on your calendar · 10 capital';

  return (
    <div className="council">
      {mayor && (
        <section className="panel anger-panel">
          <div>
            <div className="eyebrow">{cap(theBody(place))}’s patience</div>
            <h2 className={pol.anger >= TUNING.angerWarn ? 'bad-text' : ''}>{mood}</h2>
            <p className="muted small">Decrees and vetoes raise it; time cools it. {pol.decrees} decree{pol.decrees === 1 ? '' : 's'}, {pol.vetoes} veto{pol.vetoes === 1 ? '' : 'es'} so far.</p>
          </div>
          <div className="anger-meter" role="img" aria-label={`Anger ${Math.round(pol.anger)} of 100`}>
            <i style={{ width: `${pol.anger}%` }} />
            <span style={{ left: `${TUNING.angerWarn}%` }}>warning</span>
            <span style={{ left: `${TUNING.angerCensure}%` }}>censure</span>
            <span style={{ left: `${TUNING.angerRemoval}%` }}>removal</span>
          </div>
        </section>
      )}

      <section className="panel">
        <h2>Current legislation</h2>
        {!open.length && <p className="muted">Nothing is before {theBody(place)}. Open an area under “{isNation(place) ? 'The nation' : st ? 'The state' : 'The city'}” to {mayor ? 'send a change' : 'sponsor a change'}.</p>}
        {open.map((p) => {
          const w = whip(state, p);
          return (
            <details key={p.uid} className="bill">
              <summary>
                <div className="bill-sum">
                  <div>
                    <strong>{proposalTitle(p)}</strong>
                    <div className="muted small">{sponsorName(state, p.sponsor)} · vote {formatDay(p.voteDay, false)}</div>
                  </div>
                  <WhipBar rows={w.rows} expected={w.expectedYes} you={!mayor} total={w.total} need={w.majority} />
                </div>
              </summary>
              <table className="tbl">
                <tbody>
                  {w.rows.slice().sort((x, y) => Math.abs(x.p - 0.5) - Math.abs(y.p - 0.5)).map(({ member: m, p: chance }) => (
                    <tr key={m.id}>
                      <td>{m.name}</td>
                      <td className="muted small">{districtName(state, m.districtId)}</td>
                      <td><span className={`lean l-${leanWord(chance).replace(' ', '-').toLowerCase()}`}>{leanWord(chance)}</span></td>
                      <td className="right nowrap">
                        <button className="btn small" disabled={!!lobbyErr} title={lobbyTip} onClick={() => update(scheduleAction(state, 'lobby', { memberId: m.id, uid: p.uid }))}>Lobby for</button>{' '}
                        <button className="btn small" disabled={!!lobbyErr} title={lobbyTip} onClick={() => update(scheduleAction(state, 'lobby', { memberId: m.id, uid: p.uid, against: true }))}>Lobby against</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted small">To put money behind your case, or pick the day, book “Lobby on a vote” from the Calendar.</p>
            </details>
          );
        })}
        {works.length > 0 && (
          <>
            <h3>Being built</h3>
            {works.map((w, i) => <WorkRow key={`${w.leverId}-${i}`} state={state} w={w} />)}
          </>
        )}
        {pol.requests.length > 0 && (
          <>
            <h3>Requests ({pol.requests.length})</h3>
            {pol.requests.map((r) => (
              <button key={r.id} className="req" onClick={() => jump(r.leverId, r.to)}>
                <strong>{requestWho(state, r)}</strong>
                <span>{cap(askLabel(r.leverId, r.from, r.to))}</span>
                <span className="muted small">until {formatDay(r.deadline, false)}</span>
              </button>
            ))}
          </>
        )}
      </section>

      <div className="two council-two">
        <section className="panel">
          <h2>Members</h2>
          <table className="tbl">
            <thead><tr><th>{isNation(place) ? 'Caucus leader' : st ? 'Delegation leader' : 'Member'}</th><th>{isNation(place) ? 'Caucus' : cap(unitName(place))}</th>{st && <th>Seats</th>}<th>Leans</th><th title="What they are good at. People you get on with may work for you one day.">Known for</th><th>With you</th><th>Deals</th><th /></tr></thead>
            <tbody>
              {state.members.map((m) => {
                const deal = state.deals[m.id];
                const live = deal && (deal.iOwe > 0 || deal.theyOwe > 0);
                const terms = live ? dealTerms(state, m, deal) : undefined;
                return (<Fragment key={m.id}>
                <tr>
                  <td className="nowrap"><strong>{m.name}</strong> <span className={`pty p-${m.party}`}>{PARTY[m.party]}</span></td>
                  <td className="muted small">{districtName(state, m.districtId)}</td>
                  {st && <td>{m.seats}</td>}
                  <td className="muted small">{stance(m)}</td>
                  <td className="small nowrap">{skillName(talentOf(m).skill)} <b>{talentOf(m).level}</b><span className="muted">/20</span></td>
                  <td><div className="rel" title={`${Math.round(m.rel)}`}><div className="rel-track"><i style={{ left: `${(m.rel + 100) / 2}%` }} /></div></div></td>
                  <td className="small">
                    {(state.deals[m.id]?.iOwe ?? 0) > 0 && <span className="tag gold" title={state.deals[m.id]?.theirs ? 'You promised a Yes on the bill named below' : 'You promised a Yes on their next proposal'}>You owe</span>}{' '}
                    {(state.deals[m.id]?.theyOwe ?? 0) > 0 && <span className="tag good" title={state.deals[m.id]?.mine ? 'They promised a Yes on the bill named below' : 'They promised a Yes on your next proposal'}>Owes you</span>}
                  </td>
                  <td className="right"><button className="btn small" disabled={!!coffeeErr} title={coffeeErr ?? 'Takes the next free slot on your calendar'} onClick={() => update(scheduleAction(state, 'coffee', { memberId: m.id }))}>Coffee</button></td>
                </tr>
                {terms && (
                  <tr className="deal-row">
                    <td colSpan={st ? 8 : 7} className="small">
                      <span className="muted">The deal{deal!.day !== undefined ? `, ${formatDay(deal!.day, false)}` : ''}:</span>{' '}
                      {deal!.theyOwe > 0 && <>they vote yes on <b>{terms.theyBack}</b></>}
                      {deal!.theyOwe > 0 && deal!.iOwe > 0 && ' · '}
                      {deal!.iOwe > 0 && terms.youBack && <>you vote yes on <b>{terms.youBack}</b></>}
                    </td>
                  </tr>
                )}
                </Fragment>);
              })}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Recent votes</h2>
          {!past.length && <p className="muted">No votes yet.</p>}
          {past.map((p) => (
            <div key={p.uid} className="past">
              <span className={`tag ${p.status === 'passed' ? 'good' : 'bad'}`}>{p.status === 'passed' ? 'Passed' : p.status === 'vetoed' ? 'Vetoed' : 'Failed'}{p.result ? ` ${p.result.yes}–${p.result.no}` : ''}</span>
              <strong className="small">{proposalTitle(p)}</strong>
              {p.playerVote && <span className="muted small">you: {p.playerVote}</span>}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function LobbyTab({ state, update, jump }: { state: GameState; update: Update; jump: (leverId: string, to: number) => void }) {
  const place = placeOf(state);
  const wishes = useMemo(() => allWishes(state), [state.city.settings, state.proposals.length, state.placeId]);
  const meetErr = actionError(state, 'meet');
  const deals = (state.offers ?? []).filter((o) => o.accepted);
  const rows = lobbiesOf(place).map((L) => ({ L, rel: lobbyState(state, L.id).rel, content: lobbyContent(state, L.id) })).sort((a, b) => b.rel - a.rel);
  return (
    <div className="council">
      <section className="panel">
        <h2>Deals you have taken</h2>
        {!deals.length && <p className="muted">None. Interest groups come to you with money and political capital for a result; you can also go to them from the Calendar with “Take a meeting”. They only ever see the outcome: how you get there, and what you spend on it, is yours to decide.</p>}
        {deals.map((o) => (
          <button key={o.id} className="req deal" disabled={!!o.block} onClick={() => jump(o.leverId, o.to)}>
            <strong>{lobbyName(place, o.lobbyId)}</strong>
            <span>{cap(offerLabel(state, o))} <span className="muted small">({changeLabel(o.leverId, o.from, o.to)})</span></span>
            <span className="muted small">paid {fundsLabel(state, o.funds)} and {o.pc} capital · due {formatDay(o.deadline, false)}</span>
          </button>
        ))}
      </section>
      <section className="panel">
        <h2>Who wants what</h2>
        <p className="muted small">Deliver what a group wants and it warms to you, paid or not. Friends endorse you when you run: money and votes among the people they speak for. Enemies back your opponent.</p>
        <table className="tbl lobby-tbl">
          <thead><tr><th>Group</th><th>With you</th><th>Content</th><th>What they want most</th><th /></tr></thead>
          <tbody>
            {rows.map(({ L, rel, content }) => (
              <tr key={L.id}>
                <td><strong>{lobbyName(place, L.id)}</strong><div className="muted small">{L.line}</div></td>
                <td className="nowrap"><span className={`tag ${rel >= 30 ? 'good' : rel <= -30 ? 'bad' : ''}`}>{relWord(rel)}</span></td>
                <td className="content-cell"><Bar value={content / 100} tone="auto" /></td>
                <td className="small">
                  {(wishes[L.id] ?? []).map((w) => (
                    <button key={w.leverId} className="link wish" onClick={() => jump(w.leverId, w.to)}>{cap(askLabel(w.leverId, state.city.settings[w.leverId] ?? leverDef(w.leverId).def, w.to))}</button>
                  ))}
                  {!(wishes[L.id] ?? []).length && <span className="muted">Nothing pressing</span>}
                </td>
                <td className="right"><button className="btn small" disabled={!!meetErr} title={meetErr ?? 'Takes the next free slot on your calendar'} onClick={() => update(scheduleAction(state, 'meet', { targetId: `lobby:${L.id}` }))}>Meet</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
