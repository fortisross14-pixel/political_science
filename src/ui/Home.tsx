// The front door: three careers kept side by side.
import { ArrowRight, Landmark, Vote, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { formatDay } from '../engine/calendar';
import { exportSlot, importSlot, restoreBackup, SLOTS, slotSummary, type SlotSummary } from '../storage/save';
import { downloadRaw, pickFile } from './files';
import { InstallButton } from './Install';
import { memberTitle, placeDef } from '../world/places';

interface Props {
  /** Why the last career asked for could not be opened. */
  note?: string;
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

export function Home({ note, onContinue, onNew, onDelete }: Props) {
  const [, refresh] = useState(0);
  const [said, setSaid] = useState<string>();
  const bring = async (slot: number) => {
    const text = await pickFile();
    if (text === undefined) return;
    const r = importSlot(slot, text);
    setSaid(r.ok ? `Career ${slot} loaded from the file.` : r.message);
    refresh((n) => n + 1);
  };
  const keep = (slot: number) => {
    const raw = exportSlot(slot);
    if (raw) downloadRaw(slot, raw);
  };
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
      <header className="campaign-poster">
        <div className="poster-line"><Landmark size={18} /> A political career simulator</div>
        <h1>Political<br /><em>Science</em></h1>
        <p>Knock on doors. Build a coalition. Turn a seat on the town council into a run for president.</p>
        {latest !== undefined ?
          <button className="poster-play" onClick={() => onContinue(latest)}>Resume {slots[latest - 1]?.sum?.name} <ArrowRight size={19} /></button> :
          slots.some(x => !x.sum) && <button className="poster-play" onClick={() => onNew(slots.find(x => !x.sum)!.slot)}>Start playing <ArrowRight size={19} /></button>}
      </header>
      <div className="files-heading"><h2>Your careers</h2><span>{slots.filter(x => x.sum).length} of 3 slots used</span></div>
      <div className="home-slots">
        {slots.map(({ slot, sum }) => {
          if (!sum) {
            return (
              <section key={slot} className="panel home-slot empty">
                <div className="eyebrow">Career {slot}</div>
                <h2>Open seat</h2>
                <p className="muted">Start fresh or load a saved career.</p>
                <div className="home-actions">
                  <button className="btn primary" onClick={() => onNew(slot)}>New career</button>
                  <button className="btn ghost" onClick={() => bring(slot)} title="Open a career file you downloaded earlier">Load a file</button>
                </div>
              </section>
            );
          }
          const confirm = asking === slot;
          if (sum.broken || sum.newer) {
            return (
              <section key={slot} className="panel home-slot">
                <div className="eyebrow">Career {slot}</div>
                <h2>{sum.newer ? 'From a newer version' : 'Cannot be read'}</h2>
                <p className="muted">{sum.problem ?? 'This file is damaged.'} The other careers are not affected.</p>
                {confirm ? (
                  <div className="home-actions">
                    <span className="small">Delete this file for good?</span>
                    <button className="btn danger" onClick={() => remove(slot)}>Delete</button>
                    <button className="btn ghost" autoFocus onClick={() => setAsking(undefined)}>Keep</button>
                  </div>
                ) : (
                  <div className="home-actions">
                    {sum.backup && <button className="btn primary" onClick={() => { const r = restoreBackup(slot); setSaid(r.ok ? 'The save before it was put back.' : r.message); refresh((n) => n + 1); }}>Open the save before it</button>}
                    <button className="btn ghost" onClick={() => keep(slot)} title="Keep the file exactly as it is">Download the file</button>
                    <button className="btn ghost" onClick={() => setAsking(slot)}>Delete</button>
                  </div>
                )}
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
                  <button className="btn primary" onClick={() => onContinue(slot)}>{sum.over ? 'Look back' : 'Continue'}</button>
                  <button className="btn ghost" onClick={() => keep(slot)} title="Download this career as a file">Download</button>
                  <button className="btn ghost" onClick={() => setAsking(slot)}>Delete</button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {(said ?? note) && <p className="home-note" role="status">{said ?? note}</p>}
      <div className="play-guide">
        <div><Vote /><b>Win the seat</b><p>Start as a candidate for a short race, or take office immediately on a council.</p></div>
        <div><UsersRound /><b>Build momentum</b><p>Mix different kinds of work to unlock special invitations. Relaxed mode needs just two.</p></div>
        <div><Landmark /><b>Leave a mark</b><p>Find out what voters care about, pass bills and earn a shot at higher office.</p></div>
      </div>
      <p className="muted small home-foot">Careers are saved in this browser as you play. You can come back here at any time from the game.</p>
      <p className="home-install"><InstallButton /></p>
    </div>
  );
}
