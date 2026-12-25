/**
 * Reports (Stitch design "Reports"). FRONTEND ONLY: every report is computed in the browser from
 * the shared mock orders (src/mocks/dashboard.ts), so the numbers match the Dashboard and orders
 * booked on the New Order page or moved on Scan QR show up here.
 *
 * TODO: new backend — a reporting endpoint (old backend: settings.reports + /desk orders; it has
 * no stage due times, so "Stage Late (+Nd)" uses a mock 1 day).
 */
import { DELAYED_STATUSES, ORDERS, type DashboardOrder } from "./dashboard";
import { getJobCard, orderTypeOf } from "./jobCards";
import { ITEMS } from "./masters";
import type { OrderStatus } from "@/lib/format";

export type ReportId = "delayed" | "grams" | "retail" | "wholesale" | "silver" | "upcoming" | "calendar";

export const REPORT_IDS: ReportId[] = ["delayed", "grams", "retail", "wholesale", "silver", "upcoming", "calendar"];

export const REPORT_TITLE: Record<ReportId, string> = {
  delayed: "Delayed Orders",
  grams: "Total Grams of New Orders",
  retail: "Retail Ready Pending",
  wholesale: "Wholesale Ready Pending",
  silver: "Silver Casting Pending",
  upcoming: "Upcoming 2-Day Deliveries",
  calendar: "Deliveries by Date",
};

/** Reports filtered by the date range picker (others are "as of" the top-bar date). */
export const RANGED: ReportId[] = ["delayed", "grams"];

export const PRODUCTION_STAGES = ["CAD", "CAM", "Wax", "Casting", "Factory"] as const;

export interface ReportRow {
  no: string;
  customer: string;
  item: string;
  typeLabel: string;
  typeId: string | undefined;
  stage: DashboardOrder["stage"];
  /** Milligrams */
  weightMg: number;
  /** "YYYY-MM-DD" */
  due: string;
  /** "YYYY-MM-DD" */
  placed: string;
  status: OrderStatus;
  /** Days late (delayed orders only) */
  delayDays: number;
  category: string;
}

export interface Kpi {
  label: string;
  value: string;
  /** Red number (the design shows the delayed count in red) */
  alert?: boolean;
}

export interface Bar {
  label: string;
  value: number;
  /** Text above the bar */
  display: string;
}

export interface Report {
  kpis: [Kpi, Kpi, Kpi];
  chartTitle: string;
  bars: Bar[];
  /** Highlight colour for the tallest bar */
  peakTone: "error" | "accent";
  rows: ReportRow[];
  /** Last table column: the delay chip or the order status */
  lastColumn: "delay" | "status";
}

export interface Range {
  /** "YYYY-MM-DD" */
  from: string;
  to: string;
}

const DAY_MS = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

export function addDays(day: string, n: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const CATEGORY_WORDS: [RegExp, string][] = [
  [/ring/i, "Rings"],
  [/bangle|kada/i, "Bangles"],
  [/necklace|haram/i, "Necklaces"],
  [/earring|jhumka/i, "Earrings"],
  [/chain/i, "Chains"],
  [/mangalsutra/i, "Mangalsutra"],
  [/pendant/i, "Pendants"],
];

/** Item master category, else a guess from the item name. */
function categoryOf(item: string) {
  const master = ITEMS.find((i) => i.name.toLowerCase() === item.toLowerCase());
  if (master) return master.category;
  return CATEGORY_WORDS.find(([re]) => re.test(item))?.[1] ?? "Others";
}

const isDelayed = (o: { status: OrderStatus }) => DELAYED_STATUSES.includes(o.status);

/** All open orders with their job card details, as report rows. */
export function reportRows(today: string): ReportRow[] {
  return ORDERS.map((o) => {
    const card = getJobCard(o.no);
    const late = isDelayed(o);
    return {
      no: o.no,
      customer: o.customer,
      item: o.item,
      typeLabel: card ? orderTypeOf(card.typeId).label : "—",
      typeId: card?.typeId,
      stage: o.stage,
      weightMg: card?.weightMg ?? 0,
      due: o.due,
      placed: card?.placedAt.slice(0, 10) ?? o.due,
      status: o.status,
      // Overdue: days past the delivery date. Stage Late: TODO new backend (stage due times), mock 1 day.
      delayDays: late ? Math.max(1, o.status === "Overdue" ? daysBetween(o.due, today) : 1) : 0,
      category: categoryOf(o.item),
    };
  });
}

export const grams = (mg: number) => mg / 1000;
const g1 = (mg: number) => `${grams(mg).toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} g`;
const sumMg = (rows: ReportRow[]) => rows.reduce((s, r) => s + r.weightMg, 0);

function byStage(rows: ReportRow[], stages: readonly string[] = PRODUCTION_STAGES): Bar[] {
  return stages.map((s) => {
    const n = rows.filter((r) => r.stage === s).length;
    return { label: s, value: n, display: String(n) };
  });
}

const inRange = (day: string, r: Range) => (!r.from || day >= r.from) && (!r.to || day <= r.to);

function pending(rows: ReportRow[], typeId: string, noun: string, title: string): Report {
  const list = rows.filter((r) => r.typeId === typeId && r.stage !== "Delivery");
  return {
    kpis: [
      { label: `${noun} Pending Orders`, value: String(list.length) },
      { label: `Delayed ${noun}`, value: String(list.filter(isDelayed).length) },
      { label: `Total ${noun} Weight`, value: g1(sumMg(list)) },
    ],
    chartTitle: `${title} by Stage`,
    bars: byStage(list),
    peakTone: "accent",
    rows: list,
    lastColumn: "status",
  };
}

/** Builds one report. `today` = top-bar date, `range` = report date range. */
export function buildReport(id: Exclude<ReportId, "calendar">, today: string, range: Range): Report {
  const rows = reportRows(today);
  switch (id) {
    case "delayed": {
      const list = rows.filter((r) => isDelayed(r) && inRange(r.due, range)).sort((a, b) => b.delayDays - a.delayDays);
      const avg = list.length ? list.reduce((s, r) => s + r.delayDays, 0) / list.length : 0;
      return {
        kpis: [
          { label: "Total Delayed Orders", value: String(list.length), alert: list.length > 0 },
          { label: "Avg Delay Duration", value: `${avg.toFixed(1)} d` },
          { label: "Total Delayed Weight", value: g1(sumMg(list)) },
        ],
        chartTitle: "Delayed Orders by Stage",
        bars: byStage(list),
        peakTone: "error",
        rows: list,
        lastColumn: "delay",
      };
    }
    case "grams": {
      const list = rows.filter((r) => inRange(r.placed, range)).sort((a, b) => b.placed.localeCompare(a.placed));
      const total = sumMg(list);
      const cats = [...new Set(list.map((r) => r.category))].sort();
      return {
        kpis: [
          { label: "New Orders Weight", value: g1(total) },
          { label: "New Orders Count", value: String(list.length) },
          { label: "Avg Order Weight", value: g1(list.length ? total / list.length : 0) },
        ],
        chartTitle: "New Order Grams by Category",
        bars: cats.map((c) => {
          const mg = sumMg(list.filter((r) => r.category === c));
          return { label: c, value: mg, display: grams(mg).toFixed(1) };
        }),
        peakTone: "accent",
        rows: list,
        lastColumn: "status",
      };
    }
    case "retail":
      return pending(rows, "retail", "Retail", "Retail Ready");
    case "wholesale":
      return pending(rows, "wholesale", "Wholesale", "Wholesale Ready");
    case "silver":
      return pending(rows, "silver", "Silver", "Silver Casting");
    case "upcoming": {
      const end = addDays(today, 2);
      const list = rows.filter((r) => r.due >= today && r.due <= end).sort((a, b) => a.due.localeCompare(b.due));
      return {
        kpis: [
          { label: "Due in Next 2 Days", value: String(list.length) },
          { label: "Ready for Dispatch", value: String(list.filter((r) => r.stage === "Delivery").length) },
          { label: "In Factory Finishing", value: String(list.filter((r) => r.stage === "Factory").length) },
        ],
        chartTitle: "Upcoming Deliveries by Stage",
        bars: byStage(list, [...PRODUCTION_STAGES, "Delivery"]),
        peakTone: "accent",
        rows: list,
        lastColumn: "status",
      };
    }
  }
}

/** Number shown next to each report in the left list. */
export function reportBadge(id: ReportId, today: string, range: Range): string | null {
  if (id === "calendar") return null;
  const r = buildReport(id, today, range);
  if (id === "grams") return `${Math.round(grams(sumMg(r.rows))).toLocaleString("en-IN")}g`;
  return String(r.rows.length);
}

/** Orders due per day, for the Deliveries by Date calendar. */
export function dueByDay(today: string) {
  const map = new Map<string, ReportRow[]>();
  for (const r of reportRows(today)) map.set(r.due, [...(map.get(r.due) ?? []), r]);
  return map;
}
