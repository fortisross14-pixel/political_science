// The front door: three careers kept side by side.
import { useState } from 'react';
import { formatDay } from '../engine/calendar';
import { SLOTS, slotSummary, type SlotSummary } from '../storage/save';
import { memberTitle, placeDef } from '../world/places';

interface Props {
  onContinue: (slot: number) => void;
  onNew: (slot: number) => void;
  onDelete: (slot: number) => void;
}

/** "Council Member, Station Village · Maple Hollow" for a saved career. */
function roleOf(s: SlotSummary): { role: string; where: string } {
  try {
    const place = placeDef(s.placeId);
    const district = place.districts.find((d) => d.id === s.districtId)?.name;
    return { role: s.seat === 'mayor' ? place.title : `${memberTitle(place)}${district ? `, ${district}` : ''}`, where: place.name };
  } catch {
    return { role: 'A career', where: '' };
  }
}

export function Home({ onContinue, onNew, onDelete }: Props) {
  const [, refresh] = useState(0);
  const [asking, setAsking] = useState<number>();
  const slots = SLOTS.map((i) => ({ slot: i, sum: slotSummary(i) }));
  const latest = slots.reduce<number | undefined>((best, x) => (x.sum && !x.sum.broken && !x.sum.over && (best === undefined || x.sum.savedAt > (slots[best - 1]!.sum?.savedAt ?? 0)) ? x.slot : best), undefined);
  const remove = (slot: number) => {
    onDelete(slot);
    setAsking(undefined);
    refresh((n) => n + 1);
  };

  return (
    <div className="home-screen">
      <header className="start-head">
        <div className="eyebrow">A political career, one day at a time</div>
        <h1>Political Science</h1>
        <p>Start on a town council. Govern well, campaign well, and climb: mayor, governor, president.</p>
      </header>

      <div className="home-slots">
        {slots.map(({ slot, sum }) => {
          if (!sum) {
            return (
              <section key={slot} className="panel home-slot empty">
                <div className="eyebrow">Career {slot}</div>
                <h2>Empty</h2>
                <p className="muted">Nobody holds this file yet.</p>
                <div className="home-actions">
                  <button className="btn primary" autoFocus={latest === undefined && slot === slots.find((x) => !x.sum)?.slot} onClick={() => onNew(slot)}>New career</button>
                </div>
              </section>
            );
          }
          const confirm = asking === slot;
          if (sum.broken) {
            return (
              <section key={slot} className="panel home-slot">
                <div className="eyebrow">Career {slot}</div>
                <h2>Cannot be read</h2>
                <p className="muted">This file is damaged. The other careers are not affected.</p>
                <div className="home-actions">
                  <button className="btn danger" onClick={() => remove(slot)}>Delete it</button>
                </div>
              </section>
            );
          }
          const { role, where } = roleOf(sum);
          return (
            <section key={slot} className={`panel home-slot ${latest === slot ? 'latest' : ''}`}>
              <div className="eyebrow">Career {slot}{sum.over ? ' · over' : sum.elect ? ' · just elected' : ''}</div>
              <h2>{sum.name}</h2>
              <p className="home-role">{role}<br /><span className="muted">{where}</span></p>
              <div className="home-facts">
                <div><span>Date</span><b>{formatDay(sum.day)}</b></div>
                <div><span>Approval</span><b>{sum.approval === undefined ? '—' : `${sum.approval.toFixed(0)}%`}</b></div>
              </div>
              {sum.over && <p className="muted small">{sum.over}</p>}
              {confirm ? (
                <div className="home-actions">
                  <span className="small">Delete this career for good?</span>
                  <button className="btn danger" onClick={() => remove(slot)}>Delete</button>
                  <button className="btn ghost" autoFocus onClick={() => setAsking(undefined)}>Keep</button>
                </div>
              ) : (
                <div className="home-actions">
                  <button className="btn primary" autoFocus={latest === slot} onClick={() => onContinue(slot)}>{sum.over ? 'Look back' : 'Continue'}</button>
                  <button className="btn ghost" onClick={() => setAsking(slot)}>Delete</button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <p className="muted small home-foot">Careers are saved in this browser as you play. You can come back here at any time from the game.</p>
    </div>
  );
}
