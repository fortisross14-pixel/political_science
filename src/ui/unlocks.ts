// The careers this device has opened, kept between careers (see engine/unlocks.ts for the rules).
import type { Unlocks } from '../engine/unlocks';

const KEY = 'political-science:unlocks';

const store = () => (globalThis as { localStorage?: Storage }).localStorage;

export function loadUnlocks(): Unlocks {
  try {
    const v = JSON.parse(store()?.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Add to the device's list; returns it. */
export function addUnlocks(keys: string[]): Unlocks {
  const have = loadUnlocks();
  const fresh = keys.filter((k) => !have.includes(k));
  if (!fresh.length) return have;
  const all = [...have, ...fresh];
  try {
    store()?.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode: they last for this visit only */
  }
  return all;
}
