// Day numbers ↔ dates. Day 0 is Fri 1 Jan 2027 (UTC).

const EPOCH = Date.UTC(2027, 0, 1);
const MS_DAY = 86_400_000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function toDate(day: number): Date {
  return new Date(EPOCH + day * MS_DAY);
}

export function dayOf(year: number, month: number, date: number): number {
  return Math.round((Date.UTC(year, month, date) - EPOCH) / MS_DAY);
}

export function weekday(day: number): number {
  return toDate(day).getUTCDay();
}

export function formatDay(day: number, withYear = true): string {
  const d = toDate(day);
  const s = `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return withYear ? `${s} ${d.getUTCFullYear()}` : s;
}

export function ymd(day: number): { y: number; m: number; d: number } {
  const d = toDate(day);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
}

/** Council meets on the 1st and 3rd Monday of each month. */
export function isMeetingDay(day: number): boolean {
  if (weekday(day) !== 1) return false;
  const date = toDate(day).getUTCDate();
  return date <= 7 || (date >= 15 && date <= 21);
}

export function nextMeeting(after: number, skip = 0): number {
  let d = after + 1;
  let left = skip;
  for (;;) {
    if (isMeetingDay(d)) {
      if (left === 0) return d;
      left--;
    }
    d++;
  }
}

/** Election Day: the Tuesday after the first Monday of November. */
export function electionDay(year: number): number {
  let d = dayOf(year, 10, 1);
  while (weekday(d) !== 1) d++;
  return d + 1;
}

// ---------- times of day ----------

/** Every day has three slots you can book. */
export const PARTS = ['Morning', 'Afternoon', 'Evening'] as const;
export const slotOf = (day: number, part: number) => day * 3 + part;
export const slotDay = (slot: number) => Math.floor(slot / 3);
export const slotPart = (slot: number) => ((slot % 3) + 3) % 3;
/** "Tue 5 Jan, morning". */
export const formatSlot = (slot: number, withYear = false) => `${formatDay(slotDay(slot), withYear)}, ${PARTS[slotPart(slot)]!.toLowerCase()}`;
