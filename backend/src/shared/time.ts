/**
 * Time and the workshop calendar.
 *
 * All times are "YYYY-MM-DDTHH:mm" in IST. Durations are WORKING MINUTES: only the hours
 * between `open` and `close` on working days count (default 10:00–21:00 = 660 min = 1 day).
 */

export type Calendar = {
  /** Opening hour (0–22) */
  open: number;
  /** Closing hour (1–23) */
  close: number;
  /** Weekly days off, 0 = Sunday */
  off: number[];
  /** Holidays "YYYY-MM-DD" */
  holidays: string[];
};

/** Current local time in IST. UTC is used only as arithmetic, never the host's own offset. */
export const now = () =>
  new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);

const toMinutes = (s: string) => Date.parse(s + "Z") / 60000;
const toStamp = (t: number) => new Date(t * 60000).toISOString().slice(0, 16);

/** Working window of the day that contains minute `t`. */
function span(t: number, c: Calendar) {
  const day = Math.floor(t / 1440) * 1440;
  const closed =
    c.off.includes(new Date(day * 60000).getUTCDay()) ||
    c.holidays.includes(toStamp(day).slice(0, 10));
  return {
    start: Math.max(t, day + c.open * 60),
    end: day + (closed ? 0 : c.close * 60),
    next: day + 1440,
  };
}

/** The time after `amount` working minutes from `start`. */
export function addWork(start: string, amount: number, c: Calendar) {
  let at = toMinutes(start);
  while (amount > 0) {
    const s = span(at, c);
    const n = Math.max(0, s.end - s.start);
    if (n >= amount) return toStamp(s.start + amount);
    amount -= n;
    at = s.next;
  }
  return toStamp(at);
}

/** Working minutes between `start` and `end`. */
export function work(start: string, end: string, c: Calendar) {
  let at = toMinutes(start),
    total = 0;
  const stop = toMinutes(end);
  while (at < stop) {
    const s = span(at, c);
    total += Math.max(0, Math.min(stop, s.end) - s.start);
    at = s.next;
  }
  return total;
}
