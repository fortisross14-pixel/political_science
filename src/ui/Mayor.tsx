// The mayor's desk: writing the budget, and signing or vetoing what the council passed.
import { useEffect, useRef, useState } from 'react';
import { billDef } from '../data/bills';
import { DEPTS } from '../data/cityhall';
import { formatDay, ymd } from '../engine/calendar';
import { budgetForecast, cityView, CITY, deptTarget, finances, proposedBalance, signOrVeto, submitBudget } from '../engine/mayor';
import type { DeptId, GameState } from '../engine/types';
import { play } from './audio';
import type { Update } from './Game';
import { WhipBar } from './bits';

const money = (k: number) => `${k < 0 ? '−' : ''}$${(Math.abs(k) / 1000).toFixed(2)}M`;

export function BudgetModal({ state, update }: { state: GameState; update: Update }) {
  const ch = state.cityHall!;
  const [funding, setFunding] = useState<Record<DeptId, number>>(() => Object.fromEntries(DEPTS.map((d) => [d.id, ch.depts[d.id].funding])) as Record<DeptId, number>);
  const [tax, setTax] = useState(ch.taxRate);
  const year = ymd(state.day).y;
  const bal = proposedBalance(state, funding, tax);
  const forecast = budgetForecast(state, funding, tax);
  const f = finances(state);
  const step = (id: DeptId, dir: number) => {
    play('click');
    const need = DEPTS.find((d) => d.id === id)!.need;
    setFunding({ ...funding, [id]: Math.max(Math.round(need * 0.6), Math.min(Math.round(need * 1.4), funding[id] + Math.round(need * 0.025) * dir)) });
  };
  return (
    <div className="modal-back">
      <div className="modal wide pop-in budget-modal" role="dialog" aria-modal="true">
        <div className="eyebrow">{formatDay(state.day)} · Mayor’s budget for FY{year + 1}</div>
        <div className="budget-top">
          <div>
            <h2>Write the city budget</h2>
            <p className="muted">Each department’s service level drifts toward what you fund, over months. The council votes in June.</p>
          </div>
          <div className={`balance ${bal >= 0 ? 'good' : 'bad'}`}>
            <div className="muted small">Yearly balance</div>
            <div className="balance-big">{bal >= 0 ? '+' : ''}{money(bal)}</div>
            <div className="muted small">Reserve today {money(state.city.reserve)}</div>
          </div>
        </div>
        <div className="budget-rows">
          {DEPTS.map((d) => {
            const now = ch.depts[d.id].funding;
            const v = funding[d.id];
            const pct = Math.round((v / d.need) * 100);
            const target = deptTarget(state, d.id, v, tax);
            const current = deptTarget(state, d.id);
            return (
              <div key={d.id} className="brow">
                <div>
                  <strong>{d.name}</strong>
                  <div className="muted small">{d.line}</div>
                </div>
                <div className="stepper">
                  <button className="btn small" onClick={() => step(d.id, -1)} aria-label={`Cut ${d.name}`}>−</button>
                  <span className="step-val">{money(v)}</span>
                  <button className="btn small" onClick={() => step(d.id, 1)} aria-label={`Raise ${d.name}`}>+</button>
                </div>
                <div className={`small ${pct < 95 ? 'bad-text' : pct > 105 ? 'good-text' : 'muted'}`}>{pct}% of need{v !== now ? ` (${v > now ? '+' : '−'}${money(Math.abs(v - now))})` : ''}</div>
                <div className="small">
                  heads to <b className={target > current + 0.5 ? 'good-text' : target < current - 0.5 ? 'bad-text' : ''}>{target.toFixed(0)}</b>
                </div>
              </div>
            );
          })}
          <div className="brow tax">
            <div>
              <strong>Property tax</strong>
              <div className="muted small">Each mill raises {money(CITY.perMill)}. Homeowners feel every one.</div>
            </div>
            <div className="stepper">
              <button className="btn small" onClick={() => setTax(Math.max(8, +(tax - 0.25).toFixed(2)))} aria-label="Lower tax">−</button>
              <span className="step-val">{tax.toFixed(2)} mills</span>
              <button className="btn small" onClick={() => setTax(Math.min(18, +(tax + 0.25).toFixed(2)))} aria-label="Raise tax">+</button>
            </div>
            <div className={`small ${tax > ch.taxRate ? 'bad-text' : tax < ch.taxRate ? 'good-text' : 'muted'}`}>{tax === ch.taxRate ? 'unchanged' : `${tax > ch.taxRate ? '+' : '−'}${Math.abs(tax - ch.taxRate).toFixed(2)}`}</div>
            <div className="small muted">fixed costs {money(f.fixed + f.lawCost + f.debt)}</div>
          </div>
        </div>
        <div className="modal-foot">
          <div>
            <div className="small muted">Council forecast</div>
            <WhipBar rows={forecast.rows} expected={forecast.expectedYes} mayor />
          </div>
          <button autoFocus className="btn primary big" onClick={() => { play('gavel'); update(submitBudget(state, funding, tax)); }}>
            Send to the council
          </button>
        </div>
      </div>
    </div>
  );
}

export function SignModal({ state, update, billUid }: { state: GameState; update: Update; billUid: number }) {
  const bill = state.bills.find((b) => b.uid === billUid)!;
  const def = billDef(bill.defId);
  const view = cityView(state, def.positions);
  const yes = bill.result?.yes ?? 0;
  const sponsor = state.members.find((m) => m.id === bill.sponsor);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') update(signOrVeto(state, true));
      if (e.key === '2') update(signOrVeto(state, false));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="modal-back">
      <div className="modal pop-in" role="dialog" aria-modal="true">
        <div className="eyebrow">{formatDay(state.day)} · On your desk</div>
        <h2 className="headline">{def.title}</h2>
        <p>{def.line}</p>
        <div className="kv">
          <div><span>Council vote</span><b>{yes}–{bill.result?.no ?? 0}</b></div>
          <div><span>The city</span><b className={view > 0.3 ? 'good-text' : view < -0.3 ? 'bad-text' : ''}>{view > 0.3 ? 'Wants it' : view < -0.3 ? 'Against it' : 'Split'}</b></div>
          <div><span>Costs</span><b>{def.cost >= 0 ? `$${def.cost}k/yr` : `saves $${-def.cost}k`}</b></div>
        </div>
        <p className="muted small">Sponsor: {sponsor?.name ?? 'the council'}. {yes >= 5 ? `They have ${yes} votes: enough to override a veto.` : `A veto stands: overriding needs 5 votes, they have ${yes}.`}</p>
        <div className="options">
          <button ref={first} className="option" onClick={() => { play('pass'); update(signOrVeto(state, true)); }}>
            <div className="option-top"><strong>Sign it</strong><kbd>1</kbd></div>
            <span>It becomes law. {sponsor ? `${sponsor.name} owes you one.` : ''}</span>
          </button>
          <button className="option" onClick={() => { play('stamp'); update(signOrVeto(state, false)); }}>
            <div className="option-top"><strong>Veto</strong><kbd>2</kbd></div>
            <span>{yes >= 5 ? 'They will override you, and remember it.' : 'It dies. The sponsor will be angry.'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
