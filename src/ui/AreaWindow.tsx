// One area of government in full: how it has moved, who is content with it, where it ranks,
// district by district, and every measure you can take in it.
import { useEffect, useMemo, useState } from 'react';
import { WorkRow } from './WorkRow';
import { formatDay } from '../engine/calendar';
import { gradeOf } from '../engine/card';
import { electorate, placeOf } from '../engine/core';
import { areaCare, areaDistricts, areaLobbies, areaMood, areaSeries, areaTrend } from '../engine/insight';
import { lobbyName, relWord, wantsOf } from '../engine/lobby';
import { changeError, decree, decreePreview, piecesOf, requestWho, sponsorName, TUNING } from '../engine/sim';
import { billBonus, craftOf, knowledgeFor, skillName } from '../engine/skills';
import type { GameState } from '../engine/types';
import { isMetric, metricDef, metricsOf, type MetricDef } from '../world/areas';
import { macroOfKey } from '../world/macro';
import { GROUP_IDS, GROUPS, INDICATOR_IDS, INDICATORS } from '../world/groups';
import { areasOf, isPlan, leverDef, measuresOf, modesOf, needFactor, PACE, parsePlan, planId, primaryInd, QUALITY, sitePlan, unavailable, zoneId, zonesOf } from '../world/levers';
import { driversOf, finances, fundNames, lockOf, outlook, reach } from '../world/model';
import { bodyName, cap, isState, stateDef, theBody, unitName } from '../world/places';
import { councilForecast, support } from '../world/politics';
import { standing, type Place } from '../world/rivals';
import type { AreaId, Lever, PlanSpec } from '../world/types';
import { play } from './audio';
import { areaIcon } from './kit';
import { X } from 'lucide-react';
import { Bar, money, pct, signed, WhipBar } from './bits';
import type { Update } from './Game';
import { TrendChart } from './TrendChart';
import { EXTRA_TOPICS, subOf } from '../world/topics';
import { Designer, DesignRow } from './Designer';
import { ActiveVotes, AddToBill, AreaHistory, AreaOpinion } from './AreaViews';
import { DistrictArrows } from './DistrictArrows';
import { Backers, CostBox } from './Verdict';
import { costRange } from '../engine/budgetRisk';
import { forecastChange } from '../engine/impact';
import { isChange, parseChange } from '../world/designs';

type Sel = { leverId: string; to: number };
type View = 'overview' | 'history' | 'opinion' | 'new';
const VIEWS: { id: View; name: string }[] = [
  { id: 'overview', name: 'Overview' },
  { id: 'history', name: 'Proposal history' },
  { id: 'opinion', name: 'Voter opinion' },
  { id: 'new', name: 'New proposals' },
];
const baseArea = (id: string) => leverDef(isPlan(id) ? parsePlan(id).base : isChange(id) ? parseChange(id).base : id).area;

const CATS = ['Budget', 'Tax rates', 'Rules', 'Contracts', 'Programs', 'Initiatives', 'Facilities', 'Building projects'] as const;
type Cat = (typeof CATS)[number];
const CAT_LINE: Record<Cat, string> = {
  Budget: 'What the department gets each year.',
  'Tax rates': 'Who pays, and how much.',
  Rules: 'Laws and edicts: what is allowed, and how the place is run.',
  Contracts: 'What you pay the people who do the work.',
  Programs: 'Designed by you: where, how much, for whom and how it is run.',
  Initiatives: 'Planned district by district: how far it goes, who delivers it, how well and how fast.',
  Facilities: 'Counted place by place. Each one is built, then staffed every year.',
  'Building projects': 'Built once. Plan the quality and the pace; it is paid for while the work lasts.',
};

function category(l: Lever): Cat {
  if (l.fund) return 'Budget';
  if (l.kind === 'initiative') return 'Initiatives';
  if (l.kind === 'facility') return 'Facilities';
  if (l.kind === 'project') return 'Building projects';
  if (l.design && l.area === 'taxes') return 'Tax rates';
  if (l.kind === 'program') return 'Programs';
  if (l.options[0]?.label === 'Hold the line') return 'Contracts';
  return l.area === 'taxes' ? 'Tax rates' : 'Rules';
}

export const rankLabel = (p?: Place) => (p ? `#${p.rank} of ${p.of}` : '');
const scoreTone = (v: number) => (v >= 62 ? 'good' : v < 42 ? 'bad' : '');

export function AreaWindow({ state, update, area, first, onClose, onArea, onBills }: { state: GameState; update: Update; area: AreaId; first?: Sel; onClose: () => void; onArea: (a: AreaId) => void; onBills?: () => void }) {
  const place = placeOf(state);
  const city = state.city;
  const [sel, setSel] = useState<Sel | undefined>(first);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // Which part of the area is open in detail, and which measure is being planned.
  const [sub, setSub] = useState<string>();
  const [planFor, setPlanFor] = useState<string>();
  const [view, setView] = useState<View>(first ? 'new' : 'overview');
  useEffect(() => {
    if (first) setView('new');
    setSel(first);
    setPlanFor(undefined);
    if (!first) return setSub(undefined);
    const fl = leverDef(first.leverId);
    const base = fl.plan ? leverDef(fl.plan.base) : fl.change ? leverDef(fl.change.base) : fl.base ? leverDef(fl.base) : fl;
    setSub(subOf(base, metricsOf(area, place.level ?? 'local')));
    if (plannable(base) && place.level !== 'nation' || base.kind === 'project' || base.design) {
      setSel(undefined);
      setPlanFor(base.id);
    }
  }, [area, first?.leverId, first?.to]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || state.pending) return;
      if (planFor) setPlanFor(undefined);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, state.pending, planFor]);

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
    setPlanFor(undefined);
    setSel((city.settings[leverId] ?? leverDef(leverId).def) === to ? undefined : { leverId, to });
  };
  const plan = (baseId: string) => {
    play('click');
    setSel(undefined);
    setPlanFor(baseId);
  };
  const subs: { id: string; name: string; line: string; metric?: MetricDef }[] = metrics.map((k) => ({ id: k.id, name: k.name, line: k.line, metric: k }));
  if (!place.level) for (const t of EXTRA_TOPICS[area] ?? []) subs.push(t);
  if (levers.some((l) => subOf(l, metrics) === 'general')) subs.push({ id: 'general', name: metrics.length ? 'Budget and other measures' : a.name, line: 'The department’s money, and what does not fit one part.' });
  const curSub = subs.find((x) => x.id === sub);
  const shown = curSub ? levers.filter((l) => subOf(l, metrics) === curSub.id) : [];
  const record = gradeOf(state, area);
  const active = state.proposals.filter((p) => ['pending', 'desk'].includes(p.status) || (p.status === 'passed' && p.effective !== undefined && !p.done)).filter((p) => piecesOf(p).some((k) => baseArea(k.leverId) === area));
  const table = st?.table[area];

  return (
    <div className="modal-back area-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal area-window pop-in" role="dialog" aria-modal="true" aria-label={a.name}>
        <header className="area-head">
          <div className="area-tabs-mini" role="tablist">
            {areasOf(place).map((x) => {
              const Ic = areaIcon(x.id);
              return <button key={x.id} role="tab" aria-selected={x.id === area} className={x.id === area ? 'on' : ''} onClick={() => onArea(x.id)}><Ic size={15} aria-hidden />{x.name}</button>;
            })}
          </div>
          <button className="btn ghost area-close" onClick={onClose} title="Close (Esc)"><X size={18} aria-hidden />Close</button>
        </header>

        <nav className="area-views" role="tablist" aria-label="Views of this area">
          {VIEWS.map((v) => (
            <button key={v.id} role="tab" aria-selected={view === v.id} className={view === v.id ? 'on' : ''} onClick={() => { play('click'); setView(v.id); }}>
              {v.name}{v.id === 'overview' && active.length > 0 && <span className="count">{active.length}</span>}
            </button>
          ))}
        </nav>

        {view === 'overview' && (
          <div className="area-page">
            <ActiveVotes state={state} list={active} onBills={onBills} />
          <div className="area-overview">
            <section>
            <div className="eyebrow">{a.name}</div>
            <div className="area-score">
              <span className={`area-num ${scoreTone(score)}`}>{score.toFixed(0)}</span>
              <div>
                <div className="small"><b className={trend >= 0.5 ? 'good-text' : trend <= -0.5 ? 'bad-text' : ''}>{Math.abs(trend) < 0.5 ? 'Steady' : `${signed(trend, 1)}`}</b> <span className="muted">in three months</span></div>
                {mine && <div className="small"><b>{rankLabel(mine)}</b> <span className="muted">{where} · average {mine.avg.toFixed(0)} · best {mine.best.name} ({mine.best.score.toFixed(0)})</span></div>}
              </div>
            </div>
            <p className="muted small">{a.line}</p>
            <div className="record-line" title="Your own record in this area: what you proposed, got passed and delivered, and which way it leans. It follows you from office to office.">
              <span className="muted small">Your record here</span>
              <b className={`rec-grade ${record.score === undefined ? 'na' : record.score >= 72 ? 'good' : record.score < 48 ? 'bad' : ''}`}>{record.letter}</b>
              <StanceBar lean={record.lean} blank={record.score === undefined} />
              <span className="small">{record.stance}</span>
            </div>
            <TrendChart points={series} label={a.name} />
            </section>

            {metrics.length > 0 && (
              <section>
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
              </section>
            )}

            <section>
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
            </section>
            {lobbies.length > 0 && (
              <section>
                <h3>Those with a stake</h3>
                {lobbies.map((L) => (
                  <div key={L.id} className="metric-row">
                    <span>{L.name}</span>
                    <Bar value={L.content / 100} tone="auto" />
                    <b>{L.content.toFixed(0)}</b>
                    <span className="muted small">{relWord(L.rel)}</span>
                  </div>
                ))}
              </section>
            )}

            {districts && (
              <section>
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
              </section>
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
          </div>
          </div>
        )}
        {view === 'history' && <div className="area-page"><AreaHistory state={state} area={area} /></div>}
        {view === 'opinion' && <div className="area-page"><AreaOpinion state={state} area={area} update={update} /></div>}

        {view === 'new' && (
        <div className={`area-body proposals${valid ? ' has-detail' : ''}${curSub ? ' has-sub' : ''}`}>

          <section className="area-measures">
            {!curSub ? (
              <>
                <div className="systems-head">
                  <h3>{a.name} at a glance</h3>
                  <p className="muted small">Each part with where it stands. Open one to see everything you can do about it.</p>
                </div>
                <div className="systems">
                  {subs.map((x) => {
                    const mine = levers.filter((l) => subOf(l, metrics) === x.id);
                    const v = x.metric ? city.met?.[x.metric.id] : undefined;
                    const r = x.metric ? st?.metric[x.metric.id] : undefined;
                    const inPlace = mine.filter((l) => activeIn(place, city, l) > 0);
                    const building = (city.works ?? []).filter((w) => mine.some((l) => baseOf(w.leverId) === l.id)).length;
                    const before = state.proposals.filter((p) => (p.status === 'pending' || p.status === 'desk') && mine.some((l) => baseOf(p.leverId) === l.id)).length;
                    return (
                      <div key={x.id} className="system-card">
                        <div className="system-top">
                          <div>
                            <strong>{x.name}</strong>
                            <div className="muted small">{x.line}</div>
                          </div>
                          {v !== undefined && <span className={`ind-value ${scoreTone(v)}`}>{v.toFixed(0)}</span>}
                        </div>
                        {v !== undefined && <div className="meter"><i style={{ width: `${v}%` }} /></div>}
                        <div className="small system-facts">
                          {r && <span><b>{rankLabel(r)}</b> {where}</span>}
                          <span>{inPlace.length ? `${inPlace.length} of ${mine.length} measures in use` : `${mine.length} measure${mine.length === 1 ? '' : 's'}, none in use`}</span>
                          {building > 0 && <span className="gold-text">{building} being built</span>}
                          {before > 0 && <span className="gold-text">{before} before {theBody(place)}</span>}
                        </div>
                        {inPlace.length > 0 && <div className="small muted system-list">{inPlace.slice(0, 4).map((l) => l.name).join(' · ')}{inPlace.length > 4 ? ` · and ${inPlace.length - 4} more` : ''}</div>}
                        <button className="btn small" disabled={!mine.length} onClick={() => { play('click'); setSub(x.id); }}>See details</button>
                      </div>
                    );
                  })}
                </div>
                {!levers.length && <p className="muted">Nothing here is yours to change at this level.</p>}
              </>
            ) : (
              <>
                <div className="sub-head">
                  <button className="link" onClick={() => { setSub(undefined); setPlanFor(undefined); setSel(undefined); }}>‹ All of {a.name.toLowerCase()}</button>
                  <h3>{curSub.name}</h3>
                  {curSub.metric && <span className={`ind-value ${scoreTone(city.met?.[curSub.metric.id] ?? 0)}`}>{(city.met?.[curSub.metric.id] ?? 0).toFixed(0)}</span>}
                </div>
                {CATS.map((cat) => {
                  const list = shown.filter((l) => category(l) === cat);
                  if (!list.length) return null;
                  return (
                    <div key={cat} className="measure-group">
                      <h3>{cat} <span className="muted small">{CAT_LINE[cat]}</span></h3>
                      {list.map((l) => l.design ? (
                        <DesignRow key={l.id} state={state} lever={l} active={planFor === l.id} onOpen={() => plan(l.id)} />
                      ) : (plannable(l) && place.level !== 'nation') || l.kind === 'project' ? (
                        <PlanRow key={l.id} state={state} lever={l} active={planFor === l.id} onPlan={() => plan(l.id)} />
                      ) : (
                        <Measure key={l.id} state={state} lever={l} sel={sel} onPick={pick} cost={l.fund ? fin.depts[l.fund] : undefined}
                          open={!!open[l.id] || (!!sel && leverDef(sel.leverId).base === l.id)} toggle={() => setOpen({ ...open, [l.id]: !open[l.id] })} />
                      ))}
                    </div>
                  );
                })}
              </>
            )}
          </section>

          <aside className="area-detail">
            {valid && <button className="link phone-only area-back-btn" onClick={() => setSel(undefined)}>‹ Back to the list</button>}
            {valid ? <Detail state={state} update={update} lever={selLever!} to={sel!.to} done={() => setSel(undefined)} onBills={onBills} />
              : <Hint state={state} area={area} jump={(leverId, to) => { const l = leverDef(leverId); const b = l.change ? leverDef(l.change.base) : l.base ? leverDef(l.base) : l; setSub(subOf(b, metrics)); if ((plannable(b) && place.level !== 'nation') || b.kind === 'project' || b.design) plan(b.id); else setSel({ leverId, to }); }} />}
          </aside>
        </div>
        )}
      </div>
      {planFor && (
        <MeasureWindow back={curSub?.name ?? a.name} area={a.name} base={leverDef(planFor)} onClose={() => setPlanFor(undefined)}>
          {leverDef(planFor).design
            ? <Designer key={planFor} state={state} update={update} base={leverDef(planFor)} detail={(id) => <Detail key={id} state={state} update={update} lever={leverDef(id)} to={1} done={() => setPlanFor(undefined)} onBills={onBills} />} />
            : <Planner key={planFor} state={state} update={update} base={leverDef(planFor)} done={() => setPlanFor(undefined)} onBills={onBills} />}
        </MeasureWindow>
      )}
    </div>
  );
}

/** A measure being designed or planned gets the whole screen: the choices on the left, what they would do on the right. */
function MeasureWindow({ back, area, base, onClose, children }: { back: string; area: string; base: Lever; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="measure-win" role="dialog" aria-modal="true" aria-label={base.name}>
      <header className="mw-head">
        <button className="link mw-back" onClick={onClose}>‹ Back to {back.toLowerCase()}</button>
        <div className="mw-title">
          <div className="eyebrow">{area} · {back}</div>
          <h2>{base.name}</h2>
          <p className="muted">{base.line}{base.hint ? ` ${base.hint}` : ''}</p>
        </div>
        <button className="mw-close" aria-label="Close" onClick={onClose}>×</button>
      </header>
      <div className="mw-body">{children}</div>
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
      <p className="muted small">Open a part of the area with “See details”. Initiatives, facilities and building projects are planned: where, how much, how well and how fast. For the rest, the filled oval is what is in force. Pick another to see who supports it, what it should do and what it costs. Putting it forward earns a little credit with those who want it; getting it passed earns a lot.</p>
      {pend.length > 0 && <h3>Before {theBody(place)}</h3>}
      {pend.map((p) => (
        <div key={p.uid} className="small hint-row"><strong>{leverDef(p.leverId).name}</strong>{isPlan(p.leverId) ? '' : `: “${leverDef(p.leverId).options[p.to]!.label}”`}, from {sponsorName(state, p.sponsor)}. Vote {formatDay(p.voteDay, false)}.</div>
      ))}
      {works.length > 0 && <h3>Being built</h3>}
      {works.map((w, i) => <WorkRow key={`${w.leverId}-${i}`} state={state} w={w} />)}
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

function Detail({ state, update, lever, to, done, onBills }: { state: GameState; update: Update; lever: Lever; to: number; done: () => void; onBills?: () => void }) {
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
  if (out.capital > 0) chips.push({ text: out.rate > 0 ? `${money(out.capital)} to set up: ${money(out.rate / 12)} a month for ${out.months} months` : `${money(out.capital)} to build, borrowed`, good: false });
  if (out.months > 0) chips.push({ text: `Opens in about ${out.months} months`, good: true });
  if (Math.abs(out.dBuild) >= 0.0005) chips.push({ text: `Home building ${signed(out.dBuild * 100, 1)}% a year`, good: out.dBuild > 0 });
  if (Math.abs(out.dDemand) >= 0.0005) chips.push({ text: `Housing demand ${signed(out.dDemand * 100, 1)}% a year`, good: false });
  if (Math.abs(out.dRent) >= 0.5) chips.push({ text: `Rents ${signed(out.dRent, 0)}`, good: out.dRent < 0 });
  if (Math.abs(out.dHomeless) >= 0.5) chips.push({ text: `Homelessness ${signed(out.dHomeless, 0)}`, good: out.dHomeless < 0 });
  const wants = Object.entries(wantsOf(state, lever.id, to, sup)).filter(([, w]) => Math.abs(w) >= 1).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 5);
  const deals = (state.offers ?? []).filter((o) => o.accepted && o.leverId === lever.id);
  const district = lever.districtId ? place.districts.find((d) => d.id === lever.districtId) : undefined;
  const bonus = billBonus(state, lever.area);
  const know = skillName(knowledgeFor(lever.area)).toLowerCase();
  const facility = lever.kind === 'facility';
  const title = facility ? `${from < to ? 'Open' : 'Close'} one${district ? ` in ${district.name}` : ''}` : `${a.label} → ${b.label}`;
  const [more, setMore] = useState(false);
  const forecast = useMemo(() => forecastChange(state, lever.id, to, mayor ? 0.8 + TUNING.proposeCredit : 0.8), [state, lever.id, to, mayor]);
  const range = useMemo(() => costRange(state, lever.id, to), [state, lever.id, to]);

  return (
    <>
      <div className="eyebrow">{lever.plan ? `${leverDef(lever.plan.base).name} · your plan` : lever.fund ? fundNames(place)[lever.fund] : lever.base ? leverDef(lever.base).name : lever.name}{district && !facility ? ` · ${district.name} only` : ''}</div>
      <h2 className="change-title">{lever.plan ? cap(lever.name.slice(lever.name.indexOf(': ') + 2)) : facility ? title : <><span className="muted">{a.label}</span> → {b.label}</>}</h2>
      {(b.note || lever.hint) && <p className="muted small">{b.note ? `${b.note.replace(/\.$/, '')}. ` : ''}{lever.hint ?? ''}</p>}

      <CostBox r={range} />
      <h3>Who it moves</h3>
      <Backers state={state} forecasts={[forecast]} />
      <DistrictArrows state={state} f={forecast} />
      <div className="support-line small">
        <span className={`support-num-sm ${mine >= 0.55 ? 'good-text' : mine < 0.45 ? 'bad-text' : ''}`}>{pct(mine)}</span> {mayor ? `of ${place.name} in favor` : `of your ${unitName(place)} in favor`}
        <button className="link small" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Hide the details' : 'Info: services, money, groups, interests'}</button>
      </div>
      {more && (
        <div className="detail-more">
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

        </div>
      )}

      <h3>{cap(theBody(place))}</h3>
      <WhipBar rows={council.rows} expected={council.expectedYes} you={!mayor} total={council.total} need={council.majority} />
      {Math.abs(bonus) >= 0.04 && <p className="small muted">{bonus > 0 ? `Your ${know} and oratory win it extra votes.` : `Your ${know} and oratory cost it votes: the members are not convinced you know the subject.`}</p>}
      {asks.map((r) => <div key={r.id} className="small gold-text">★ {requestWho(state, r)} asked for this.</div>)}
      {deals.map((o) => <div key={o.id} className="small gold-text">★ {o.block ? `You took money from ${lobbyName(place, o.lobbyId)} to stop this.` : `You took money from ${lobbyName(place, o.lobbyId)} to get this done by ${formatDay(o.deadline, false)}.`}</div>)}

      <div className="detail-actions">
        <AddToBill state={state} update={update} leverId={lever.id} to={to} onBills={onBills} />
        {mayor && (
          <button className="btn danger" disabled={!!err || state.stats.pc < TUNING.decreeCost} title={err ?? (state.stats.pc < TUNING.decreeCost ? 'Not enough political capital' : '')}
            onClick={() => { play('stamp'); update(decree(state, lever.id, to)); done(); }}>
            Decree it today
            <small>{TUNING.decreeCost} capital · {bodyName(place)} anger +{Math.round(pre!.anger)}{lever.purse ? ' · may be struck down' : ''}</small>
          </button>
        )}
      </div>
      {err && <p className="small bad-text">{err}</p>}
      {mayor && state.politics.anger >= 25 && <p className="small bad-text">{cap(theBody(place))}’s anger is {Math.round(state.politics.anger)} of 100. Censure at {TUNING.angerCensure}, removal proceedings at {TUNING.angerRemoval}.</p>}
    </>
  );
}

// ---------- the parts of an area, and planning ----------

/** Measures that are planned (where, how much, how well, how fast) and not switched. */
const plannable = (l: Lever) => l.kind === 'initiative' || l.kind === 'facility';
const baseOf = (id: string) => (isPlan(id) ? parsePlan(id).base : isChange(id) ? parseChange(id).base : (leverDef(id).base ?? id));

/** Which part of its area a measure mostly belongs to: the finer score it moves most. */

/** How much of a measure is in use: districts reached, sites open, or simply on. */
function activeIn(place: ReturnType<typeof placeOf>, city: GameState['city'], l: Lever): number {
  if (plannable(l) && place.level !== 'nation') return zonesOf(place, l.id).filter((z) => (city.settings[z.id] ?? z.def) > (l.kind === 'facility' ? -1 : 0)).length;
  return (city.settings[l.id] ?? l.def) !== l.def || (l.kind === 'project' && (city.settings[l.id] ?? 0) > 0) ? 1 : 0;
}

/** Where you stand, from progressive on the left to conservative on the right. */
export function StanceBar({ lean, blank }: { lean: number; blank?: boolean }) {
  return (
    <span className={`stance${blank ? ' blank' : ''}`} role="img" aria-label={blank ? 'No record yet' : `${Math.round(Math.abs(lean) * 100)}% toward ${lean < 0 ? 'progressive' : 'conservative'}`}>
      <i style={{ left: `${50 + 50 * lean}%` }} />
    </span>
  );
}

/** A planned measure in the list: where it stands, and the way in to planning it. */
function PlanRow({ state, lever, active, onPlan }: { state: GameState; lever: Lever; active: boolean; onPlan: () => void }) {
  const place = placeOf(state);
  const city = state.city;
  const why = unavailable(place, lever);
  const project = lever.kind === 'project';
  const zones = project ? [] : zonesOf(place, lever.id);
  const work = (city.works ?? []).find((w) => baseOf(w.leverId) === lever.id);
  const pend = state.proposals.find((p) => (p.status === 'pending' || p.status === 'desk') && baseOf(p.leverId) === lever.id);
  const asks = state.politics.requests.filter((r) => baseOf(r.leverId) === lever.id).length;
  const levels = zones.map((z) => city.settings[z.id] ?? z.def);
  const reached = levels.filter((x) => x > 0).length;
  const top = zones[0] ? zones[0].options.length - 1 : 1;
  const sites = lever.kind === 'facility' ? sitePlan(place, lever) : undefined;
  const built = project && (city.settings[lever.id] ?? 0) > 0;
  let status: string;
  if (project) status = built ? 'Built and running' : 'Not built';
  else if (sites) status = `${levels.reduce((a, b) => a + b, 0) * sites.unit} open`;
  else if (!reached) status = 'Not started';
  else {
    const most = Math.max(...levels);
    status = `${reached === zones.length ? `Every ${unitName(place)}` : `${reached} of ${zones.length} ${unitName(place)}s`} · up to “${zones[0]!.options[most]!.label.toLowerCase()}”`;
  }
  return (
    <div className={`lever measure plan-row ${active ? 'active' : ''} ${why ? 'off' : ''}`}>
      <div className="lever-top">
        <div>
          <strong>{lever.name}</strong>
          <span className="muted small"> {lever.line}</span>
        </div>
        <span className="lever-cost">{status}</span>
      </div>
      {why && <div className="small muted">{why}.</div>}
      {!why && !project && !sites && (
        <div className="reach" aria-hidden="true">
          {zones.map((z, i) => (
            <span key={z.id} className="reach-cell" title={`${place.districts.find((d) => d.id === z.districtId)?.name}: ${z.options[levels[i]!]!.label}`}>
              {Array.from({ length: top }, (_, k) => <i key={k} className={k < levels[i]! ? 'on' : ''} />)}
            </span>
          ))}
        </div>
      )}
      {!why && (
        <div className="plan-row-foot">
          <button className="btn small" disabled={!!work || built} onClick={onPlan} title={work ? 'Wait until the work under way is finished' : undefined}>
            {project ? (built ? 'Built' : 'Plan it') : reached || sites ? 'Expand or change' : 'Plan it'}
          </button>
          {work && <span className="small gold-text">Being built · done around {formatDay(work.done, false)}</span>}
          {pend && <span className="small gold-text">Before {theBody(place)} · vote {formatDay(pend.voteDay, false)}</span>}
          {asks > 0 && <span className="tag gold">{asks} request{asks > 1 ? 's' : ''}</span>}
          {lever.needs && <span className="small muted">Needs {leverDef(lever.needs.base).name.toLowerCase()} first</span>}
        </div>
      )}
    </div>
  );
}

/** Put a plan together: where and how far, who delivers it, how well, how fast. What it would do is shown underneath. */
function Planner({ state, update, base, done, onBills }: { state: GameState; update: Update; base: Lever; done: () => void; onBills?: () => void }) {
  const place = placeOf(state);
  const city = state.city;
  const project = base.kind === 'project';
  const zones = project ? [] : zonesOf(place, base.id);
  const now = (d: string) => (d === '*' ? (city.settings[base.id] ?? 0) : (city.settings[zoneId(base.id, place, d)] ?? leverDef(zoneId(base.id, place, d)).def));
  const [levels, setLevels] = useState<Record<string, number>>(() => (project ? { '*': 1 } : Object.fromEntries(zones.map((z) => [z.districtId!, now(z.districtId!)]))));
  const [mode, setMode] = useState(0);
  const [quality, setQuality] = useState(1);
  const [pace, setPace] = useState(1);
  const modes = modesOf(base);
  const pi = primaryInd(base);
  const sites = base.kind === 'facility' ? sitePlan(place, base) : undefined;
  const top = zones[0] ? zones[0].options.length - 1 : 1;
  const set = (d: string, v: number) => { play('click'); setLevels({ ...levels, [d]: v }); };
  // How far each district can use it, when it leans on something else being there.
  const eff = (d: string) => (base.needs && d !== '*' ? reach(city.settings[zoneId(base.needs.base, place, d)] ?? 0, base.needs.level) : 1);
  const steps: PlanSpec['steps'] = Object.entries(levels).filter(([d, v]) => v !== now(d)).map(([d, v]) => ({ d, from: now(d), to: v, eff: v > now(d) && eff(d) < 0.995 ? Math.round(eff(d) * 100) / 100 : undefined }));
  const spec: PlanSpec = { base: base.id, placeId: place.id, steps, mode, quality, pace };
  const id = steps.length ? planId(spec) : undefined;
  const thin = base.needs ? Object.entries(levels).filter(([d, v]) => v > now(d) && eff(d) < 0.995).map(([d]) => place.districts.find((x) => x.id === d)?.name ?? d) : [];
  const allTo = project ? 0 : Math.max(...Object.values(levels));
  const grows = steps.some((x) => x.to > x.from);

  return (
    <div className="planner mw-grid">
      <div className="mw-controls">

      {!project && (
        <>
          <h3>Where, and how far</h3>
          {!sites && (
            <div className="plan-all">
              <span className="small">Set every {unitName(place)} to</span>
              <input type="range" min={0} max={top} step={1} value={allTo} aria-label={`Every ${unitName(place)}`} onChange={(e) => { play('click'); setLevels(Object.fromEntries(zones.map((z) => [z.districtId!, Number(e.target.value)]))); }} />
            </div>
          )}
          {zones.map((z) => {
            const d = place.districts.find((x) => x.id === z.districtId)!;
            const v = levels[d.id] ?? 0;
            const was = now(d.id);
            const need = needFactor(place, d.id, pi);
            return (
              <div key={z.id} className={`plan-zone ${v !== was ? 'changed' : ''}`}>
                <span className="zone-name">{d.name}{need >= 1.15 && <span className="tag bad" title="Worst off here: it does the most good">high need</span>}</span>
                {sites ? (
                  <span className="zone-count">
                    <button className="btn small" disabled={v <= 0} onClick={() => set(d.id, v - 1)} aria-label={`One fewer in ${d.name}`}>−</button>
                    <b>{v * sites.unit}</b>
                    <button className="btn small" disabled={v >= z.options.length - 1} onClick={() => set(d.id, v + 1)} aria-label={`One more in ${d.name}`}>+</button>
                  </span>
                ) : (
                  <input type="range" min={0} max={top} step={1} value={v} aria-label={d.name} onChange={(e) => set(d.id, Number(e.target.value))} />
                )}
                <span className={`small plan-level ${v > was ? 'good-text' : v < was ? 'bad-text' : 'muted'}`}>
                  {sites ? (v === was ? 'as now' : `${v > was ? '+' : '−'}${Math.abs(v - was) * sites.unit}`) : z.options[v]!.label}
                  {!sites && v !== was && <span className="muted"> (now: {z.options[was]!.label.toLowerCase()})</span>}
                </span>
              </div>
            );
          })}
          {!sites && <p className="muted small">From “{zones[0]?.options[1]?.label.toLowerCase()}” to “{zones[0]?.options[top]?.label.toLowerCase()}”. The first step does the most for the money; you can come back and extend it next year.</p>}
        </>
      )}

      {thin.length > 0 && base.needs && (
        <p className="small bad-text">
          {base.needs.why}. In {thin.join(', ')} there is not enough of {leverDef(base.needs.base).name.toLowerCase()} yet (it needs “{zones[0] ? leverDef(zoneId(base.needs.base, place, zones[0].districtId!)).options[base.needs.level]?.label.toLowerCase() : ''}”): it would open at about {Math.round(Math.min(...Object.keys(levels).filter((d) => levels[d]! > now(d)).map(eff)) * 100)}% of what it could, and may flop.
        </p>
      )}

      {grows && modes.length > 1 && (
        <>
          <h3>Who delivers it</h3>
          <div className="plan-opts">
            {modes.map((m, i) => (
              <button key={m.name} className={`choice ${mode === i ? 'on' : ''}`} onClick={() => { play('click'); setMode(i); }}>
                <strong>{m.name}</strong>
                <span className="muted small">{m.note}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {grows && (
        <>
          <h3>How well, and how fast</h3>
          <div className="plan-seg" role="group" aria-label="Quality">
            {QUALITY.map((q, i) => <button key={q.name} className={`opt mini ${quality === i ? 'cur' : ''}`} title={q.note} onClick={() => { play('click'); setQuality(i); }}>{q.name}</button>)}
          </div>
          <p className="muted small">{QUALITY[quality]!.note}</p>
          <div className="plan-seg" role="group" aria-label="Pace">
            {PACE.map((p, i) => <button key={p.name} className={`opt mini ${pace === i ? 'cur' : ''}`} title={p.note} onClick={() => { play('click'); setPace(i); }}>{p.name}</button>)}
          </div>
          {PACE[pace]!.note && <p className="muted small">{PACE[pace]!.note}</p>}
        </>
      )}

      </div>
      <div className="mw-verdict">
        {id ? <Detail state={state} update={update} lever={leverDef(id)} to={1} done={done} onBills={onBills} /> : <p className="muted plan-empty">Move a {project ? 'setting' : unitName(place)} to see what it would cost, who it would please and anger, and how {theBody(place)} would vote.</p>}
      </div>
    </div>
  );
}
