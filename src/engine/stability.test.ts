// R1 "Solid ground": the clock, fiscal emergencies and the content all hold together.
import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../data/actions';
import { EVENTS, eventDef } from '../data/events';
import { ARC_EVENTS } from '../data/arcs';
import { MISSION_EVENTS } from '../data/missions';
import { GROUP_IDS } from '../world/groups';
import { leverDef } from '../world/levers';
import { NATION } from '../world/nation';
import { PLACES, placeDef } from '../world/places';
import { STATE_PLACES } from '../world/statehouses';
import { chooseEventOption, continueSim, dismissNotice, newGame, stepDay } from './sim';
import type { GameState, Seat } from './types';

const ALL_PLACES = [...PLACES, ...STATE_PLACES, NATION];
const mk = (seat: Seat = 'council', seed = 3, place = PLACES[0]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat, seed });
};
/** The parts of a career that are the game itself, not how the screen shows it. */
const domain = (s: GameState) => JSON.stringify({ ...s, stopReason: undefined });

describe('the clock (Q02)', () => {
  it('Continue and day-by-day stepping reach the same place for the same seed', () => {
    for (const [seat, place, seed] of [['council', PLACES[0]!.id, 7], ['mayor', PLACES[3]!.id, 11], ['mayor', STATE_PLACES[1]!.id, 5]] as const) {
      let a = mk(seat, seed, place);
      let b = a;
      for (let round = 0; round < 6; round++) {
        a = continueSim(a);
        for (let i = 0; i < 400; i++) {
          b = stepDay(b);
          if (b.stopReason !== 'Paused' || b.pending || b.gameOver || b.career.elect) break;
        }
        expect(b.day, `${place} round ${round}`).toBe(a.day);
        expect(domain(b)).toBe(domain(a));
        // Answer whatever stopped the clock the same way in both.
        const answer = (s: GameState) => (s.pending?.kind === 'event' ? chooseEventOption(s, 0) : s.pending?.kind === 'notice' ? dismissNotice(s) : s);
        a = answer(a);
        b = answer(b);
        if (a.pending || a.gameOver) break;
      }
    }
  });

  it('a blocking decision stops Continue even when nothing gave a reason', () => {
    const s = mk('mayor', 4, PLACES[1]!.id);
    s.pending = { kind: 'notice', eyebrow: 'x', headline: 'y', line: 'z' };
    expect(continueSim(s)).toBe(s);
    expect(stepDay(s)).toBe(s);
  });
});

describe('fiscal emergencies (Q03)', () => {
  it('a council member’s town runs dry: the mayor acts, exactly once, even on a day the staff stops the clock', () => {
    const s = mk('council', 5, PLACES[3]!.id);
    s.city.reserve = -1e6;
    // Applications arrive tomorrow: the staff stops the clock that day.
    s.staff = { hired: [], openings: [{ id: 'o1', role: 'assistant', band: 0, posted: s.day, ready: s.day + 1, until: s.day + 30, candidates: [] }] };
    const n = stepDay(s);
    expect(n.stopReason).toBe('Job applications arrived');
    expect(n.politics.lastFiscal).toBe(n.day);
    expect(n.inbox.filter((m) => m.title === 'Fiscal emergency')).toHaveLength(1);
    const n2 = stepDay(n);
    expect(n2.inbox.filter((m) => m.title === 'Fiscal emergency')).toHaveLength(1);
  });

  it('a mayor’s town runs dry: one decision for the mayor, no second emergency from the council path', () => {
    const s = mk('mayor', 5, PLACES[3]!.id);
    s.city.reserve = -1e6;
    const n = stepDay(s);
    const fiscal = [n.pending, ...n.waiting].filter((p) => p?.kind === 'event' && p.eventId === 'fiscal');
    expect(fiscal).toHaveLength(1);
    expect(n.inbox.some((m) => m.title === 'Fiscal emergency')).toBe(false);
    expect(n.politics.emergencies).toBe(1);
  });
});

describe('content checks (Q05)', () => {
  it('every event follow-up and every event raised by the engine exists', () => {
    const ids = new Set(EVENTS.map((e) => e.id));
    expect(ids.size).toBe(EVENTS.length);
    for (const id of ['fiscal', 'protest', 'n-debt-ceiling', 'team-scandal', 'team-quits', 'n-inflation', 'n-jobless', 'g-pension', 'g-downgrade']) expect(() => eventDef(id), id).not.toThrow();
    for (const e of EVENTS) {
      expect(e.options.length, e.id).toBeGreaterThan(0);
      for (const o of e.options) {
        if (o.fx.followUp) expect(ids.has(o.fx.followUp.eventId), `${e.id} → ${o.fx.followUp.eventId}`).toBe(true);
        for (const g of Object.keys(o.fx.groups ?? {})) expect([...GROUP_IDS, 'all'], `${e.id} group ${g}`).toContain(g);
        for (const v of Object.values(o.fx)) if (typeof v === 'number') expect(Number.isFinite(v), e.id).toBe(true);
      }
    }
  });

  it('every chain-only event can be reached from some option', () => {
    const reached = new Set(EVENTS.flatMap((e) => e.options.map((o) => o.fx.followUp?.eventId).filter(Boolean)));
    const engine = ['fiscal', 'protest', 'n-debt-ceiling', 'team-scandal', 'team-quits', 'n-inflation', 'n-jobless', 'g-pension', 'g-downgrade'];
    // Story arcs start from their arc's definition; arcs.test.ts walks every stage after that.
    const arcs = new Set([...ARC_EVENTS, ...MISSION_EVENTS].map((e) => e.id));
    for (const e of EVENTS.filter((x) => x.chainOnly)) expect(reached.has(e.id) || engine.includes(e.id) || arcs.has(e.id), e.id).toBe(true);
  });

  it('every place: unique districts, real towns, settings within each dial’s options', () => {
    for (const p of ALL_PLACES) {
      const ids = p.districts.map((d) => d.id);
      expect(new Set(ids).size, p.id).toBe(ids.length);
      for (const d of p.districts) if (d.town) expect(() => placeDef(d.town!), `${p.id}/${d.id}`).not.toThrow();
      const sum = p.districts.reduce((a, d) => a + d.weight, 0);
      expect(sum, p.id).toBeGreaterThan(0);
      for (const [id, v] of Object.entries(p.settings)) {
        const l = leverDef(id);
        expect(Number.isInteger(v) && v >= 0 && v < l.options.length, `${p.id} ${id}=${v}`).toBe(true);
      }
      if (p.caucuses) expect(p.caucuses.reduce((a, c) => a + (c.seats ?? 1), 0), p.id).toBeGreaterThan(10);
    }
  });

  it('every activity has a unique id and sane costs', () => {
    expect(new Set(ACTIONS.map((a) => a.id)).size).toBe(ACTIONS.length);
    for (const a of ACTIONS) {
      expect(a.slots, a.id).toBeGreaterThanOrEqual(0);
      for (const v of [a.energy, a.pc, a.funds]) expect(Number.isFinite(v), a.id).toBe(true);
    }
  });

  it('a fresh career in every place has finite numbers everywhere', () => {
    const bad: string[] = [];
    const walk = (v: unknown, path: string) => {
      if (typeof v === 'number' && !Number.isFinite(v)) bad.push(path);
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
    };
    for (const p of ALL_PLACES) walk(continueSim(mk('mayor', 9, p.id)), p.id);
    expect(bad).toEqual([]);
  });
});
