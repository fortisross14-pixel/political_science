// D01 / F04: what you did follows you up, places you left are looked in on, and an ordinary
// defeat opens a next chapter while removal does not.
import { describe, expect, it } from 'vitest';
import { leversOf } from '../world/levers';
import { PLACES, placeDef } from '../world/places';
import { migrate } from '../storage/save';
import { dayOf, ymd } from './calendar';
import { checkFormer } from './chronicle';
import { comeback, comebackError, comebackOptions } from './comeback';
import { makePledge, pledgeOptions } from './pledges';
import { newGame, stepDay, takeOffice } from './sim';
import type { GameState } from './types';

const mayor = (seed = 3, place = PLACES[1]!.id) => {
  const p = placeDef(place);
  return newGame({ name: 'Test', party: 'D', placeId: p.id, districtId: p.districts[0]!.id, seat: 'mayor', seed });
};
const step = (s: GameState) => stepDay({ ...s, pending: undefined, waiting: [] });

/** A mayor who builds something, makes an enemy and makes a promise, then is elected governor. */
function promoted(): { before: GameState; after: GameState; built: string; enemy: string } {
  let s = mayor();
  s = makePledge(s, pledgeOptions(s)[0]!.id);
  const l = leversOf(placeDef(s.placeId)).find((x) => x.months && !x.plan && s.city.settings[x.id]! + 1 < x.options.length)!;
  s.city.works.push({ leverId: l.id, to: s.city.settings[l.id]! + 1, done: s.day + 1 });
  s = step(step(s));
  s.members[0]!.rel = -70;
  const before = s;
  s = structuredClone(s);
  s.career.elect = s.career.target;
  return { before, after: takeOffice(s), built: l.name, enemy: before.members[0]!.name };
}

describe('the career record (D01)', () => {
  it('a mayor who built, made an enemy and made a promise sees all three after promotion', () => {
    const { after, built, enemy } = promoted();
    expect(placeDef(after.placeId).level).toBe('state');
    const msg = after.inbox.find((m) => m.title.startsWith('Your record follows you'))!;
    expect(msg).toBeDefined();
    const text = msg.body!;
    expect(text).toContain(built);
    expect(text).toContain(enemy);
    expect(text).toMatch(/promises there: \d kept, \d broken/);
    const kinds = new Set(after.chronicle!.map((c) => c.kind));
    for (const k of ['office', 'works', 'promise', 'enemy'] as const) expect(kinds.has(k), k).toBe(true);
  });

  it('survives a save and load, and the place you left is looked in on each quarter, without stopping the clock', () => {
    const { after } = promoted();
    const back = migrate(JSON.parse(JSON.stringify(after)));
    expect(back.chronicle).toEqual(after.chronicle);
    expect(back.former).toEqual(after.former);
    const s = structuredClone(back);
    s.day = dayOf(2028, 3, 1);
    const n = s.inbox.length;
    checkFormer(s);
    expect(s.inbox.length).toBe(n + 1);
    expect(s.inbox[0]!.title).toBe(`News from ${placeDef(after.former![0]!.placeId).name}`);
    expect(s.pending).toBeUndefined();
  });

  it('memory is not a head start: approval in the new office starts from the new place, not from the old record', () => {
    const { after } = promoted();
    const fresh = mayor(3, after.placeId);
    expect(Math.abs(after.stats.approval - fresh.stats.approval)).toBeLessThan(12);
  });
});

describe('a comeback (F04)', () => {
  it('after losing an election: two years on, a council seat at home, with the record, skills and memory', () => {
    const { after } = promoted();
    const lost = structuredClone(after);
    lost.gameOver = 'Ohio voted you out.';
    lost.lostBy = 'election';
    const opts = comebackOptions(lost);
    expect(opts.length).toBe(2);
    expect(placeDef(opts[0]!.placeId).level ?? 'local').toBe('local');
    const s = comeback(lost, opts[0]!);
    expect(s.gameOver).toBeUndefined();
    expect(s.seat).toBe('council');
    expect(s.day).toBe(dayOf(ymd(lost.day).y + 2, 0, 1));
    expect(s.player.skills).toEqual(lost.player.skills);
    expect(s.career.record.length).toBe(lost.career.record.length + 1);
    expect(s.chronicle!.at(-1)!.kind).toBe('comeback');
    expect(s.former!.some((f) => f.placeId === lost.placeId)).toBe(true);
    expect(s.stats.funds).toBeLessThan(lost.stats.funds + 1);
    // The new chapter plays.
    let t = s;
    for (let i = 0; i < 40; i++) t = step(t);
    expect(t.day).toBeGreaterThan(s.day);
    expect(t.gameOver).toBeUndefined();
  });

  it('removal from office ends a career', () => {
    const s = mayor();
    s.gameOver = 'Removed.';
    s.lostBy = 'removal';
    expect(comebackError(s)).toMatch(/Removal/);
    expect(comebackOptions(s)).toEqual([]);
  });
});
