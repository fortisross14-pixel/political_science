// A project under way: how far along it is, and how it stands against its date, its budget and its scope.
import { formatDay } from '../engine/calendar';
import { dollars } from '../engine/core';
import type { GameState } from '../engine/types';
import { workStatus } from '../engine/works';
import type { City } from '../world/types';

export function WorkRow({ state, w }: { state: GameState; w: City['works'][number] }) {
  const st = workStatus(state, w);
  const months = Math.round(Math.abs(st.slip) / 30);
  const when = st.slip > 14 ? `${months || 1} month${months > 1 ? 's' : ''} late` : st.slip < -14 ? `${months || 1} month${months > 1 ? 's' : ''} early` : 'on schedule';
  const money = st.cost0 ? (Math.abs(st.over) < 0.02 ? 'on budget' : `${Math.round(Math.abs(st.over) * 100)}% ${st.over > 0 ? 'over' : 'under'} budget`) : '';
  const tone = (x: number, bad: number) => (x > bad ? 'bad' : x < -bad ? 'good' : '');
  return (
    <div className="work-row">
      <div className="work-top">
        <strong className="small">{st.name}</strong>
        {st.promise && <span className="tag gold" title="In your program: credit for it counts more">{st.promise === 'core' ? 'Core promise' : 'Promised'}</span>}
        <span className="muted small">opens {formatDay(st.done, false)}</span>
      </div>
      <div className="work-bar" role="img" aria-label={`${Math.round(st.progress * 100)}% of the way`}><span style={{ width: `${Math.round(st.progress * 100)}%` }} /></div>
      <div className="work-tags small">
        <span className={`work-tag ${tone(st.slip, 14)}`}>{when}</span>
        {money && <span className={`work-tag ${tone(st.over, 0.02)}`}>{money}{st.cost0 ? ` · plan ${dollars(st.cost0 * 1000)}` : ''}</span>}
        {st.scope > 0.01 && <span className="work-tag bad">{Math.round(st.scope * 100)}% smaller</span>}
        {st.factor < 0.995 || st.factor > 1.005 ? <span className="muted">credit when it opens: {Math.round(st.factor * 100)}%</span> : null}
      </div>
    </div>
  );
}
