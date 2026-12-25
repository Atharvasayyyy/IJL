/**
 * Settings used when the database is new.
 */
import type { Calendar } from "../../shared/time.ts";
import type { ReportTab, Settings } from "./settings.schema.ts";

/** Default report tabs. */
export function defaultReports(): ReportTab[] {
  const rows: ReportTab[] = [];
  const add = (
    id: string,
    label: string,
    metric: ReportTab["metric"],
    type = "",
    measure: ReportTab["measure"] = "Orders",
  ) =>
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

/** 10:00–21:00, Sunday off. */
export const defaultCalendar: Calendar = { open: 10, close: 21, off: [0], holidays: [] };

/** 1 working day = 11 hours = 660 minutes. */
const DAY = 660;

export function initialSettings(): Settings {
  const processes = ["CAD", "CAM", "Wax", "Casting", "Factory"].map((label, i) => ({
    label,
    id: "p" + i,
    mins: [2, 2, 1, 1, 4][i]! * DAY,
  }));
  return {
    header: "Jewellery Workshop",
    reports: defaultReports(),
    horizon: 2,
    handoff: 60,
    footer: "Please quote your order number when collecting.",
    format: "Full",
    calendar: defaultCalendar,
    processes,
    types: [
      "Gold Casting Jobwork",
      "Beads Casting Jobwork",
      "Silver Casting Jobwork",
      "Gold Ready Retail",
      "Gold Ready Wholesale",
    ].map((label, i) => ({
      label,
      id: ["gold", "beads", "silver", "retail", "wholesale"][i]!,
      target: 0,
      // Casting jobwork (gold) skips Factory; the others go through all five stages.
      route: processes.slice(0, i === 0 ? 4 : 5).map((p) => ({ id: p.id, mins: 0 })),
    })),
  };
}
