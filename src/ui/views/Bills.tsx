// Your bills, from first piece to law. Put pieces in, name the residents the bill is for, and
// watch each group's reaction build up as pieces go in (color and arrows; exact numbers only come
// after the fact). Then draft it, release it (quietly or with the press), make the case while the
// members study it, and see it through the vote.
import { useMemo, useState } from 'react';
import { formatDay } from '../../engine/calendar';
import { placeOf } from '../../engine/core';
import { forecastChange, sumForecasts, type Forecast } from '../../engine/impact';
import { costRange, proposalRange, sumRanges } from '../../engine/budgetRisk';
import { Backers, CostBox } from '../Verdict';
import { targetLabel, targetView } from '../../engine/segments';
import {
  billSchedule, billStage, BILL_MAX, draftDays, draftError, dropBill, editBill, newBill, pitchBill, pitchError, PITCH_ENERGY,
  proposalStage, proposalTitle, releaseBill, releaseError, startDrafting, TUNING, whip,
} from '../../engine/sim';
import type { Bill, GameState, Proposal, Target } from '../../engine/types';
import { leverDef } from '../../world/levers';
import { DIMS, type DimId } from '../../world/people';
import { cap, theBody } from '../../world/places';
import { changeLabel, councilForecast } from '../../world/politics';
import { play } from '../audio';
import { WhipBar } from '../bits';
import { DistrictArrows } from '../DistrictArrows';
import type { Update } from '../Game';
import { Gavel, History, PenLine, Plus } from 'lucide-react';
import { Hint, PageTabs, usePageTab } from '../kit';
import { Heat, HeatLegend } from '../viz';

const fromOf = (state: GameState, leverId: string) => state.city.settings[leverId] ?? leverDef(leverId).def;
const credit = (state: GameState) => (state.seat === 'mayor' ? 0.8 : 0.5);

export function BillsView({ state, update, openArea }: { state: GameState; update: Update; openArea: () => void }) {
  const bills = state.bills ?? [];
  const live = state.proposals.filter((p) => p.sponsor === 'player' && p.clauses && ['study', 'agenda', 'vote', 'waiting'].includes(proposalStage(state, p)));
  const past = state.proposals.filter((p) => p.sponsor === 'player' && p.clauses && ['law', 'failed'].includes(proposalStage(state, p))).slice(-8).reverse();
  const [selRaw, setSel] = useState<number>();
  const [tab, setTabRaw] = usePageTab<'writing' | 'live' | 'past'>('bills', bills.length || !live.length ? 'writing' : 'live');
  const setTab = (t: 'writing' | 'live' | 'past') => { setTabRaw(t); setSel(undefined); };
  const firstOf = tab === 'writing' ? bills[bills.length - 1]?.uid : tab === 'live' ? live[0]?.uid : past[0]?.uid;
  const sel = selRaw !== undefined && (bills.some((b) => b.uid === selRaw) || state.proposals.some((p) => p.uid === selRaw)) ? selRaw : firstOf;
  const bill = bills.find((b) => b.uid === sel);
  const prop = !bill ? state.proposals.find((p) => p.uid === sel) : undefined;
  const add = () => {
    play('click');
    const next = newBill(state);
    update(next);
    setTabRaw('writing');
    setSel(next.bills![next.bills!.length - 1]!.uid);
  };

  return (
    <>
    <PageTabs label="Bills" value={tab} onChange={setTab} tabs={[
      { id: 'writing', name: 'Being written', icon: PenLine, count: bills.length || undefined },
      { id: 'live', name: `Before ${theBody(placeOf(state))}`, icon: Gavel, count: live.length || undefined },
      { id: 'past', name: 'Earlier', icon: History, count: past.length || undefined },
    ]} />
    <div className="bills tab-body" key={tab}>
      <aside className="bill-list">
        <div className="bill-list-head">
          <button className="btn small primary" onClick={add}><Plus size={15} aria-hidden="true" /> New bill</button>
        </div>
        {tab === 'writing' && (
          <>
            {!bills.length && <p className="muted small">None yet. Open an area, pick a measure, and choose <b>Add to bill</b>.</p>}
            {bills.map((b) => (
              <button key={b.uid} className={`bill-item ${b.uid === sel ? 'on' : ''}`} onClick={() => setSel(b.uid)}>
                <strong>{b.title}</strong>
                <span className="small muted">{b.clauses.length} piece{b.clauses.length === 1 ? '' : 's'} · {stageWord(state, b)}</span>
              </button>
            ))}
          </>
        )}
        {tab === 'live' && (
          <>
            {!live.length && <p className="muted small">None.</p>}
            {live.map((p) => (
              <button key={p.uid} className={`bill-item ${p.uid === sel ? 'on' : ''}`} onClick={() => setSel(p.uid)}>
                <strong>{proposalTitle(p)}</strong>
                <span className="small muted">{STAGE_NAME[proposalStage(state, p)]} · vote {formatDay(p.voteDay, false)}</span>
              </button>
            ))}
          </>
        )}
        {tab === 'past' && (
          <>
            {!past.length && <p className="muted small">None.</p>}
            {past.map((p) => (
              <button key={p.uid} className={`bill-item ${p.uid === sel ? 'on' : ''}`} onClick={() => setSel(p.uid)}>
                <strong>{proposalTitle(p)}</strong>
                <span className={`small ${p.status === 'passed' ? 'good-text' : 'bad-text'}`}>{p.status === 'passed' ? `Law · ${p.result?.yes}–${p.result?.no}` : p.result ? `Failed · ${p.result.yes}–${p.result.no}` : 'Withdrawn'}</span>
              </button>
            ))}
          </>
        )}
      </aside>
      <section className="bill-main">
        {bill ? <BillEditor key={bill.uid} state={state} update={update} bill={bill} openArea={openArea} onDrop={() => setSel(undefined)} />
          : prop ? <BillTracker state={state} update={update} p={prop} />
          : (
            <div className="bill-empty">
              <h2>Write a bill</h2>
              <p className="muted">One vote for several changes from any area. Members judge it as a whole.</p>
              <Hint label="The five steps"><ol className="small">
                <li><b>Write</b>: add up to {BILL_MAX} pieces, and the groups of residents you are writing it for.</li>
                <li><b>Draft</b>: the lawyers take two weeks for a small bill, up to three months for a big one.</li>
                <li><b>Release</b>: to the council only, or to the press as well. A popular bill gains from going public; an unpopular one loses.</li>
                <li><b>Study</b>: members get two weeks. It goes on the agenda the week before the vote. Lobby them and make your case meanwhile.</li>
                <li><b>Vote</b>, and if it passes, it takes effect a week later.</li>
              </ol></Hint>
              <button className="btn primary" onClick={add}>Start a bill</button>
            </div>
          )}
      </section>
    </div>
    </>
  );
}

const STAGE_NAME = { study: 'Members studying it', agenda: 'On the agenda', vote: 'Vote today', waiting: 'Passed: takes effect soon', law: 'Law', failed: 'Failed' } as const;
function stageWord(state: GameState, b: Bill) {
  const s = billStage(state, b);
  return s === 'open' ? 'being written' : s === 'drafting' ? `drafting until ${formatDay(b.ready!, false)}` : 'draft ready';
}

/** Each piece's forecast, and the whole bill's. */
function useForecasts(state: GameState, pieces: { leverId: string; to: number }[]) {
  return useMemo(() => {
    const each = pieces.map((k) => forecastChange(state, k.leverId, k.to, credit(state)));
    return { each, all: sumForecasts(each) };
  }, [state, pieces]);
}

function BillEditor({ state, update, bill, openArea, onDrop }: { state: GameState; update: Update; bill: Bill; openArea: () => void; onDrop: () => void }) {
  const stage = billStage(state, bill);
  const { each, all } = useForecasts(state, bill.clauses);
  const council = bill.clauses.length ? councilForecast(state, { leverId: bill.clauses[0]!.leverId, to: bill.clauses[0]!.to, sponsor: 'player', clauses: bill.clauses }) : undefined;
  const loud = bill.clauses.length ? councilForecast(state, { leverId: bill.clauses[0]!.leverId, to: bill.clauses[0]!.to, sponsor: 'player', clauses: bill.clauses, public: true }) : undefined;
  const dErr = draftError(state, bill);
  const rErr = releaseError(state, bill);
  const when = billSchedule(state.day);
  const days = draftDays(bill.clauses);
  const [title, setTitle] = useState(bill.title);
  const setTargets = (targets: Target[]) => update(editBill(state, bill.uid, { targets }));

  return (
    <>
      <div className="bill-head">
        <input className="bill-title" value={title} aria-label="Name of the bill" maxLength={80} disabled={stage !== 'open'}
          onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== bill.title && update(editBill(state, bill.uid, { title }))} />
        <Steps state={state} bill={bill} />
      </div>

      <h3>Pieces <span className="muted small">{bill.clauses.length} of {BILL_MAX}</span></h3>
      {!bill.clauses.length && <p className="muted small">No pieces yet. <button className="link" onClick={openArea}>Open an area of government</button> and choose <b>Add to bill</b> on any measure.</p>}

      <Matrix state={state} pieces={bill.clauses.map((k) => ({ ...k, from: fromOf(state, k.leverId) }))} each={each} all={all} targets={bill.targets}
        onRemove={stage === 'open' ? (i) => update(editBill(state, bill.uid, { remove: i })) : undefined}
        onRemoveTarget={(i) => setTargets(bill.targets.filter((_, j) => j !== i))} />

      <TargetBuilder state={state} onAdd={(t) => setTargets([...bill.targets, t])} />

      {bill.clauses.length > 0 && (
        <>
          <h3>What the whole bill costs</h3>
          <CostBox r={sumRanges(bill.clauses.map((k) => costRange(state, k.leverId, k.to)))} />
          <h3>Who it moves</h3>
          <Backers state={state} forecasts={each} />
        </>
      )}
      {bill.clauses.length > 0 && <DistrictArrows state={state} f={all} title="The whole bill, by district" />}

      {council && loud && (
        <>
          <h3>{cap(theBody(placeOf(state)))} today</h3>
          <WhipBar rows={council.rows} expected={council.expectedYes} you={state.seat === 'council'} total={council.total} need={council.majority} />
          <p className="small muted">
            Expected Yes votes: about {council.expectedYes.toFixed(1)} of {council.total} if released quietly, {loud.expectedYes.toFixed(1)} with the press.
            {bill.clauses.length > 3 && ' Members distrust long bills a little: each piece past the third costs some support.'}
          </p>
        </>
      )}

      <div className="detail-actions">
        {stage === 'open' && (
          <button className="btn primary" disabled={!!dErr} title={dErr} onClick={() => { play('stamp'); update(startDrafting(state, bill.uid)); }}>
            Send to drafting
            <small>{bill.clauses.length ? `about ${Math.round(days / 7)} weeks · ready ${formatDay(state.day + days, false)}` : 'add pieces first'}</small>
          </button>
        )}
        {stage !== 'open' && (
          <>
            <button className="btn primary" disabled={!!rErr} title={rErr} onClick={() => { play('stamp'); update(releaseBill(state, bill.uid, false)); }}>
              Release quietly
              <small>{TUNING.proposeCost} capital · to {theBody(placeOf(state))} only</small>
            </button>
            <button className="btn" disabled={!!rErr} title={rErr} onClick={() => { play('stamp'); update(releaseBill(state, bill.uid, true)); }}>
              Release with the press
              <small>{TUNING.proposeCost} capital · public pressure on the vote</small>
            </button>
          </>
        )}
        <button className="btn ghost" onClick={() => { play('click'); update(dropBill(state, bill.uid)); onDrop(); }}>Drop it</button>
      </div>
      {stage === 'open' && dErr && bill.clauses.length > 0 && <p className="small bad-text">{dErr}</p>}
      {stage !== 'open' && rErr && <p className="small muted">{rErr}</p>}
      {stage !== 'open' && !rErr && <p className="small muted">Released today: members study it until {formatDay(when.studyUntil, false)}, on the agenda {formatDay(when.agenda, false)}, voted {formatDay(when.vote, false)}, in force {formatDay(when.effective, false)} if it passes.</p>}
    </>
  );
}

/** The road of a bill, with today marked. */
function Steps({ state, bill, p }: { state: GameState; bill?: Bill; p?: Proposal }) {
  const steps: { name: string; when?: string; at: boolean; done: boolean }[] = [];
  const st = bill ? billStage(state, bill) : undefined;
  const ps = p ? proposalStage(state, p) : undefined;
  const d = (x?: number) => (x === undefined ? undefined : formatDay(x, false));
  steps.push({ name: 'Write', at: st === 'open', done: !!p || st !== 'open' });
  steps.push({ name: 'Draft', when: bill?.ready ? `ready ${d(bill.ready)}` : undefined, at: st === 'drafting', done: !!p || st === 'ready' });
  steps.push({ name: 'Release', at: st === 'ready', done: !!p });
  steps.push({ name: 'Study', when: p ? `to ${d(p.introduced + 14)}` : undefined, at: ps === 'study', done: !!ps && ps !== 'study' });
  steps.push({ name: 'Agenda', when: p ? d(p.voteDay - 6) : undefined, at: ps === 'agenda', done: !!ps && ['vote', 'waiting', 'law', 'failed'].includes(ps) });
  steps.push({ name: 'Vote', when: p ? d(p.voteDay) : undefined, at: ps === 'vote', done: !!ps && ['waiting', 'law', 'failed'].includes(ps) });
  steps.push({ name: ps === 'failed' ? 'Failed' : 'In force', when: p?.effective ? d(p.effective) : undefined, at: ps === 'waiting', done: ps === 'law' });
  return (
    <ol className="bill-steps" aria-label="Where the bill stands">
      {steps.map((s) => (
        <li key={s.name} className={`${s.done ? 'done' : ''} ${s.at ? 'at' : ''}`} aria-current={s.at ? 'step' : undefined}>
          <b>{s.name}</b>
          {s.when && <span className="small muted">{s.when}</span>}
        </li>
      ))}
    </ol>
  );
}

/**
 * Who gains and who loses, piece by piece: rows are the groups you aim at (and everyone), columns
 * the pieces and the whole bill. Color and arrows only: the exact numbers come after the fact.
 */
function Matrix({ state, pieces, each, all, targets, onRemove, onRemoveTarget }: {
  state: GameState; pieces: { leverId: string; from: number; to: number }[]; each: Forecast[]; all: Forecast; targets: Target[];
  onRemove?: (i: number) => void; onRemoveTarget?: (i: number) => void;
}) {
  const rows = useMemo(() => [{}, ...targets].map((t) => ({
    t,
    now: targetView(state, t, []),
    pieces: each.map((f) => targetView(state, t, [f]).effect),
    whole: targetView(state, t, [all]).effect,
  })), [state, targets, each, all]);
  if (!pieces.length && !targets.length) return null;
  return (
    <div className="matrix-wrap">
      <table className="matrix">
        <thead>
          <tr>
            <th scope="col" className="mx-who">Residents</th>
            <th scope="col" className="mx-num">Approve of you now</th>
            {pieces.map((k, i) => (
              <th key={k.leverId} scope="col" className="mx-piece" title={changeLabel(k.leverId, k.from, k.to)}>
                <span>{short(changeLabel(k.leverId, k.from, k.to))}</span>
                {onRemove && <button className="link small" aria-label={`Remove ${changeLabel(k.leverId, k.from, k.to)}`} onClick={() => { play('click'); onRemove(i); }}>remove</button>}
              </th>
            ))}
            {pieces.length > 1 && <th scope="col" className="mx-piece mx-all">Whole bill</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <th scope="row" className="mx-who">
                <span>{i === 0 ? 'Everyone' : targetLabel(state, r.t)}</span>
                <span className="small muted">{r.now.pop.toLocaleString()} · {Math.round(r.now.share * 100)}%</span>
                {i > 0 && onRemoveTarget && <button className="link small" onClick={() => onRemoveTarget(i - 1)}>remove</button>}
              </th>
              <td className="mx-num"><b>{Math.round(r.now.approval)}%</b></td>
              {r.pieces.map((v, j) => <td key={j}><Heat v={v} /></td>)}
              {pieces.length > 1 && <td className="mx-all"><Heat v={r.whole} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
      {pieces.length > 0 && <HeatLegend />}
    </div>
  );
}

const short = (s: string) => (s.length > 34 ? `${s.slice(0, 33)}…` : s);

/** Build a group to aim at: any segments of each breakdown, in any districts. */
function TargetBuilder({ state, onAdd }: { state: GameState; onAdd: (t: Target) => void }) {
  const place = placeOf(state);
  const [t, setT] = useState<Target>({});
  const [open, setOpen] = useState(false);
  const toggle = (dim: DimId | 'districts', id: string) => {
    const cur = (t[dim] ?? []) as string[];
    setT({ ...t, [dim]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };
  const view = useMemo(() => targetView(state, t, []), [state, t]);
  const empty = !Object.values(t).some((v) => v?.length);
  if (!open) return <button className="btn small" onClick={() => setOpen(true)}>+ Aim at a group of residents</button>;
  return (
    <div className="target-builder">
      <h3>Aim at a group <span className="muted small">pick any of each; leave a row empty for all</span></h3>
      {DIMS.map((dim) => (
        <div key={dim.id} className="tb-row">
          <span className="small muted">{dim.name}</span>
          <div className="chips">
            {dim.segs.map((s) => (
              <button key={s.id} className={`chip toggle ${t[dim.id]?.includes(s.id) ? 'on' : ''}`} aria-pressed={!!t[dim.id]?.includes(s.id)} onClick={() => toggle(dim.id, s.id)}>{s.name}</button>
            ))}
          </div>
        </div>
      ))}
      {place.districts.length > 1 && (
        <div className="tb-row">
          <span className="small muted">Where</span>
          <div className="chips">
            {place.districts.map((d) => (
              <button key={d.id} className={`chip toggle ${t.districts?.includes(d.id) ? 'on' : ''}`} aria-pressed={!!t.districts?.includes(d.id)} onClick={() => toggle('districts', d.id)}>{d.name}</button>
            ))}
          </div>
        </div>
      )}
      <p className="small"><b>{targetLabel(state, t)}</b>: {view.pop.toLocaleString()} people ({Math.round(view.share * 100)}% of {place.name}), {Math.round(view.approval)}% approve of you.</p>
      <div className="detail-actions">
        <button className="btn small primary" disabled={empty || !view.pop} onClick={() => { play('click'); onAdd(t); setT({}); setOpen(false); }}>Add this group</button>
        <button className="btn small ghost" onClick={() => { setT({}); setOpen(false); }}>Cancel</button>
      </div>
    </div>
  );
}

function BillTracker({ state, update, p }: { state: GameState; update: Update; p: Proposal }) {
  const pieces = p.clauses ?? [];
  const { each, all } = useForecasts(state, pieces);
  const stage = proposalStage(state, p);
  const w = whip(state, p);
  const err = pitchError(state, p);
  return (
    <>
      <div className="bill-head">
        <h2>{proposalTitle(p)}</h2>
        <span className={`tag ${p.public ? '' : 'muted'}`}>{p.public ? 'Public' : 'Released quietly'}</span>
        <Steps state={state} p={p} />
      </div>
      {p.result && <p className={p.status === 'passed' ? 'good-text' : 'bad-text'}><b>{p.status === 'passed' ? 'Passed' : 'Failed'} {p.result.yes}–{p.result.no}</b>{p.effective && !p.done ? `, in force ${formatDay(p.effective, false)}` : ''}</p>}
      <Matrix state={state} pieces={pieces} each={each} all={all} targets={p.targets ?? []} />
      {pieces.length > 0 && stage !== 'failed' && stage !== 'law' && <CostBox r={proposalRange(state, p)} revised={p.costX} />}
      {stage !== 'law' && stage !== 'failed' && pieces.length > 0 && <DistrictArrows state={state} f={all} title="The whole bill, by district" />}
      {(stage === 'study' || stage === 'agenda') && (
        <>
          <h3>The count</h3>
          <WhipBar rows={w.rows} expected={w.expectedYes} you={state.seat === 'council'} total={w.total} need={w.majority} />
          <div className="detail-actions">
            <button className="btn primary" disabled={!!err} title={err} onClick={() => { play('click'); update(pitchBill(state, p.uid)); }}>
              Make the case in the media
              <small>{PITCH_ENERGY} energy · once a week{p.public ? '' : ' · makes it public'}</small>
            </button>
          </div>
          {err && <p className="small muted">{err}</p>}
          <p className="small muted">Members feel their own district’s view of the bill more when you make your case: it helps where the bill is popular and hurts where it is not. To press one member, book <b>Lobby on a vote</b> or <b>Trade votes</b> in your calendar.</p>
        </>
      )}
    </>
  );
}
