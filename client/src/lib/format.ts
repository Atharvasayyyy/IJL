/**
 * Display helpers for the units the old backend stores.
 *
 *   weight  → milligrams          12500  → "12.500 g"
 *   touch   → percent × 100       8350   → "83.50%"
 *   money   → paise               150000 → "₹1,500.00"
 *   time    → working minutes     660    → "1 day" (with an 11-hour shop day)
 *   stamps  → "YYYY-MM-DDTHH:mm" IST → "24 Dec, 3:00 PM"
 *
 * The server wants decimal STRINGS on input ("12.500", "83.50", "1500.00");
 * the *ToInput helpers produce those from stored values for edit forms.
 */
import type { Order, ShopCalendar, Stamp } from "@/api";

const DASH = "—";

/* ---------------- Weight (mg) ---------------- */

export function formatWeight(mg: number | null | undefined, unit = true): string {
  if (mg == null) return DASH;
  const g = (mg / 1000).toFixed(3);
  return unit ? g + " g" : g;
}

/** Sum of order weights, formatted. */
export function formatTotalWeight(orders: { grams: number }[]): string {
  return formatWeight(orders.reduce((s, o) => s + o.grams, 0));
}

export const mgToGramsInput = (mg: number) => (mg / 1000).toFixed(3);

/* ---------------- Touch / purity (% × 100) ---------------- */

export function formatTouch(touch: number | null | undefined): string {
  if (touch == null) return DASH;
  return (touch / 100).toFixed(2) + "%";
}

export const touchToInput = (touch: number) => (touch / 100).toFixed(2);

/* ---------------- Money (paise) ---------------- */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

export function formatMoney(paise: number | null | undefined): string {
  if (paise == null) return DASH;
  return inr.format(paise / 100);
}

/** Short rupees for print: "₹ 15,000" or "₹ 2,450.50". */
export function formatRupees(paise: number | null | undefined): string {
  if (paise == null) return DASH;
  return "₹ " + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export const paiseToInput = (paise: number | null) =>
  paise == null ? "" : (paise / 100).toFixed(2);

/* ---------------- Working time ---------------- */

const DEFAULT_DAY_MINUTES = 11 * 60; // 660: shop open 10:00 – 21:00

/** Minutes in one working day = (close − open) hours. */
export function workingDayMinutes(calendar?: Pick<ShopCalendar, "open" | "close">): number {
  if (!calendar || calendar.close <= calendar.open) return DEFAULT_DAY_MINUTES;
  return (calendar.close - calendar.open) * 60;
}

export function minutesToDays(mins: number, calendar?: ShopCalendar): number {
  return mins / workingDayMinutes(calendar);
}

/** Whole minutes for a number of working days (used when saving settings). */
export function daysToMinutes(days: number, calendar?: ShopCalendar): number {
  return Math.round(days * workingDayMinutes(calendar));
}

/** "1.5 days", "1 day". */
export function formatDays(mins: number, calendar?: ShopCalendar): string {
  const d = Math.round(minutesToDays(mins, calendar) * 10) / 10;
  return d + (d === 1 ? " day" : " days");
}

/** Short duration of working time: "45m", "3h 20m", "2d 4h" (d = working days). */
export function formatDuration(mins: number | null | undefined, calendar?: ShopCalendar): string {
  if (mins == null) return DASH;
  const day = workingDayMinutes(calendar);
  const d = Math.floor(mins / day);
  const h = Math.floor((mins % day) / 60);
  const m = Math.round(mins % 60);
  if (d) return h ? `${d}d ${h}h` : `${d}d`;
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

/* ---------------- Timestamps (IST, no offset) ----------------
 * Parsed by hand: never pass these to new Date() without "Z",
 * or the browser will shift them by its own timezone.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(s: Stamp) {
  const [date = "", time = ""] = s.split("T");
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time ? time.split(":").map(Number) : [NaN, NaN];
  return { y: y!, mo: mo!, d: d!, h: h!, mi: mi! };
}

/** "24 Dec, 3:00 PM" (or "24 Dec" if no time). Adds the year if it differs from `relativeTo`'s. */
export function formatStamp(s: Stamp | null | undefined, relativeTo?: Stamp): string {
  if (!s) return DASH;
  const { y, mo, d, h, mi } = parts(s);
  const year = relativeTo && !relativeTo.startsWith(String(y)) ? " " + y : "";
  const date = `${d} ${MONTHS[mo - 1]}${year}`;
  if (Number.isNaN(h)) return date;
  const hour12 = h % 12 || 12;
  return `${date}, ${hour12}:${String(mi).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "24 Dec" */
export function formatDate(s: Stamp | null | undefined, relativeTo?: Stamp): string {
  if (!s) return DASH;
  return formatStamp(s.slice(0, 10), relativeTo);
}

/** "3:00 PM" */
export function formatTime(s: Stamp | null | undefined): string {
  if (!s || s.length < 16) return DASH;
  return formatStamp(s).split(", ")[1] ?? DASH;
}

/** "YYYY-MM-DD" n calendar days after the stamp's date. */
export function addDays(s: Stamp, n: number): string {
  return new Date(Date.parse(s.slice(0, 10) + "T00:00Z") + n * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** A stamp is already the format <input type="datetime-local"> uses. */
export const stampToInput = (s: Stamp) => s.slice(0, 16);

/* ---------------- Order status ---------------- */

export type OrderStatus =
  | "Overdue"
  | "On Hold"
  | "Stage Late"
  | "In Transit"
  | "At Risk"
  | "Ready to Collect"
  | "Delivered"
  | "On Time";

export type StatusTone = "red" | "amber" | "blue" | "gold" | "green" | "gray";

export const STATUS_TONE: Record<OrderStatus, StatusTone> = {
  Overdue: "red",
  "Stage Late": "red",
  "On Hold": "amber",
  "At Risk": "amber",
  "In Transit": "blue",
  "Ready to Collect": "gold",
  Delivered: "gray",
  "On Time": "green",
};

/** Lower = more urgent. Useful for sorting. */
export const STATUS_RANK: Record<OrderStatus, number> = {
  Overdue: 0,
  "On Hold": 1,
  "Stage Late": 2,
  "In Transit": 3,
  "At Risk": 4,
  "Ready to Collect": 5,
  "On Time": 6,
  Delivered: 7,
};

type StatusFields = Pick<
  Order,
  "delivered" | "late" | "hold" | "stageLate" | "waiting" | "sent" | "prediction" | "stage"
>;

/**
 * One headline status per order.
 * Priority: Delivered (closed) > Overdue > On Hold > Stage Late > In Transit > At Risk
 *           > Ready to Collect > On Time.
 * An order sitting at Delivery past its promise shows "Overdue", not "Ready to Collect".
 */
export function orderStatus(o: StatusFields): OrderStatus {
  if (o.delivered) return "Delivered";
  if (o.late) return "Overdue";
  if (o.hold) return "On Hold";
  if (o.stageLate) return "Stage Late";
  if (o.waiting || o.sent) return "In Transit";
  if (o.prediction?.risk) return "At Risk";
  if (o.stage === "Delivery") return "Ready to Collect";
  return "On Time";
}

/** Sort: most urgent first, then earliest promise. */
export function byUrgency(a: Order, b: Order) {
  return STATUS_RANK[orderStatus(a)] - STATUS_RANK[orderStatus(b)] || a.due.localeCompare(b.due);
}

/** Karigar display text is stored as "Name · abc123" — show just the name. */
export const artisanName = (artisan: string) => artisan.split(" · ")[0] ?? "";

/* ---------------- Stitch design date formats ---------------- */

/** "2026-12-16" or a stamp → "16-12-2026" (format used in the Stitch designs). */
export function formatDmy(s: Stamp | null | undefined): string {
  if (!s) return DASH;
  const [y, m, d] = s.slice(0, 10).split("-");
  return `${d}-${m}-${y}`;
}

/** Stamp → "03:35 PM" (zero-padded 12-hour clock). */
export function formatClock(s: Stamp | null | undefined): string {
  if (!s || s.length < 16) return DASH;
  const h = Number(s.slice(11, 13));
  return `${String(h % 12 || 12).padStart(2, "0")}:${s.slice(14, 16)} ${h < 12 ? "AM" : "PM"}`;
}
