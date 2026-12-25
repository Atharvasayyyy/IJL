/**
 * Mock data for the Dashboard (Stitch design "Dashboard — IJPL Order Tracking CRM").
 * FRONTEND ONLY. Every value here is fictional.
 *
 * TODO: new backend — replace with real figures. What the old backend could supply
 * is noted on each block; the rest is listed in TODO_BACKEND.md.
 */
import type { OrderStatus } from "@/lib/format";

/* ---------------- Summary cards ---------------- */
// Old backend: pending/delayed/due counts and new-order grams can be computed from /desk orders.
// "vs last week" trends cannot (no history snapshots).

export const SUMMARY = {
  pending: { value: 148, trend: 8.4 },
  delayed: { value: 22, trend: -12.0 },
  /** Deliveries due in the next `horizonDays` days */
  dueSoon: { value: 14, horizonDays: 2 },
  /** Milligrams, like the old backend */
  newOrderMg: { value: 1_428_500, trend: 14.2 },
};

/* ---------------- Process status (stage cards) ---------------- */

export const STAGES: { id: string; label: string; inProcess: number; delayed: number }[] = [
  { id: "cad", label: "CAD", inProcess: 32, delayed: 5 },
  { id: "cam", label: "CAM", inProcess: 24, delayed: 3 },
  { id: "wax", label: "Wax", inProcess: 31, delayed: 4 },
  { id: "casting", label: "Casting", inProcess: 28, delayed: 6 },
  { id: "factory", label: "Factory", inProcess: 33, delayed: 4 },
];

/** Sidebar "Orders" counters */
export const ORDER_COUNTS = { inProcess: 126, delayed: 22, delivered: 84 };

/* ---------------- On-time target gauge ---------------- */
// TODO: new backend — no SLA target setting and no period aggregates in the old backend.

export type GaugePeriod = "month" | "week" | "today";

export const GAUGE: Record<GaugePeriod, { label: string; pct: number; delta: number; target: number; onTime: number; delayed: number }> = {
  month: { label: "This Month", pct: 85.14, delta: 4.2, target: 90, onTime: 126, delayed: 22 },
  week: { label: "This Week", pct: 78.5, delta: -11.5, target: 90, onTime: 44, delayed: 12 },
  today: { label: "Today", pct: 91.67, delta: 1.7, target: 90, onTime: 22, delayed: 2 },
};

/* ---------------- Order & output trend (monthly) ---------------- */
// TODO: new backend — monthly aggregates (old backend has no reporting endpoint).

export let TREND_YEAR = 2026;
export const TREND = [
  { month: "Jan", newOrders: 96, completed: 78, delayed: 14 },
  { month: "Feb", newOrders: 112, completed: 92, delayed: 16 },
  { month: "Mar", newOrders: 102, completed: 84, delayed: 12 },
  { month: "Apr", newOrders: 130, completed: 110, delayed: 21 },
  { month: "May", newOrders: 122, completed: 104, delayed: 19 },
  { month: "Jun", newOrders: 150, completed: 128, delayed: 24 },
  { month: "Jul", newOrders: 140, completed: 120, delayed: 20 },
  { month: "Aug", newOrders: 172, completed: 146, delayed: 18 },
  { month: "Sep", newOrders: 156, completed: 132, delayed: 19 },
  { month: "Oct", newOrders: 166, completed: 142, delayed: 17 },
  { month: "Nov", newOrders: 160, completed: 136, delayed: 14 },
  { month: "Dec", newOrders: 178, completed: 152, delayed: 15 },
];
/** Month selected when the page opens (index into TREND) */
export let TREND_DEFAULT_MONTH = 7;

/** Live mode (src/data): set from the server date. */
export function setTrendPeriod(year: number, month: number) {
  TREND_YEAR = year;
  TREND_DEFAULT_MONTH = month;
}

/* ---------------- Upcoming & latest orders ---------------- */

export interface DashboardOrder {
  no: string;
  customer: string;
  item: string;
  /** Purity × 100, like the old backend (8350 = 83.50%) */
  touch: number;
  stage: "CAD" | "CAM" | "Wax" | "Casting" | "Factory" | "Delivery";
  /** Promised delivery date "YYYY-MM-DD" */
  due: string;
  status: OrderStatus;
}

export const ORDERS: DashboardOrder[] = [
  { no: "JW24001", customer: "Nasirbhai Mulla", item: "22K Gold Ring", touch: 8350, stage: "Casting", due: "2026-12-16", status: "Overdue" },
  { no: "JW24002", customer: "Rajesh Soni", item: "22K Gold Necklace", touch: 9160, stage: "Factory", due: "2026-12-17", status: "Stage Late" },
  { no: "JW24003", customer: "Mahesh Zaveri", item: "18K Gold Bangles", touch: 7500, stage: "Wax", due: "2026-12-18", status: "At Risk" },
  { no: "JW24004", customer: "Kiran Jewellers", item: "925 Silver Anklet", touch: 9250, stage: "Delivery", due: "2026-12-19", status: "Ready to Collect" },
  { no: "JW24005", customer: "Bhavin Parekh", item: "20K Gold Pendant", touch: 8350, stage: "CAD", due: "2026-12-20", status: "On Time" },
  { no: "JW24006", customer: "Sonal Gold", item: "925 Silver Chain", touch: 9250, stage: "CAM", due: "2026-12-20", status: "In Transit" },
  { no: "JW24007", customer: "Farhan Shaikh", item: "22K Gold Kada", touch: 9160, stage: "Factory", due: "2026-12-19", status: "On Time" },
  { no: "JW24008", customer: "Leela Ornaments", item: "18K Rose Gold Earrings", touch: 7500, stage: "Casting", due: "2026-12-19", status: "At Risk" },
  { no: "JW24009", customer: "Pooja Shah", item: "22K Gold Mangalsutra", touch: 9160, stage: "CAM", due: "2026-12-22", status: "On Time" },
  { no: "JW24010", customer: "Ravi Chains", item: "925 Silver Bracelet", touch: 9250, stage: "Wax", due: "2026-12-17", status: "Overdue" },
  { no: "JW24011", customer: "Anil Kothari", item: "22K Gold Chain", touch: 9160, stage: "Delivery", due: "2026-12-18", status: "Ready to Collect" },
  { no: "JW24012", customer: "Meena Jewels", item: "20K Gold Ring", touch: 8350, stage: "CAD", due: "2026-12-24", status: "On Time" },
  { no: "JW24013", customer: "Deepak Bangles", item: "22K Gold Bangles", touch: 9160, stage: "Factory", due: "2026-12-19", status: "In Transit" },
  { no: "JW24014", customer: "Hetal Desai", item: "18K Gold Pendant", touch: 7500, stage: "Casting", due: "2026-12-18", status: "Stage Late" },
];

/** Statuses counted as "Overdue" by the table's quick filter (late overall or late at a stage). */
export const DELAYED_STATUSES: OrderStatus[] = ["Overdue", "Stage Late"];

/* ---------------- Order mix by type ---------------- */
// Old backend: computable from /desk orders (typeName of open orders).

export const ORDER_MIX: { type: string; orders: number; tone: string }[] = [
  { type: "Gold Casting Jobwork", orders: 62, tone: "bg-accent" },
  { type: "Gold Ready Wholesale", orders: 38, tone: "bg-primary" },
  { type: "Beads Casting Jobwork", orders: 27, tone: "bg-accent/70" },
  { type: "Silver Casting Jobwork", orders: 21, tone: "bg-primary/65" },
];
