/**
 * Client copy of the backend's settings validation
 * (backend/src/features/settings/settings.schema.ts), so the forms show the same limits
 * before saving. The server checks again.
 */
import { z } from "zod";

const label = z.string().trim().min(1, "Enter a name").max(100, "Keep it under 100 characters");
/** Working minutes, 1 … 66000 (100 days of 11 hours). */
export const MINS_MAX = 66000;
const mins = z.number().int().min(1, "At least 1 minute").max(MINS_MAX, "At most 66,000 working minutes");
const key = label.regex(/^[a-zA-Z0-9_-]+$/, "Letters, numbers, - and _ only");

export const RESERVED_STAGE = ["delivery", "delivered"];

const processSchema = z.object({ id: label, label, mins });

const reportSchema = z.object({
  id: key,
  label,
  metric: z.enum(["pending", "overdue", "new", "upcoming", "blocked", "late", "transit", "ready", "delivered", "repeat", "rework", "risk", "all"]),
  type: z.string().max(100),
  stage: z.string().max(100),
  measure: z.enum(["Orders", "Grams"]),
  placement: z.enum(["Card", "Shortcut", "Reports only", "Hidden"]),
});

const orderTypeSchema = z.object({
  id: key,
  active: z.boolean().optional(),
  wholesale: z.boolean().optional(),
  label,
  target: z.number().int().min(0).max(MINS_MAX, "At most 66,000 working minutes"),
  route: z
    .array(z.object({ id: label, mins: z.number().int().min(0).max(MINS_MAX, "At most 66,000 working minutes") }))
    .min(1, "Add at least one stage")
    .max(25, "At most 25 stages"),
});

export const calendarSchema = z
  .object({
    open: z.number().int().min(0, "0–22").max(22, "0–22"),
    close: z.number().int().min(1, "1–23").max(23, "1–23"),
    off: z.array(z.number().int().min(0).max(6)).max(6, "Keep at least one working day"),
    holidays: z.array(z.iso.date()).max(100, "At most 100 holidays"),
  })
  .refine((c) => c.close > c.open, { message: "Closing hour must be later than opening hour", path: ["close"] });

export const settingsSchema = z
  .object({
    header: label,
    reports: z.array(reportSchema).min(1).max(80),
    horizon: z.number().int().min(1, "1–90 days").max(90, "1–90 days"),
    handoff: z.number().int().min(1, "At least 1 minute").max(MINS_MAX, "At most 66,000 minutes"),
    footer: z.string().max(100, "Keep it under 100 characters"),
    format: z.enum(["Compact", "Full"]),
    calendar: calendarSchema,
    processes: z.array(processSchema).min(1, "Keep at least one stage").max(25, "At most 25 stages"),
    types: z.array(orderTypeSchema).min(1).max(60, "At most 60 order types"),
  })
  .superRefine((s, c) => {
    const bad = (message: string, path: (string | number)[] = []) => c.addIssue({ code: "custom", message, path });
    s.processes.forEach((p, i) => {
      if (RESERVED_STAGE.includes(p.label.trim().toLowerCase()) || p.id === "delivery")
        bad("“Delivery” is the final step and can't be a stage name", ["processes", i, "label"]);
    });
    for (const [name, list] of [["types", s.types], ["processes", s.processes], ["reports", s.reports]] as const) {
      const seen = new Set<string>();
      list.forEach((x, i) => {
        const k = x.label.trim().toLowerCase();
        if (seen.has(k)) bad("This name is already used", [name, i, "label"]);
        seen.add(k);
      });
      if (new Set(list.map((x) => x.id)).size !== list.length) bad("Duplicate keys", [name]);
    }
    if (!s.types.some((t) => t.active !== false)) bad("Keep one active order type", ["types"]);
    for (const view of s.reports) {
      if (view.type && !s.types.some((t) => t.id === view.type)) bad(`Report “${view.label}” uses a missing order type`, ["reports"]);
      if (view.stage && view.stage !== "delivery" && !s.processes.some((p) => p.id === view.stage))
        bad(`Report “${view.label}” uses a removed stage`, ["reports"]);
    }
    s.types.forEach((t, i) => {
      if (new Set(t.route.map((x) => x.id)).size !== t.route.length) bad(`${t.label}: a stage is listed twice`, ["types", i, "route"]);
      if (t.route.some((r) => !s.processes.find((p) => p.id === r.id))) bad(`${t.label}: uses a removed stage`, ["types", i, "route"]);
    });
  });

/** First problem as one sentence, or "" when valid. */
export function settingsProblem(s: unknown): string {
  const r = settingsSchema.safeParse(s);
  return r.success ? "" : (r.error.issues[0]?.message ?? "Check the settings");
}

/** All problems keyed by path ("calendar.close", "processes.2.label" …). */
export function settingsErrors(s: unknown): Record<string, string> {
  const r = settingsSchema.safeParse(s);
  if (r.success) return {};
  const out: Record<string, string> = {};
  for (const i of r.error.issues) {
    const k = i.path.join(".");
    out[k] ??= i.message;
  }
  return out;
}
