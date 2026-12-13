// One area of government in full: how it has moved, who is content with it, where it ranks,
// district by district, and every measure you can take in it.
import { useEffect, useMemo, useState } from 'react';
import { formatDay, nextMeeting } from '../engine/calendar';
import { electorate, placeOf } from '../engine/core';
import { areaCare, areaDistricts, areaLobbies, areaMood, areaSeries, areaTrend } from '../engine/insight';
import { lobbyName, relWord, wantsOf } from '../engine/lobby';
import { actionError, changeError, decree, decreePreview, propose, requestWho, scheduleAction, sponsorName, TUNING } from '../engine/sim';
import { billBonus, craftOf, knowledgeFor, skillName } from '../engine/skills';
import type { GameState } from '../engine/types';
import { isMetric, metricDef, metricsOf } from '../world/areas';
import { macroOfKey } from '../world/macro';
import { GROUP_IDS, GROUPS, INDICATOR_IDS, INDICATORS } from '../world/groups';
import { areasOf, leverDef, measuresOf, needFactor, primaryInd, sitePlan, unavailable, zoneId, zonesOf } from '../world/levers';
import { driversOf, finances, fundNames, lockOf, outlook } from '../world/model';
import { bodyName, cap, isState, stateDef, theBody, unitName } from '../world/places';
import { councilForecast, support } from '../world/politics';
import { standing, type Place } from '../world/rivals';
import type { AreaId, Lever } from '../world/types';
import { play } from './audio';
import { Bar, money, pct, signed, WhipBar } from './bits';
import type { Update } from './Game';
import { TrendChart } from './TrendChart';

type Sel = { leverId: string; to: number };

const CATS = ['Budget', 'Tax rates', 'Rules', 'Contracts', 'Programs', 'Facilities', 'Building projects'] as const;
type Cat = (typeof CATS)[number];
const CAT_LINE: Record<Cat, string> = {
  Budget: 'What the department gets each year.',
  'Tax rates': 'Who pays, and how much.',
  Rules: 'Laws and edicts: what is allowed, and how the place is run.',
  Contracts: 'What you pay the people who do the work.',
  Programs: 'Switched on or off. Many can run everywhere, or only where they are needed.',
  Facilities: 'Counted place by place. Each one is built, then staffed every year.',
  'Building projects': 'Built once with borrowed money, and paid off for years.',
};

function category(l: Lever): Cat {
  if (l.fund) return 'Budget';
  if (l.kind === 'facility') return 'Facilities';
  if (l.kind === 'project') return 'Building projects';
  if (l.kind === 'program') return 'Programs';
  if (l.options[0]?.label === 'Hold the line') return 'Contracts';
  return l.area === 'taxes' ? 'Tax rates' : 'Rules';
}

export const rankLabel = (p?: Place) => (p ? `#${p.rank} of ${p.of}` : '');
const scoreTone = (v: number) => (v >= 62 ? 'good' : v < 42 ? 'bad' : '');

export function AreaWindow({ state, update, area, first, onClose, onArea }: { state: GameState; update: Update; area: AreaId; first?: Sel; onClose: () => void; onArea: (a: AreaId) => void }) {
  const place = placeOf(state);
  const city = state.city;
  const [sel, setSel] = useState<Sel | undefined>(first);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => setSel(first), [area, first?.leverId, first?.to]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !state.pending && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, state.pending]);

  const a = areasOf(place).find((x) => x.id === area)!;
  const st = useMemo(() => standing(place, city, state.day), [place, city, state.day]);
  const series = areaSeries(state, area);
  const score = series[series.length - 1]?.v ?? 0;
  const trend = areaTrend(state, area, 3);
  const mine = st?.area[area];
  const moods = areaMood(state, area);
  const sh = electorate(state);
  const lobbies = areaLobbies(state, area);
  const districts = areaDistricts(place, state, area);
  const metrics = metricsOf(area, place.level ?? 'local');
  const fin = finances(place, city, driversOf(city));
  const levers = measuresOf(place).filter((l) => l.area === area);
  const where = place.level === 'state' ? 'among the states' : place.level ? '' : `in ${stateDef(place.state).name}`;
  const selLever = sel ? leverDef(sel.leverId) : undefined;
  const valid = sel && selLever && (city.settings[sel.leverId] ?? selLever.def) !== sel.to;
  const pick = (leverId: string, to: number) => {
    play('click');
    setSel((city.settings[leverId] ?? leverDef(leverId).def) === to ? undefined : { leverId, to });
  };
  const table = st?.table[area];

  return (
    <div className="modal-back area-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal area-window pop-in" role="dialog" aria-modal="true" aria-label={a.name}>
        <header className="area-head">
          <div className="area-tabs-mini" role="tablist">
            {areasOf(place).map((x) => (
              <button key={x.id} role="tab" aria-selected={x.id === area} className={x.id === area ? 'on' : ''} onClick={() => onArea(x.id)}>{x.name}</button>
            ))}
          </div>
          <button className="btn ghost" onClick={onClose} title="Close (Esc)">Close</button>
        </header>

        <div className="area-body">
          <aside className="area-insight">
            <div className="eyebrow">{a.name}</div>
            <div className="area-score">
              <span className={`area-num ${scoreTone(score)}`}>{score.toFixed(0)}</span>
              <div>
                <div className="small"><b className={trend >= 0.5 ? 'good-text' : trend <= -0.5 ? 'bad-text' : ''}>{Math.abs(trend) < 0.5 ? 'Steady' : `${signed(trend, 1)}`}</b> <span className="muted">in three months</span></div>
                {mine && <div className="small"><b>{rankLabel(mine)}</b> <span className="muted">{where} · average {mine.avg.toFixed(0)} · best {mine.best.name} ({mine.best.score.toFixed(0)})</span></div>}
              </div>
            </div>
            <p className="muted small">{a.line}</p>
            <TrendChart points={series} label={a.name} />

            {metrics.length > 0 && (
              <>
                <h3>What it is made of</h3>
                {metrics.map((k) => {
                  const v = city.met?.[k.id] ?? 0;
                  const r = st?.metric[k.id];
                  return (
                    <div key={k.id} className="metric-row" title={k.line}>
                      <span>{k.name}</span>
                      <Bar value={v / 100} tone="auto" />
                      <b>{v.toFixed(0)}</b>
                      <span className="muted small">{r ? `#${r.rank}` : ''}</span>
                    </div>
                  );
                })}
              </>
            )}

            <h3>Who is content with it</h3>
            {GROUP_IDS.map((g) => {
              const care = areaCare(area, g);
              return (
                <div key={g} className="metric-row" title={`${GROUPS[g].line} ${care >= 0.2 ? 'They care a great deal about this.' : care >= 0.1 ? 'They care about this.' : 'This is not what moves them.'}`}>
                  <span>{GROUPS[g].short} <span className="muted small">{pct(sh[g])}</span>{care >= 0.2 && <span className="care" title="Cares a great deal"> ●●</span>}{care >= 0.1 && care < 0.2 && <span className="care" title="Cares"> ●</span>}</span>
                  <Bar value={moods[g] / 100} tone="auto" />
                  <b>{moods[g].toFixed(0)}</b>
                  <span />
                </div>
              );
            })}
            {lobbies.length > 0 && (
              <>
                <h3>Those with a stake</h3>
                {lobbies.map((L) => (
                  <div key={L.id} className="metric-row">
                    <span>{L.name}</span>
                    <Bar value={L.content / 100} tone="auto" />
                    <b>{L.content.toFixed(0)}</b>
                    <span className="muted small">{relWord(L.rel)}</span>
                  </div>
                ))}
              </>
            )}

            {districts && (
              <>
                <h3>By {unitName(place)}</h3>
                {districts.slice().sort((x, y) => x.score - y.score).map((d) => (
                  <div key={d.id} className={`metric-row ${d.id === state.player.districtId && state.seat === 'council' ? 'home' : ''}`}>
                    <span>{d.name}</span>
                    <Bar value={d.score / 100} tone="auto" />
                    <b>{d.score.toFixed(0)}</b>
                    <span className={`small ${d.score - score <= -3 ? 'bad-text' : d.score - score >= 3 ? 'good-text' : 'muted'}`}>{Math.abs(d.score - score) < 0.5 ? 'average' : signed(d.score - score, 0)}</span>
                  </div>
                ))}
                <p className="muted small">Weakest first. Programs aimed at a district lift it there, and that district notices.</p>
              </>
            )}

            {table && (
              <details className="league">
                <summary>The full table {where}</summary>
                {table.map((r, i) => (
                  <div key={r.name} className={`league-row ${r.you ? 'you' : ''}`}>
                    <span className="muted">{i + 1}</span>
                    <span>{r.name}</span>
                    <b>{r.score.toFixed(0)}</b>
                  </div>
                ))}
              </details>
            )}
          </aside>

          <section className="area-measures">
            {CATS.map((cat) => {
              const list = levers.filter((l) => category(l) === cat);
              if (!list.length) return null;
              return (
                <div key={cat} className="measure-group">
                  <h3>{cat} <span className="muted small">{CAT_LINE[cat]}</span></h3>
                  {list.map((l) => (
                    <Measure key={l.id} state={state} lever={l} sel={sel} onPick={pick} cost={l.fund ? fin.depts[l.fund] : undefined}
                      open={!!open[l.id] || (!!sel && leverDef(sel.leverId).base === l.id)} toggle={() => setOpen({ ...open, [l.id]: !open[l.id] })} />
                  ))}
                </div>
              );
            })}
            {!levers.length && <p className="muted">Nothing here is yours to change at this level.</p>}
          </section>

          <aside className="area-detail">
            {valid ? <Detail state={state} update={update} lever={selLever!} to={sel!.to} done={() => setSel(undefined)} /> : <Hint state={state} area={area} jump={(leverId, to) => setSel({ leverId, to })} />}
          </aside>
        </div>
      </div>
    </div>
  );
}

function Hint({ state, area, jump }: { state: GameState; area: AreaId; jump: (leverId: string, to: number) => void }) {
  const place = placeOf(state);
  const baseArea = (id: string) => leverDef(id).area;
  const reqs = state.politics.requests.filter((r) => baseArea(r.leverId) === area);
  const offers = (state.offers ?? []).filter((o) => o.accepted && baseArea(o.leverId) === area);
  const works = (state.city.works ?? []).filter((w) => baseArea(w.leverId) === area);
  const pend = state.proposals.filter((p) => (p.status === 'pending' || p.status === 'desk') && baseArea(p.leverId) === area);
  return (
    <>
      <div className="eyebrow">How to use this</div>
      <p className="muted small">The filled oval is what is in force. Pick another to see who supports it, what it should do and what it costs. Putting it forward earns a little credit with those who want it; getting it passed earns a lot.</p>
      {pend.length > 0 && <h3>Before {theBody(place)}</h3>}
      {pend.map((p) => (
        <div key={p.uid} className="small hint-row"><strong>{leverDef(p.leverId).name}</strong>: “{leverDef(p.leverId).options[p.to]!.label}”, from {sponsorName(state, p.sponsor)}. Vote {formatDay(p.voteDay, false)}.</div>
      ))}
      {works.length > 0 && <h3>Being built</h3>}
      {works.map((w) => <div key={w.leverId} className="small hint-row"><strong>{leverDef(w.leverId).name}</strong> opens {formatDay(w.done, false)}.</div>)}
      {offers.length > 0 && <h3>Deals you took</h3>}
      {offers.map((o) => (
        <button key={o.id} className="req" disabled={!!o.block} onClick={() => jump(o.leverId, o.to)}>
          <strong>{lobbyName(place, o.lobbyId)}</strong>
          <span>{o.block ? 'Stop: ' : ''}{leverDef(o.leverId).name} → {leverDef(o.leverId).options[o.to]!.label}</span>
          <span className="muted small">by {formatDay(o.deadline, false)}</span>
        </button>
      ))}
      <h3>Requests here ({reqs.length})</h3>
      {!reqs.length && <p className="muted small">Nobody is asking for anything in this area right now.</p>}
      {reqs.map((r) => (
        <button key={r.id} className="req" onClick={() => jump(r.leverId, r.to)}>
          <strong>{requestWho(state, r)}</strong>
          <span>{leverDef(r.leverId).name} → {leverDef(r.leverId).options[r.to]!.label}</span>
          <span className="muted small">until {formatDay(r.deadline, false)}</span>
        </button>
      ))}
    </>
  );
}

function Measure({ state, lever, sel, onPick, cost, open, toggle }: { state: GameState; lever: Lever; sel?: Sel; onPick: (leverId: string, to: number) => void; cost?: number; open: boolean; toggle: () => void }) {
  const place = placeOf(state);
  const city = state.city;
  const why = unavailable(place, lever);
  const work = (id: string) => city.works?.find((w) => w.leverId === id);
  const pendingOf = (id: string) => state.proposals.find((p) => p.leverId === id && (p.status === 'pending' || p.status === 'desk'));
  const asksOf = (id: string) => state.politics.requests.filter((r) => r.leverId === id);
  const zones = lever.zoned && place.level !== 'nation' ? zonesOf(place, lever.id) : [];
  const facility = lever.kind === 'facility';
  const cur = city.settings[lever.id] ?? lever.def;
  const pend = pendingOf(lever.id);
  const building = work(lever.id);
  const anySel = sel && (sel.leverId === lever.id || leverDef(sel.leverId).base === lever.id);
  const plan = facility ? sitePlan(place, lever) : undefined;
  const total = facility ? zones.reduce((s, z) => s + (city.settings[z.id] ?? z.def), 0) : 0;
  const onIn = !facility ? zones.filter((z) => (city.settings[z.id] ?? z.def) > 0).length : 0;
  const pi = primaryInd(lever);

  return (
    <div className={`lever measure ${anySel ? 'active' : ''} ${why ? 'off' : ''}`}>
      <div className="lever-top">
        <div>
          <strong>{lever.name}</strong>
          <span className="muted small"> {lever.line}</span>
        </div>
        {cost !== undefined && <span className="lever-cost">{money(cost)} a year</span>}
        {facility && plan && <span className="lever-cost">{total * plan.unit} now</span>}
        {lever.capital && !facility ? <span className="lever-cost">{lever.months} months to build</span> : null}
      </div>
      {why && <div className="small muted">{why}.</div>}
      {!why && !facility && (
        <div className={`track ${lever.kind}`} style={{ gridTemplateColumns: `repeat(${lever.options.length}, 1fr)` }}>
          {lever.options.map((o, i) => {
            const lock = lockOf(place, lever.id, i);
            const cls = [i === cur ? 'cur' : '', sel?.leverId === lever.id && i === sel.to ? 'sel' : '', pend?.to === i || building?.to === i ? 'pend' : '', lock ? 'locked' : '', asksOf(lever.id).some((r) => r.to === i) ? 'asked' : ''].join(' ');
            return (
              <button key={i} className={`opt ${cls}`} disabled={!!lock} title={lock ?? o.note ?? o.label} onClick={() => onPick(lever.id, i)}>
                {lock && <span aria-hidden>🔒 </span>}
                {zones.length && i === 1 ? `Everywhere` : o.label}
              </button>
            );
          })}
        </div>
      )}
      {!why && zones.length > 0 && !facility && (
        <button className="link small zone-toggle" onClick={toggle}>{open ? 'Hide the districts' : cur > 0 ? 'Running everywhere' : onIn ? `Running in ${onIn} of ${zones.length} ${unitName(place)}s · choose where` : `Or only in some ${unitName(place)}s · choose where`}</button>
      )}
      {!why && zones.length > 0 && (facility || open) && (
        <div className="zones">
          {zones.map((z) => {
            const d = place.districts.find((x) => x.id === z.districtId)!;
            const lv = city.settings[z.id] ?? z.def;
            const need = needFactor(place, d.id, pi);
            const zp = pendingOf(z.id);
            const zw = work(z.id);
            const isSel = sel?.leverId === z.id;
            const asked = asksOf(z.id).length > 0;
            return (
              <div key={z.id} className={`zone ${isSel ? 'sel' : ''} ${lv > 0 ? 'on' : ''}`}>
                <span className="zone-name">{d.name}{need >= 1.15 && <span className="tag bad" title="This district is worst off here: a program does the most good">high need</span>}{asked && <span className="tag gold">asked</span>}</span>
                {facility ? (
                  <span className="zone-count">
                    <button className="btn small" disabled={lv <= 0 || !!zw} onClick={() => onPick(z.id, lv - 1)} aria-label={`One fewer in ${d.name}`}>−</button>
                    <b>{lv * (plan?.unit ?? 1)}</b>
                    <button className="btn small" disabled={lv >= z.options.length - 1 || !!zw} onClick={() => onPick(z.id, lv + 1)} aria-label={`One more in ${d.name}`}>+</button>
                  </span>
                ) : (
                  <span className="zone-count">
                    <button className={`opt mini ${lv === 0 ? 'cur' : ''} ${isSel && sel!.to === 0 ? 'sel' : ''}`} disabled={cur > 0} onClick={() => onPick(z.id, 0)}>No</button>
                    <button className={`opt mini ${lv === 1 ? 'cur' : ''} ${isSel && sel!.to === 1 ? 'sel' : ''}`} disabled={cur > 0} onClick={() => onPick(z.id, 1)}>Yes</button>
                  </span>
                )}
                {(zp || zw) && <span className="small gold-text">{zw ? `opens ${formatDay(zw.done, false)}` : `vote ${formatDay(zp!.voteDay, false)}`}</span>}
              </div>
            );
          })}
        </div>
      )}
      {pend && <div className="small gold-text">Before {theBody(place)}: “{lever.options[pend.to]!.label}”, proposed by {sponsorName(state, pend.sponsor).toLowerCase() === 'you' ? 'you' : sponsorName(state, pend.sponsor)}. Vote {formatDay(pend.voteDay, false)}.</div>}
      {building && <div className="small gold-text">Being built. It opens around {formatDay(building.done, false)}.</div>}
    </div>
  );
}

function Detail({ state, update, lever, to, done }: { state: GameState; update: Update; lever: Lever; to: number; done: () => void }) {
  const place = placeOf(state);
  const city = state.city;
  const from = city.settings[lever.id] ?? lever.def;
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
  const craft = craftOf(state, lever.area);
  const out = outlook(place, city, lever.id, to, craft);
  const chips: { text: string; good: boolean }[] = [];
  for (const i of INDICATOR_IDS) if (Math.abs(out.dT[i]) >= 0.4) chips.push({ text: `${INDICATORS[i].name} ${signed(out.dT[i], Math.abs(out.dT[i]) < 2 ? 1 : 0)}`, good: out.dT[i] > 0 });
  for (const [k, v] of Object.entries(out.dM)) {
    // A headline number (growth, unemployment...) or one of the area's finer scores.
    const macro = macroOfKey(place.level ?? 'local', k);
    if (macro) {
      if (Math.abs(v) >= 0.05) chips.push({ text: `${macro.name} ${signed(v, Math.abs(v) < 3 ? 1 : 0)}${macro.id === 'pension' ? ' a year' : ''}`, good: macro.better === 'up' ? v > 0 : v < 0 });
    } else if (isMetric(k) && Math.abs(v) >= 0.5) chips.push({ text: `${metricDef(k).name} ${signed(v, 0)}`, good: v > 0 });
  }
  if (Math.abs(out.dBalance) >= 1) chips.push({ text: `Budget ${money(out.dBalance)} a year`, good: out.dBalance > 0 });
  if (out.capital > 0) chips.push({ text: `${money(out.capital)} to build, borrowed`, good: false });
  if (out.months > 0) chips.push({ text: `Opens in about ${out.months} months`, good: true });
  if (Math.abs(out.dBuild) >= 0.0005) chips.push({ text: `Home building ${signed(out.dBuild * 100, 1)}% a year`, good: out.dBuild > 0 });
  if (Math.abs(out.dDemand) >= 0.0005) chips.push({ text: `Housing demand ${signed(out.dDemand * 100, 1)}% a year`, good: false });
  if (Math.abs(out.dRent) >= 0.5) chips.push({ text: `Rents ${signed(out.dRent, 0)}`, good: out.dRent < 0 });
  if (Math.abs(out.dHomeless) >= 0.5) chips.push({ text: `Homelessness ${signed(out.dHomeless, 0)}`, good: out.dHomeless < 0 });
  const sponsorErr = !mayor ? (err ?? actionError(state, 'sponsor')) : undefined;
  const voteDay = nextMeeting(state.day, 1);
  const wants = Object.entries(wantsOf(state, lever.id, to, sup)).filter(([, w]) => Math.abs(w) >= 1).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 5);
  const deals = (state.offers ?? []).filter((o) => o.accepted && o.leverId === lever.id);
  const district = lever.districtId ? place.districts.find((d) => d.id === lever.districtId) : undefined;
  const bonus = billBonus(state, lever.area);
  const know = skillName(knowledgeFor(lever.area)).toLowerCase();
  const facility = lever.kind === 'facility';
  const title = facility ? `${from < to ? 'Open' : 'Close'} one${district ? ` in ${district.name}` : ''}` : `${a.label} → ${b.label}`;

  return (
    <>
      <div className="eyebrow">{lever.fund ? fundNames(place)[lever.fund] : lever.base ? leverDef(lever.base).name : lever.name}{district && !facility ? ` · ${district.name} only` : ''}</div>
      <h2 className="change-title">{facility ? title : <><span className="muted">{a.label}</span> → {b.label}</>}</h2>
      {(b.note || lever.hint) && <p className="muted small">{b.note ? `${b.note.replace(/\.$/, '')}. ` : ''}{lever.hint ?? ''}</p>}

      <h3>Outlook</h3>
      <div className="chips">
        {chips.map((c) => <span key={c.text} className={`chip ${c.good ? 'up' : 'down'}`}>{c.text}</span>)}
        {!chips.length && <span className="chip">No direct effect on services or money</span>}
      </div>
      {Math.abs(craft) >= 0.03 && <p className="small muted">{craft > 0 ? `Written by you, its benefits are about ${Math.round(craft * 100)}% larger and its harm that much smaller (your intelligence and ${know}).` : `With your present ${know}, it will be carried out a little clumsily: benefits about ${Math.round(-craft * 100)}% smaller.`}</p>}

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

      {wants.length > 0 && (
        <>
          <h3>Interest groups</h3>
          <div className="chips">
            {wants.map(([id, w]) => <span key={id} className={`chip ${w > 0 ? 'up' : 'down'}`} title={w > 0 ? 'They want this' : 'They will fight this'}>{lobbyName(place, id)}: {w >= 2.5 ? 'strongly for' : w > 0 ? 'for' : w <= -2.5 ? 'strongly against' : 'against'}</span>)}
          </div>
        </>
      )}

      <h3>{cap(theBody(place))}</h3>
      <WhipBar rows={council.rows} expected={council.expectedYes} you={!mayor} total={council.total} need={council.majority} />
      {Math.abs(bonus) >= 0.04 && <p className="small muted">{bonus > 0 ? `Your ${know} and oratory win it extra votes.` : `Your ${know} and oratory cost it votes: the members are not convinced you know the subject.`}</p>}
      {asks.map((r) => <div key={r.id} className="small gold-text">★ {requestWho(state, r)} asked for this.</div>)}
      {deals.map((o) => <div key={o.id} className="small gold-text">★ {o.block ? `You took money from ${lobbyName(place, o.lobbyId)} to stop this.` : `You took money from ${lobbyName(place, o.lobbyId)} to get this done by ${formatDay(o.deadline, false)}.`}</div>)}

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
            <small>booked on your calendar · 25 capital</small>
          </button>
        )}
      </div>
      {(err || sponsorErr) && <p className="small bad-text">{err ?? sponsorErr}</p>}
      {mayor && state.politics.anger >= 25 && <p className="small bad-text">{cap(theBody(place))}’s anger is {Math.round(state.politics.anger)} of 100. Censure at {TUNING.angerCensure}, removal proceedings at {TUNING.angerRemoval}.</p>}
    </>
  );
}

export { zoneId };
