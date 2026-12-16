import { actionDef } from '../data/actions';
import { quarterlyStory, benefit, resolveStory } from '../engine/quarterlyStory';
import { formatDay, formatSlot, slotDay } from '../engine/calendar';
import { districtName } from '../engine/campaign';
import { nextFreeSlot } from '../engine/schedule';
import { actionError, scheduleAction } from '../engine/sim';
import type { GameState } from '../engine/types';
import type { Update } from './Game';

export function QuarterlyStory({ state, update, disabled, openCalendar }: {
  state: GameState; update: Update; disabled: boolean; openCalendar: () => void;
}) {
  const { story, actions, end, ready, outcome } = quarterlyStory(state);
  const member = [...state.members].sort((a, b) => Math.abs(a.rel) - Math.abs(b.rel))[0];
  if (state.candidate || state.gameOver || !member) return null;
  const districtId = state.player.districtId;
  return (
    <section className="panel quarter-story" aria-live="polite">
      <div className="story-label"><span>{outcome ? 'Resolved' : ready ? 'New decision' : 'Optional story'}</span>
        {outcome ? 'Next story · ' + formatDay(end + 1, false) : 'Through ' + formatDay(end, false)}</div>
      <h2>{story.title}</h2>
      <p>{outcome ?? (ready ? story.twist : story.lead)}</p>
      {ready && story.choices.map(([title, reward], i) =>
        <button className="btn quarter-reward" key={title} disabled={disabled} onClick={() => update(resolveStory(state, i))}>
          {title}<b>{benefit(state, reward)}</b>
        </button>)}
      {!ready && !outcome && <>
        {actions.map(({ id, done }) => {
          const def = actionDef(id);
          const queued = state.schedule.find(a => a.defId === id && slotDay(a.slot) <= end);
          const slot = nextFreeSlot(state, id);
          const error = actionError(state, id) ?? (slot !== undefined && slotDay(slot) > end ? 'No time left this quarter' : undefined);
          const target = id === 'coffee' ? { memberId: member.id } : id === 'town-hall' ? { districtId } : {};
          const who = id === 'coffee' ? member.name : id === 'town-hall' ? districtName(state, districtId) : '';
          return <div className="quarter-action" key={id}>
            <div><strong>{def.name}{!done && !queued && who && ' · ' + who}</strong>
              <small>{done ? 'Completed' : queued ? formatSlot(queued.slot) : error ?? (formatSlot(slot!) + ' · ' + def.energy + ' energy')}</small></div>
            {done ? <b>Done</b> : queued ? <button className="link" onClick={openCalendar}>Scheduled →</button> :
              <button className="btn small primary" disabled={disabled || !!error} onClick={() => update(scheduleAction(state, id, target, slot))}>Book</button>}
          </div>;
        })}
        <footer>Finish both to unlock a decision. Use Continue to play booked actions or <button className="link" onClick={openCalendar}>adjust your calendar</button>.</footer>
      </>}
    </section>
  );
}
