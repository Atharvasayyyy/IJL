/**
 * Workshop settings: processes (stages), order types with their route, calendar, report tabs,
 * print header/footer. Stored as one JSON document with a version number.
 */
import { z } from "zod";
import { label } from "../../shared/validation.ts";
// settings.defaults.ts only imports *types* from this file, so there is no import loop at run time.
import { defaultReports } from "./settings.defaults.ts";

/** Working minutes, 1 … 66000 (100 days of 11 hours). */
const mins = z.number().int().min(1).max(66000);

/** A process / stage, e.g. { id: "p0", label: "CAD", mins: 1320 } */
const processSchema = z.object({ id: label, label, mins });

/** A report tab (dashboard card or report shortcut). */
export const reportSchema = z.object({
  id: label.regex(/^[a-zA-Z0-9_-]+$/),
  label,
  metric: z.enum([
    "pending",
    "overdue",
    "new",
    "upcoming",
    "blocked",
    "late",
    "transit",
    "ready",
    "delivered",
    "repeat",
    "rework",
    "risk",
    "all",
  ]),
  type: z.string().max(100),
  stage: z.string().max(100),
  measure: z.enum(["Orders", "Grams"]),
  placement: z.enum(["Card", "Shortcut", "Reports only", "Hidden"]),
});
export type ReportTab = z.infer<typeof reportSchema>;

/** An order type, e.g. "Gold Casting Jobwork", with the stages it goes through. */
const orderTypeSchema = z.object({
  id: label.regex(/^[a-zA-Z0-9_-]+$/),
  /** false = archived (kept for old orders, hidden for new ones) */
  active: z.boolean().optional(),
  wholesale: z.boolean().optional(),
  label,
  /** Fixed delivery target in working minutes; 0 = end of the route */
  target: z.number().int().min(0).max(66000),
  /** Stages in order; mins 0 = use the process default */
  route: z
    .array(z.object({ id: label, mins: z.number().int().min(0).max(66000) }))
    .min(1)
    .max(25),
});

const calendarSchema = z
  .object({
    open: z.number().int().min(0).max(22),
    close: z.number().int().min(1).max(23),
    off: z.array(z.number().int().min(0).max(6)).max(6),
    holidays: z.array(z.iso.date()).max(100),
  })
  .refine((c) => c.close > c.open);

export const settingsSchema = z
  .object({
    header: label,
    reports: z.array(reportSchema).min(1).max(80).default(defaultReports),
    /** "Upcoming deliveries" window in days */
    horizon: z.number().int().min(1).max(90).default(2),
    /** Minutes allowed for a hand-off between stages */
    handoff: z.number().int().min(1).max(66000).default(60),
    footer: z.string().max(100),
    format: z.enum(["Compact", "Full"]),
    calendar: calendarSchema,
    processes: z.array(processSchema).min(1).max(25),
    types: z.array(orderTypeSchema).min(1).max(60),
  })
  .superRefine((s, c) => {
    const bad = (message: string) => c.addIssue({ code: "custom", message });
    if (
      s.processes.some(
        (p) =>
          ["delivery", "delivered"].includes(p.label.toLowerCase()) ||
          p.id === "delivery",
      )
    )
      bad("Delivery is already the final step");
    for (const list of [s.types, s.processes, s.reports])
      if (
        new Set(list.map((x) => x.id)).size !== list.length ||
        new Set(list.map((x) => x.label.toLowerCase())).size !== list.length
      )
        bad("Duplicate names or keys");
    if (!s.types.some((t) => t.active !== false)) bad("Keep one active order type");
    for (const view of s.reports) {
      if (view.type && !s.types.some((t) => t.id === view.type))
        bad("Select a valid report type");
      if (
        view.stage &&
        view.stage !== "delivery" &&
        !s.processes.some((p) => p.id === view.stage)
      )
        bad("Update report tabs before removing a process");
    }
    for (const t of s.types)
      if (
        new Set(t.route.map((x) => x.id)).size !== t.route.length ||
        t.route.some((r) => !s.processes.find((p) => p.id === r.id))
      )
        bad("Check the order types and routes before saving");
  });

export type Settings = z.infer<typeof settingsSchema>;
