// F03: running story arcs. Which arc starts, who is in it, and which stage comes next are all
// decided from the state and a hash of the seed, never from the shared random stream, so adding
// arcs does not reshuffle every other draw in a career.
import { ARCS, arcDef } from '../data/arcs';
import { eventDef } from '../data/events';
import { ymd } from './calendar';
import { chronicle } from './chronicle';
import type { GameState } from './types';

/** No two arcs at once, and the same arc not again within this many days. */
export const ARC = { gap: 1000, chance: 3 } as const;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const activeArc = (s: GameState) => Object.entries(s.arcs ?? {}).find(([, a]) => a.ended === undefined)?.[0];

/** On the 1st of the month: the arc that starts now, if any. Records it and returns its first event. */
export function startArc(state: GameState): string | undefined {
  if (ymd(state.day).d !== 1 || activeArc(state)) return undefined;
  if (hash(`${state.seed}:${state.day}`) % ARC.chance !== 0) return undefined;
  const arcs = (state.arcs ??= {});
  const open = ARCS.filter((a) => {
    const last = arcs[a.id];
    return (!last || state.day - (last.ended ?? last.started) >= ARC.gap) && a.when(state);
  });
  if (!open.length) return undefined;
  const def = open[hash(`${state.seed}:${state.day}:arc`) % open.length]!;
  const names: Record<string, string> = {};
  for (const [role, pool] of Object.entries(def.cast)) names[role] = pool[hash(`${state.seed}:${def.id}:${role}:${state.day}`) % pool.length]!;
  arcs[def.id] = { stage: def.start, names, started: state.day };
  return def.start;
}

/** The arc's names in text: {who:director} and the like. */
export function arcNames(state: GameState, text: string): string {
  if (!text.includes('{who:')) return text;
  const arcs = Object.values(state.arcs ?? {}).sort((a, b) => b.started - a.started);
  return text.replace(/\{who:(\w+)\}/g, (_, role: string) => arcs.find((a) => a.names[role])?.names[role] ?? 'someone');
}

/** After a choice in an arc's event: the next stage is queued, or the arc ends. */
export function afterArcChoice(state: GameState, eventId: string, option: number): string | undefined {
  const ev = eventDef(eventId);
  if (!ev.arc) return undefined;
  const fx = ev.options[option]?.fx;
  const a = state.arcs?.[ev.arc];
  if (!fx || !a) return undefined;
  a.stage = eventId;
  if (fx.next) state.chains.push({ day: state.day + fx.next.inDays, eventId, from: `${eventId}#${option}` });
  if (fx.arcEnd || !fx.next) {
    a.ended = state.day;
    a.outcome = fx.arcEnd ?? 'over';
    chronicle(state, 'story', `${arcDef(ev.arc)?.name ?? 'A story'}: ${a.outcome}`);
    return `${arcDef(ev.arc)?.name ?? 'The story'}: ${a.outcome}`;
  }
  return undefined;
}

/** A queued chain entry's event: arcs pick their next stage from how things stand now. */
export function chainEvent(state: GameState, c: { eventId: string; from?: string }): string {
  if (!c.from) return c.eventId;
  const [id, n] = c.from.split('#');
  const next = eventDef(id!).options[Number(n)]?.fx.next;
  return next ? next.pick(state) : c.eventId;
}
