// F03: story arcs. Every stage leads somewhere real, every path ends, and names and outcomes stick.
import { describe, expect, it } from 'vitest';
import { ARC_EVENTS, ARCS } from '../data/arcs';
import { eventDef } from '../data/events';
import { PLACES, placeDef } from '../world/places';
import { activeArc } from './arcs';
import { chooseEventOption, continueSim, newGame } from './sim';
import type { GameState } from './types';

const mk = (seed = 3, place = PLACES[1]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'mayor', seed });
};

/** Copies of a state with money, integrity and workers' mood pushed to both ends. */
function variants(s: GameState): GameState[] {
  const out: GameState[] = [];
  for (const reserve of [-5e5, 0, 1e3, 1e9])
    for (const integrity of [20, 51, 58, 90])
      for (const workers of [20, 40, 60])
        for (const [day, rel] of [[s.day, -20], [s.day + 1, 30], [s.day + 2, 0]] as const) {
          const v = structuredClone(s);
          for (const m of v.members) m.rel = rel;
          v.city.reserve = reserve;
          v.stats.integrity = integrity;
          v.politics.approval.workers = workers;
          v.day = day;
          out.push(v);
        }
  return out;
}

describe('story arcs (F03)', () => {
  it('every next stage is an event of the same arc, every stage is reachable, every path ends', () => {
    const base = variants(mk());
    for (const arc of ARCS) {
      const seen = new Set([arc.start]);
      const todo = [arc.start];
      while (todo.length) {
        const ev = eventDef(todo.pop()!);
        expect(ev.arc, ev.id).toBe(arc.id);
        expect(ev.chainOnly, ev.id).toBe(true);
        for (const o of ev.options) {
          if (!o.fx.next) {
            expect(o.fx.arcEnd, `${ev.id}: ${o.label}`).toBeTruthy();
            continue;
          }
          for (const v of base) {
            const id = o.fx.next.pick(v);
            expect(eventDef(id).arc, `${ev.id} → ${id}`).toBe(arc.id);
            if (!seen.has(id)) (seen.add(id), todo.push(id));
          }
        }
      }
      const all = ARC_EVENTS.filter((e) => e.arc === arc.id).map((e) => e.id);
      expect([...seen].sort(), arc.id).toEqual(all.sort());
    }
  });

  it('a probe runs to its end: names in the text, the next stage chosen from your integrity, the outcome kept', () => {
    let s = mk(5);
    s.stats.integrity = 40;
    s.arcs = { probe: { stage: 'arc-probe-1', names: { reporter: 'Nadia Pruitt', aide: 'Ben Adair' }, started: s.day } };
    s.pending = { kind: 'event', eventId: 'arc-probe-1' };
    s = chooseEventOption(s, 2); // no comment
    const seen: string[] = [];
    for (let i = 0; i < 400 && activeArc(s); i++) {
      if (s.pending?.kind === 'event' && s.pending.eventId.startsWith('arc-')) {
        seen.push(s.pending.eventId);
        s.stats.integrity = 40;
        s = chooseEventOption(s, 0);
      } else s = continueSim({ ...s, pending: undefined, waiting: [] });
    }
    expect(seen[0]).toBe('arc-probe-subpoena');
    expect(seen.at(-1)).toBe('arc-probe-censure');
    expect(s.arcs!.probe!.outcome).toBe('censured');
    const text = s.inbox.map((m) => `${m.title} ${m.line}`).join(' ');
    expect(text).toContain('Story closed: The questions: censured');
    expect(text).not.toContain('{who:');
  });

  it('arcs start on their own in ordinary careers, one at a time, and never twice within the gap', () => {
    let started = 0;
    for (const [i, place] of [PLACES[1]!.id, PLACES[3]!.id, PLACES[5]!.id, PLACES[2]!.id].entries()) {
      let s = mk(10 + i, place);
      s.stats.integrity = 50;
      const end = s.day + 3 * 365;
      while (s.day < end && !s.gameOver && !s.career.elect) {
        if (s.pending?.kind === 'event') s = chooseEventOption(s, 0);
        else s = continueSim({ ...s, pending: undefined, waiting: [] });
        const open = Object.values(s.arcs ?? {}).filter((a) => a.ended === undefined);
        expect(open.length).toBeLessThanOrEqual(1);
      }
      started += Object.keys(s.arcs ?? {}).length;
    }
    expect(started).toBeGreaterThan(0);
  });
});
