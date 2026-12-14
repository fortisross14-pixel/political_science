// Measures you design rather than switch on. A design says where a measure applies, how much of
// it there is, whom it covers and how it is run. Each choice changes what it does, what it costs
// and who fights it, so a light version can pass where a heavy one would not.
//
// A design is stored as a short string, one part per dimension, so a proposal ("from this design
// to that one") means the same in any saved game: districts are their index in the place, joined
// by dots ('*' is everywhere), a level is its number, a pick is an index, a multi is indices.
import type { DesignDef, DesignDim, DesignItem, DesignValue, Lever, Option, OptionSet, PlaceDef } from './types';

export const OFF = '-';

/** The design a measure has when it is switched on with no more said: as first described. */
export function defaultDesign(l: Lever): DesignValue[] {
  return l.design!.dims.map((d) => dimDefault(d));
}
function dimDefault(d: DesignDim): DesignValue {
  if (d.kind === 'where') return [];
  if (d.kind === 'level') return (d.def as number | undefined) ?? d.ref ?? d.min ?? 1;
  if (d.kind === 'multi') return (d.def as number[] | undefined) ?? d.items!.map((_, i) => i);
  return (d.def as number | undefined) ?? 0;
}

export function encodeDesign(l: Lever, v: DesignValue[]): string {
  return l.design!.dims.map((d, i) => {
    const x = v[i] ?? dimDefault(d);
    if (d.kind === 'where') return (x as number[]).length ? [...(x as number[])].sort((a, b) => a - b).join('.') : '*';
    if (d.kind === 'multi') return (x as number[]).length ? [...(x as number[])].sort((a, b) => a - b).join('.') : 'x';
    if (d.kind === 'level') return String(Math.round((x as number) * 1000) / 1000);
    return String(x);
  }).join('/');
}

export function decodeDesign(l: Lever, s: string): DesignValue[] {
  const parts = s.split('/');
  return l.design!.dims.map((d, i) => {
    const p = parts[i];
    if (p === undefined) return dimDefault(d);
    if (d.kind === 'where') return p === '*' ? [] : p.split('.').map(Number);
    if (d.kind === 'multi') return p === 'x' ? [] : p.split('.').map(Number);
    return Number(p);
  });
}

/** Share of the place a set of districts covers, by people or by businesses. */
export function whereShare(place: PlaceDef | undefined, dim: DesignDim, ids: number[]): number {
  if (!ids.length || !place) return 1;
  const wt = (k: number) => {
    const d = place.districts[k];
    if (!d) return 0;
    return dim.by === 'business' ? d.weight * (d.skew.business ?? 1) * (0.6 + 0.4 * (d.skew.young ?? 1)) : d.weight;
  };
  let all = 0;
  for (let k = 0; k < place.districts.length; k++) all += wt(k);
  return all > 0 ? ids.reduce((a, k) => a + wt(k), 0) / all : 1;
}

/** The districts a design reaches, as indices: every one when it names none. */
export function reachOf(l: Lever, v: DesignValue[], place: PlaceDef): number[] {
  const i = l.design!.dims.findIndex((d) => d.kind === 'where');
  const ids = i >= 0 ? (v[i] as number[]) : [];
  return ids.length ? ids : place.districts.map((_, k) => k);
}

export interface Compiled {
  o: Option;
  /** One-time cost to set it up, $ per resident. */
  capital: number;
}

/**
 * What a design does. Good effects grow a little less than the dose; harm and opposition grow
 * faster than it, so a heavy version is resisted more than twice as hard as a light one.
 */
export function compileDesign(l: Lever, v: DesignValue[], place?: PlaceDef): Compiled {
  const on = l.options[1]!;
  let A = 1;
  let L = 1;
  let E = 1;
  let H = 1;
  let C = 1;
  let R = 1;
  let K = 1;
  let econ = 0;
  let soc = 0;
  const adds: { a: Partial<Option>; k: number }[] = [];
  const dims = l.design!.dims;
  dims.forEach((d, i) => {
    const x = v[i] ?? dimDefault(d);
    if (d.kind === 'where') A *= whereShare(place, d, x as number[]);
    else if (d.kind === 'level') L *= (x as number) / (d.ref ?? 1);
    else if (d.kind === 'multi') {
      const items = d.items!;
      const chosen = (x as number[]).map((k) => items[k]).filter(Boolean) as DesignItem[];
      const total = items.reduce((a, it) => a + (it.w ?? 1), 0);
      const got = chosen.reduce((a, it) => a + (it.w ?? 1), 0);
      A *= total > 0 ? got / total : 0;
      if (got > 0) {
        // Next to the measure with everything in it, which is what `on` describes.
        const mean = (xs: DesignItem[], f: (it: DesignItem) => number | undefined) => xs.reduce((a, it) => a + (it.w ?? 1) * (f(it) ?? 1), 0) / xs.reduce((a, it) => a + (it.w ?? 1), 0);
        const avg = (f: (it: DesignItem) => number | undefined) => mean(chosen, f) / mean(items, f);
        E *= avg((it) => it.e);
        H *= avg((it) => it.h);
        C *= avg((it) => it.c);
        R *= avg((it) => it.r);
        K *= avg((it) => it.k);
      }
      for (const it of chosen) {
        if (it.add) adds.push({ a: it.add, k: (it.w ?? 1) / Math.max(1e-9, total) });
        econ += it.econ ?? 0;
        soc += it.soc ?? 0;
      }
    } else {
      const it = d.items![x as number] ?? d.items![0]!;
      E *= it.e ?? 1;
      H *= it.h ?? 1;
      C *= it.c ?? 1;
      R *= it.r ?? 1;
      K *= it.k ?? 1;
      if (it.add) adds.push({ a: it.add, k: 1 });
      econ += it.econ ?? 0;
      soc += it.soc ?? 0;
    }
  });
  const dose = Math.max(0, L);
  const good = A * dose ** 0.85 * E;
  const harm = A * dose ** 1.35 * H;
  const fx = (val: number) => val * (val >= 0 ? good : harm);
  // Interests and moods: what pleases scales like a benefit, what angers like harm.
  const mapR = <K extends string>(r: Partial<Record<K, number>> | undefined, f: (x: number) => number) =>
    r ? (Object.fromEntries(Object.entries(r).map(([k, x]) => [k, f(x as number)])) as Record<K, number>) : undefined;
  const o: Option = {
    label: '',
    ind: mapR(on.ind, fx),
    m: mapR(on.m, fx),
    appeal: mapR(on.appeal, fx),
    stake: mapR(on.stake, fx),
    set: mapR(on.set as Record<string, number> | undefined, (x) => x * A * dose * E) as OptionSet | undefined,
    cost: on.cost ? on.cost * A * dose * C : undefined,
    rev: on.rev ? on.rev * A * dose * R : undefined,
    local: on.local !== undefined ? on.local * (on.local >= 0 ? dose ** 0.85 * E : dose ** 1.35 * H) : undefined,
    econ: on.econ !== undefined || econ ? (on.econ ?? 0) * (0.55 + 0.45 * Math.min(1.8, dose)) + econ : undefined,
    soc: on.soc !== undefined || soc ? (on.soc ?? 0) * (0.55 + 0.45 * Math.min(1.8, dose)) + soc : undefined,
  };
  for (const { a, k } of adds) addFx(o, a, A * k);
  return { o, capital: (l.capital ?? 0) * A * dose * K };
}

function addFx(into: Option, a: Partial<Option>, k: number) {
  const num = (x: Record<string, number> | undefined, y: Record<string, number> | undefined) => {
    if (!y) return x;
    const out = { ...x };
    for (const [key, val] of Object.entries(y)) out[key] = (out[key] ?? 0) + val * k;
    return out;
  };
  into.ind = num(into.ind as Record<string, number>, a.ind as Record<string, number>) as Option['ind'];
  into.m = num(into.m, a.m);
  into.appeal = num(into.appeal as Record<string, number>, a.appeal as Record<string, number>) as Option['appeal'];
  into.stake = num(into.stake, a.stake);
  into.set = num(into.set as Record<string, number>, a.set as Record<string, number>) as OptionSet | undefined;
  if (a.cost) into.cost = (into.cost ?? 0) + a.cost * k;
  if (a.rev) into.rev = (into.rev ?? 0) + a.rev * k;
  if (a.local) into.local = (into.local ?? 0) + a.local;
}

/** The difference two options make, as one option (b minus a). */
export function diffOption(a: Option, b: Option, label: string): Option {
  const out: Option = { label };
  addFx(out, b, 1);
  addFx(out, { ind: a.ind, m: a.m, appeal: a.appeal, stake: a.stake, set: a.set, cost: a.cost, rev: a.rev }, -1);
  out.local = (b.local ?? 0) - (a.local ?? 0) || undefined;
  return out;
}

const fmtNum = (x: number) => (Math.abs(x - Math.round(x)) < 1e-6 ? String(Math.round(x)) : x.toFixed(x < 10 ? 1 : 0));
export const levelText = (d: DesignDim, x: number) => (d.unit?.startsWith('$') ? `$${fmtNum(x)}${d.unit.slice(1)}` : `${fmtNum(x)}${d.unit ?? ''}`);

/** "Station Village and Mill Pond · 1.5% · hotels and short rentals". */
export function designSummary(l: Lever, s: string, place?: PlaceDef): string {
  if (s === OFF) return l.options[0]!.label;
  const v = decodeDesign(l, s);
  const list = (xs: string[]) => xs.join(', ').replace(/, ([^,]*)$/, ' and $1');
  const parts: string[] = [];
  l.design!.dims.forEach((d, i) => {
    const x = v[i]!;
    if (d.kind === 'where') {
      const ids = x as number[];
      if (!place || !ids.length || ids.length === place.districts.length) parts.push('everywhere');
      else parts.push(ids.length > 3 ? `${ids.length} districts` : list(ids.map((k) => place.districts[k]?.name ?? `district ${k + 1}`)));
    } else if (d.kind === 'level') parts.push(levelText(d, x as number));
    else if (d.kind === 'multi') {
      const ids = x as number[];
      parts.push(ids.length === d.items!.length && ids.length > 2 ? `all ${d.name.toLowerCase()}` : ids.length ? list(ids.map((k) => d.items![k]!.label.toLowerCase())) : `no ${d.name.toLowerCase()}`);
    } else parts.push(d.items![x as number]!.label.toLowerCase());
  });
  const t = parts.join(' · ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ---------- a change of design, as one decision ----------

const MARK = '^';
export const isChange = (id: string) => id.startsWith(MARK);
export const changeId = (base: string, placeId: string, from: string, to: string) => [MARK + base, placeId, from, to].join(MARK);
export function parseChange(id: string) {
  const [, base, placeId, from, to] = id.split(MARK);
  if (!base || !placeId || !from || !to) throw new Error(`Unknown design change ${id}`);
  return { base, placeId, from, to };
}

/** The design a measure has in a place right now, or OFF. */
export function designNow(l: Lever, settings: Record<string, number>, designs?: Record<string, string>): string {
  if (!(settings[l.id] ?? 0)) return OFF;
  return designs?.[l.id] ?? encodeDesign(l, defaultDesign(l));
}

/** What a design does, or nothing when it is OFF. */
const compiled = new Map<string, Compiled>();
/** What a design does, or nothing when it is OFF. Shared between callers: treat as read-only. */
export function designOption(l: Lever, s: string, place?: PlaceDef): Compiled {
  if (s === OFF) return { o: { ...l.options[0]! }, capital: 0 };
  const key = `${l.id}|${s}|${place?.id ?? ''}`;
  let c = compiled.get(key);
  if (!c) {
    if (compiled.size > 5000) compiled.clear();
    compiled.set(key, (c = compileDesign(l, decodeDesign(l, s), place)));
  }
  return c;
}

/** How each district takes a design: positive likes having it on its doorstep. */
const locals = new Map<string, number[]>();
/** How each district takes a design: positive likes having it on its doorstep. Shared: treat as read-only. */
export function designLocal(l: Lever, s: string, place: PlaceDef): number[] {
  const key = `${l.id}|${s}|${place.id}`;
  let out = locals.get(key);
  if (!out) {
    if (locals.size > 5000) locals.clear();
    locals.set(key, (out = localOf(l, s, place)));
  }
  return out;
}

function localOf(l: Lever, s: string, place: PlaceDef): number[] {
  const out = place.districts.map(() => 0);
  if (s === OFF) return out;
  const v = decodeDesign(l, s);
  const c = designOption(l, s, place).o;
  const reach = new Set(reachOf(l, v, place));
  const where = l.design!.dims.some((d) => d.kind === 'where');
  place.districts.forEach((_, k) => {
    if (reach.has(k)) out[k] = (c.local ?? 0) + (where && reach.size < place.districts.length ? 0.15 * Math.sign(c.local ?? 0) : 0);
  });
  return out;
}

/** A change from one design to another, as a dial with two positions: as it is, and as proposed. */
export function changeLever(base: Lever, place: PlaceDef, from: string, to: string): Lever {
  const a = designOption(base, from, place);
  const b = designOption(base, to, place);
  const fromLabel = designSummary(base, from, place);
  const toLabel = designSummary(base, to, place);
  const delta = diffOption(a.o, b.o, toLabel);
  delta.econ = b.o.econ;
  delta.soc = b.o.soc;
  delta.local = undefined;
  const grows = b.capital > a.capital + 1e-9;
  const la = designLocal(base, from, place);
  const lb = designLocal(base, to, place);
  return {
    id: changeId(base.id, place.id, from, to), area: base.area, name: base.name, line: base.line, hint: base.hint,
    kind: 'program', options: [{ label: fromLabel, econ: a.o.econ, soc: a.o.soc }, delta], def: 0, purse: base.purse,
    capital: grows ? b.capital - a.capital : undefined, months: grows ? base.months : undefined,
    change: { base: base.id, placeId: place.id, from, to }, localBy: Object.fromEntries(place.districts.map((d, k) => [d.id, lb[k]! - la[k]!])),
  };
}

/** A few changes someone might bring to a design in force: a little more, a little less, narrower, wider. */
export function designTweaks(l: Lever, s: string, place: PlaceDef): string[] {
  if (s === OFF) return [];
  const v = decodeDesign(l, s);
  const out = new Set<string>();
  l.design!.dims.forEach((d, i) => {
    const x = v[i]!;
    const put = (y: DesignValue) => out.add(encodeDesign(l, v.map((z, j) => (j === i ? y : z))));
    if (d.kind === 'level') {
      const step = 2 * (d.step ?? 1);
      if ((x as number) - step >= (d.min ?? 0) - 1e-9) put((x as number) - step);
      if ((x as number) + step <= (d.max ?? Infinity) + 1e-9) put((x as number) + step);
    } else if (d.kind === 'multi') {
      const ids = x as number[];
      if (ids.length > 1) put(ids.slice(0, -1));
      const missing = d.items!.map((_, k) => k).find((k) => !ids.includes(k));
      if (missing !== undefined) put([...ids, missing]);
    } else if (d.kind === 'where') {
      const ids = x as number[];
      if (ids.length) put([]);
      else if (place.districts.length > 2) put(place.districts.map((_, k) => k).filter((k) => k !== 0));
    }
  });
  out.delete(s);
  return [...out];
}

export type { DesignDef };
