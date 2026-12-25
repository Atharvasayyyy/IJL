/** Days / Hours ↔ working minutes. 1 working day = closing hour − opening hour. */
export type Unit = "days" | "hours";

/** Unit to show a stored time in: days when it is a whole number of days (or half days). */
export const unitFor = (mins: number, dayMins: number): Unit => ((mins * 2) % dayMins === 0 ? "days" : "hours");

/** Minutes → text in the unit ("1.5", "12"). */
export function showIn(mins: number, unit: Unit, dayMins: number) {
  const v = unit === "days" ? mins / dayMins : mins / 60;
  return String(Math.round(v * 100) / 100);
}

/** Text in the unit → whole working minutes, or null when it isn't a number (0 allowed). */
export function toMins(text: string, unit: Unit, dayMins: number): number | null {
  const t = text.trim();
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * (unit === "days" ? dayMins : 60));
}

/** "10 working days", "1 working day 3 h", "6 h". */
export function workingDaysText(mins: number, dayMins: number) {
  const d = Math.floor(mins / dayMins);
  const h = Math.round(((mins % dayMins) / 60) * 10) / 10;
  if (!d) return `${h} h`;
  return `${d} working day${d === 1 ? "" : "s"}${h ? ` ${h} h` : ""}`;
}
