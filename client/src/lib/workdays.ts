/**
 * Day-level working calendar for planning stage dates.
 * A stage of N days ends N working days after it starts (closed weekdays and holidays skipped);
 * the next stage starts on that end date. Dates are "YYYY-MM-DD".
 *
 * The old backend plans in working minutes (shop hours); this day-level version is what the
 * design shows. TODO: new backend — use the server's plan (getPlan) instead.
 */
export interface WorkCalendar {
  off: number[];
  holidays: string[];
}

const toUtc = (d: string) => Date.parse(d + "T00:00Z");
const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10);

export function isWorkingDay(d: string, cal: WorkCalendar) {
  return !cal.off.includes(new Date(toUtc(d)).getUTCDay()) && !cal.holidays.includes(d);
}

export function addWorkingDays(start: string, days: number, cal: WorkCalendar): string {
  let t = toUtc(start);
  let left = days;
  for (let guard = 0; left > 0 && guard < 3660; guard++) {
    t += 86_400_000;
    if (isWorkingDay(fromUtc(t), cal)) left--;
  }
  return fromUtc(t);
}

export interface PlannedStage<S extends string = string> {
  stage: S;
  days: number;
  start: string;
  end: string;
}

export function planStages<S extends string>(
  start: string,
  route: { stage: S; days: number }[],
  cal: WorkCalendar,
): PlannedStage<S>[] {
  let at = start;
  return route.map(({ stage, days }) => {
    const end = addWorkingDays(at, days, cal);
    const p = { stage, days, start: at, end };
    at = end;
    return p;
  });
}
