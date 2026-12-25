/**
 * The workshop settings document (stages, order types, calendar, print, report tabs).
 * One source for every page: live mode copies desk.settings here on each /desk load
 * (src/data/fromDesk.ts); mock mode starts from the sample below, shaped like the backend's
 * initialSettings() (backend/src/features/settings/settings.defaults.ts).
 */
import type { ReportTab, Settings, ShopCalendar } from "@/api";

/** 10:00–21:00 → 1 working day = 11 h = 660 min. */
const DAY = 660;

function sampleReports(): ReportTab[] {
  const rows: ReportTab[] = [];
  const add = (id: string, label: string, metric: ReportTab["metric"], type = "", measure: ReportTab["measure"] = "Orders") =>
    rows.push({ id, label, metric, type, measure, stage: "", placement: type ? "Shortcut" : "Card" });
  add("open", "Pending orders", "pending");
  add("late", "Overdue", "overdue");
  add("soon", "Upcoming deliveries", "upcoming");
  add("new", "New order weight", "new", "", "Grams");
  add("retail", "Retail ready", "pending", "retail");
  add("wholesale", "Wholesale ready", "pending", "wholesale");
  add("silver", "Silver casting", "pending", "silver");
  return rows;
}

function sampleSettings(): Settings {
  const processes = ["CAD", "CAM", "Wax", "Casting", "Factory"].map((label, i) => ({ id: "p" + i, label, mins: [2, 2, 1, 1, 4][i]! * DAY }));
  /** Route by process index; mins 0 = the stage default. */
  const route = (...steps: [number, number][]) => steps.map(([i, mins]) => ({ id: "p" + i, mins }));
  return {
    header: "Jewellery Workshop",
    footer: "Please quote your order number when collecting.",
    format: "Full",
    reports: sampleReports(),
    horizon: 2,
    handoff: 60,
    calendar: { open: 10, close: 21, off: [0], holidays: [] },
    processes,
    types: [
      { id: "gold", label: "Gold Casting Jobwork", target: 0, route: route([0, 0], [1, 0], [2, 0], [3, 0]) },
      { id: "beads", label: "Beads Casting Jobwork", target: 0, route: route([0, 0], [1, DAY], [2, 0], [3, 0]) },
      { id: "silver", label: "Silver Casting Jobwork", target: 0, route: route([0, DAY], [1, DAY], [2, 12 * 60], [3, 0]) },
      { id: "retail", label: "Gold Ready Retail", target: 0, route: route([0, 0], [1, 0], [2, 0], [3, 0], [4, 0]) },
      { id: "wholesale", label: "Gold Ready Wholesale", wholesale: true, target: 0, route: route([0, 0], [1, 0], [2, 0], [3, 0], [4, 5 * DAY]) },
    ],
  };
}

/** Current settings and their version (send the version back when saving). */
export let SETTINGS: Settings = sampleSettings();
export let SETTINGS_VERSION = 1;

export function setSettings(s: Settings, version: number) {
  SETTINGS = s;
  SETTINGS_VERSION = version;
}

/** Working minutes in one shop day (closing hour − opening hour). */
export const dayMinutes = (cal: ShopCalendar = SETTINGS.calendar) => Math.max(1, cal.close - cal.open) * 60;

/** Stage label by id ("delivery" → "Delivery"). */
export const stageLabel = (id: string) => (id === "delivery" ? "Delivery" : (SETTINGS.processes.find((p) => p.id === id)?.label ?? id));
