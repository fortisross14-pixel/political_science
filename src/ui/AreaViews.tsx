// The other views of an area: what is before the council now, what was proposed before and how
// it went, and how the residents see the area (who cares, who is unhappy), plus the control that
// puts a change into one of your bills.
import { useMemo, useState } from 'react';
import { formatDay } from '../engine/calendar';
import { placeOf } from '../engine/core';
import { areaCare, areaDistricts, areaMood } from '../engine/insight';
import { slices } from '../engine/segments';
import {
  addClause, billStage, clauseError, editBill, newBill, piecesOf, proposalStage, proposalTitle, sponsorName, whip,
} from '../engine/sim';
import type { GameState, Proposal, Target } from '../engine/types';
import { GROUP_IDS } from '../world/groups';
import { leverDef } from '../world/levers';
import { cellsOf, DIMS, type DimId } from '../world/people';
import { theBody, unitName } from '../world/places';
import type { AreaId } from '../world/types';
import { play } from './audio';
import { Hint } from './kit';
import { Crosshair, Landmark, Users } from 'lucide-react';
import type { Update } from './Game';
import { approvalStyle, BubbleChart } from './viz';

const STAGE = { study: 'Members studying it', agenda: 'On the agenda', vote: 'Up for a vote', waiting: 'Passed: takes effect', law: 'Law', failed: 'Failed' } as const;

/** What touches this area now: before the council, on a desk, or passed and about to take effect. */
export function ActiveVotes({ state, list, onBills }: { state: GameState; list: Proposal[]; onBills?: () => void }) {
  return (
    <section className="active-votes">
      <h3>Active votes</h3>
      {!list.length && <p className="muted small">Nothing in this area is before {theBody(placeOf(state))} right now.</p>}
      {list.map((p) => {
        const stage = proposalStage(state, p);
        const w = p.status === 'pending' ? whip(state, p) : undefined;
        return (
          <div key={p.uid} className="vote-row">
            <div>
              <strong>{proposalTitle(p)}</strong>
              <div className="small muted">
                {sponsorName(state, p.sponsor)} · {p.status === 'desk' ? 'on your desk' : STAGE[stage]}
                {p.status === 'pending' && ` · vote ${formatDay(p.voteDay, false)}`}
                {stage === 'waiting' && p.effective && ` ${formatDay(p.effective, false)}`}
                {p.clauses && p.clauses.length > 1 && ` · ${p.clauses.length} pieces`}
              </div>
            </div>
            {w && <span className={`small ${w.expectedYes >= w.majority ? 'good-text' : 'bad-text'}`} title="Expected Yes votes against the votes needed">~{w.expectedYes.toFixed(1)} of {w.majority} needed</span>}
            {p.sponsor === 'player' && p.clauses && onBills && <button className="link small" onClick={onBills}>Open in Bills</button>}
          </div>
        );
      })}
    </section>
  );
}

/** Everything proposed in this area, newest first: who, the result, and your vote. */
export function AreaHistory({ state, area }: { state: GameState; area: AreaId }) {
  const rows = state.proposals
    .filter((p) => p.status !== 'pending' && piecesOf(p).some((k) => leverDef(k.leverId).area === area))
    .sort((a, b) => b.voteDay - a.voteDay);
  if (!rows.length) return <div className="empty-state"><Landmark size={34} aria-hidden /><b>No votes here yet</b><span className="muted small">Bills in this area will be listed here with how each vote went and how you voted.</span></div>;
  return (
    <div className="matrix-wrap">
      <table className="history">
        <thead>
          <tr><th scope="col">Voted</th><th scope="col">Proposal</th><th scope="col">From</th><th scope="col">Result</th><th scope="col">Your vote</th></tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const passed = p.status === 'passed' || p.status === 'desk';
            return (
              <tr key={p.uid}>
                <td className="small">{formatDay(p.voteDay, false)}</td>
                <td>
                  {proposalTitle(p)}
                  {p.clauses && p.clauses.length > 1 && <div className="small muted">{p.clauses.length} pieces</div>}
                </td>
                <td className="small">{sponsorName(state, p.sponsor)}</td>
                <td>
                  <span className={`tag ${p.status === 'passed' ? 'good' : p.status === 'desk' ? '' : 'bad'}`}>
                    {p.status === 'vetoed' ? 'Vetoed' : passed ? 'Passed' : p.result ? 'Failed' : 'Withdrawn'}
                  </span>
                  {p.result && <span className="small muted"> {p.result.yes}–{p.result.no}</span>}
                </td>
                <td className="small">{p.playerVote ? cap(p.playerVote) : p.sponsor === 'player' ? 'Yours' : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface OpinionRow {
  key: string;
  name: string;
  at: number[];
  pop: number;
  /** How much this area moves them (0 = not at all). */
  care: number;
  /** How content they are with the area now, 0..100. */
  mood: number;
  /** Their approval of you. */
  approval: number;
  /** Worth attention: cares a lot, and unhappy. */
  priority: number;
}

/**
 * How the residents see this area. Each kind of resident is a blend of the voter groups the model
 * runs on, so how much they care and how content they are come from that blend; a district's own
 * service level moves its residents' mood.
 */
function opinionRows(state: GameState, area: AreaId, dims: DimId[], districtId?: string): OpinionRow[] {
  const place = placeOf(state);
  const mood = areaMood(state, area);
  const dists = areaDistricts(place, state, area);
  const avg = dists ? dists.reduce((a, d) => a + d.score, 0) / dists.length : 0;
  const ids = districtId ? [districtId] : place.districts.map((d) => d.id);
  const acc = new Map<string, { at: number[]; pop: number; care: number; mood: number }>();
  for (const id of ids) {
    const shift = dists ? 0.5 * ((dists.find((d) => d.id === id)?.score ?? avg) - avg) : 0;
    for (const c of cellsOf(place, state.city, id, dims)) {
      const key = c.at.join('.');
      const r = acc.get(key) ?? { at: c.at, pop: 0, care: 0, mood: 0 };
      const care = GROUP_IDS.reduce((a, g) => a + c.mix[g] * areaCare(area, g), 0);
      const m = GROUP_IDS.reduce((a, g) => a + c.mix[g] * mood[g], 0) + shift;
      r.care += c.pop * care;
      r.mood += c.pop * m;
      r.pop += c.pop;
      acc.set(key, r);
    }
  }
  const appr = new Map(slices(state, dims, districtId).map((x) => [x.at.join('.'), x.approval]));
  const rows = [...acc.entries()].filter(([, r]) => r.pop > 0).map(([key, r]) => {
    const care = r.care / r.pop;
    const mood = Math.max(0, Math.min(100, r.mood / r.pop));
    return {
      key, at: r.at, pop: r.pop, care, mood,
      name: r.at.map((k, i) => DIMS.find((d) => d.id === dims[i])!.segs[k]!.name).join(' · '),
      approval: appr.get(key) ?? 0,
      priority: 0,
    };
  });
  const maxCare = Math.max(...rows.map((r) => r.care), 1e-6);
  const top = Math.max(...rows.map((r) => r.mood)) + 5;
  for (const r of rows) r.priority = (r.care / maxCare) * (top - r.mood) * Math.sqrt(r.pop);
  return rows.sort((a, b) => b.priority - a.priority);
}

/** The residents and this area: who cares, who is unhappy, and a way to aim a bill at them. */
export function AreaOpinion({ state, area, update }: { state: GameState; area: AreaId; update: Update }) {
  const place = placeOf(state);
  const [dims, setDims] = useState<DimId[]>(['income', 'family']);
  const [district, setDistrict] = useState<string>();
  const rows = useMemo(() => opinionRows(state, area, dims, district), [state, area, dims, district]);
  const [aimed, setAimed] = useState<string>();
  const [all, setAll] = useState(false);
  const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  const medCare = median(rows.map((r) => r.care)) || 0.1;
  const medMood = median(rows.map((r) => r.mood));
  // Both axes by rank among the groups: the dashed lines are the middle group, and what stands
  // out is who differs from the rest (at the start of a career the groups are close together).
  const rankOf = (vals: number[]) => {
    const order = vals.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
    const out: number[] = [];
    order.forEach(([, i], k) => (out[i] = (k + 0.5) / vals.length));
    return out;
  };
  const rx = rankOf(rows.map((r) => r.care));
  const ry = rankOf(rows.map((r) => r.mood));
  const hot = new Set(rows.filter((_, i) => ry[i]! < 0.5 && rx[i]! >= 0.5).slice(0, 4).map((r) => r.key));

  const toggleDim = (d: DimId) => setDims(dims.includes(d) ? (dims.length > 1 ? dims.filter((x) => x !== d) : dims) : dims.length >= 2 ? [dims[1]!, d] : [...dims, d]);
  const aim = (r: OpinionRow) => {
    const t: Target = {};
    r.at.forEach((k, i) => (t[dims[i]!] = [DIMS.find((d) => d.id === dims[i])!.segs[k]!.id]));
    if (district) t.districts = [district];
    let s = state;
    let bill = (s.bills ?? []).filter((b) => billStage(s, b) === 'open').pop();
    if (!bill) {
      s = newBill(s);
      bill = s.bills![s.bills!.length - 1]!;
    }
    s = editBill(s, bill.uid, { targets: [...bill.targets, t] });
    play('click');
    update(s);
    setAimed(`${r.name} added to ${bill.title}.`);
  };

  return (
    <section className="area-opinion">
      <div className="slice-controls">
        <div>
          <span className="small muted">Split by (one or two)</span>
          <div className="chips">
            {DIMS.map((d) => <button key={d.id} className={`chip toggle ${dims.includes(d.id) ? 'on' : ''}`} aria-pressed={dims.includes(d.id)} onClick={() => toggleDim(d.id)}>{d.name}</button>)}
          </div>
        </div>
        {place.districts.length > 1 && (
          <label className="small">
            <span className="muted">Where </span>
            <select value={district ?? ''} onChange={(e) => setDistrict(e.target.value || undefined)}>
              <option value="">All of {place.name}</option>
              {place.districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="op-grid">
        <div className="op-chart">
          <BubbleChart
            xLabel="Matters to them more than to most"
            yLabel="Happier with it than most"
            corner="Cares more, likes it less: start here"
            points={rows.map((r, i) => ({
              key: r.key,
              x: rx[i]!,
              y: ry[i]!,
              size: r.pop,
              label: r.name,
              detail: `${r.pop.toLocaleString()} people · ${careWord(r.care, medCare)} · ${Math.round(r.mood)} of 100 content · ${Math.round(r.approval)}% approve of you`,
              hot: hot.has(r.key),
            }))}
          />
          <Hint label="How to read the chart">Each bubble is a kind of resident, sized by how many there are. Bubbles are placed by rank, so the dashed lines are the middle group (content {Math.round(medMood)} of 100). Labeled: the largest groups who care more than most and like it less. Hover or tap a bubble for its numbers.</Hint>
        </div>
        <aside className="op-start">
          <h3><Crosshair size={16} aria-hidden /> Start here</h3>
          {rows.filter((r) => hot.has(r.key)).length === 0 && <p className="small muted">No group both cares more than most and likes it less. This area is not where you win people over.</p>}
          {rows.filter((r) => hot.has(r.key)).map((r) => (
            <div key={r.key} className="op-card">
              <div className="op-card-name">{r.name}</div>
              <div className="op-card-nums">
                <span><Users size={13} aria-hidden /> {r.pop.toLocaleString()}</span>
                <span className="heat" style={approvalStyle(r.mood)} title="Content with it, of 100">{Math.round(r.mood)}</span>
                <span className="heat" style={approvalStyle(r.approval)} title="Approve of you">{Math.round(r.approval)}%</span>
              </div>
              <button className="btn small primary" onClick={() => aim(r)}>Aim a bill at them</button>
            </div>
          ))}
          {aimed && <p className="small good-text" role="status">{aimed} Find it in the Bills tab.</p>}
        </aside>
      </div>

      <div className="matrix-wrap">
        <table className="opinion-table">
          <thead>
            <tr>
              <th scope="col">Residents{district ? ` in ${place.districts.find((d) => d.id === district)?.name}` : ''}</th>
              <th scope="col" className="mx-num">People</th>
              <th scope="col">Matters to them</th>
              <th scope="col" className="mx-num">Content with it</th>
              <th scope="col" className="mx-num">Approve of you</th>
              <th scope="col"><span className="sr-only">Aim</span></th>
            </tr>
          </thead>
          <tbody>
            {(all ? rows : rows.slice(0, 8)).map((r) => (
              <tr key={r.key} className={hot.has(r.key) ? 'hot' : ''}>
                <th scope="row">{r.name}</th>
                <td className="mx-num small">{r.pop.toLocaleString()}</td>
                <td><span className="care-dots" title={careWord(r.care, medCare)}>{'●'.repeat(careDots(r.care, medCare))}<span className="faint">{'●'.repeat(3 - careDots(r.care, medCare))}</span></span></td>
                <td className="mx-num"><span className="heat" style={approvalStyle(r.mood)}>{Math.round(r.mood)}</span></td>
                <td className="mx-num"><span className="heat" style={approvalStyle(r.approval)}>{Math.round(r.approval)}%</span></td>
                <td><button className="link small" onClick={() => aim(r)}>Aim a bill</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 8 && <button className="btn small" onClick={() => setAll(!all)}>{all ? 'Show the top 8' : `Show all ${rows.length} groups`}</button>}
      <Hint label="How the table is sorted">Sorted by who to look at first: how much it matters to them, how unhappy they are, and how many they are. Scores near 50 are gray; greener is better, redder is worse. In a {unitName(place)}, its own services move its residents’ mood.</Hint>
    </section>
  );
}

const careDots = (c: number, med: number) => (c >= 1.5 * med ? 3 : c >= 0.75 * med ? 2 : 1);
const careWord = (c: number, med: number) => ['', 'matters little', 'matters', 'matters a great deal'][careDots(c, med)]!;

/** Put a change into one of your bills (or a new one). */
export function AddToBill({ state, update, leverId, to, onBills }: { state: GameState; update: Update; leverId: string; to: number; onBills?: () => void }) {
  const open = (state.bills ?? []).filter((b) => billStage(state, b) === 'open');
  const [pick, setPick] = useState<number | 'new'>(open[open.length - 1]?.uid ?? 'new');
  const [done, setDone] = useState<string>();
  const target = pick === 'new' ? undefined : open.find((b) => b.uid === pick);
  const err = pick === 'new' ? clauseError(state, { uid: -1, title: '', clauses: [], targets: [] }, leverId, to) : clauseError(state, target, leverId, to);
  const add = () => {
    let s = state;
    let uid = pick;
    if (uid === 'new') {
      s = newBill(s);
      uid = s.bills![s.bills!.length - 1]!.uid;
    }
    s = addClause(s, uid, leverId, to);
    play('click');
    update(s);
    setDone(s.bills!.find((b) => b.uid === uid)!.title);
  };
  return (
    <div className="add-to-bill">
      <label className="small">
        <span className="muted">Into </span>
        <select value={pick} onChange={(e) => { setPick(e.target.value === 'new' ? 'new' : Number(e.target.value)); setDone(undefined); }}>
          {open.map((b) => <option key={b.uid} value={b.uid}>{b.title} ({b.clauses.length})</option>)}
          <option value="new">A new bill</option>
        </select>
      </label>
      <button className="btn primary" disabled={!!err} title={err} onClick={add}>
        Add to bill
        <small>drafting takes 2 weeks to 3 months</small>
      </button>
      {done && <p className="small good-text" role="status">In “{done}”. {onBills && <button className="link small" onClick={onBills}>Open Bills</button>}</p>}
      {err && <p className="small bad-text">{err}</p>}
    </div>
  );
}
