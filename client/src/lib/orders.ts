/**
 * Order business rules, copied from the OLD UI (indian-jewelcast-oms/public/app.js and
 * public/custom.js) so every new page behaves exactly like the system the workshop uses today.
 *
 * Pages must use these helpers instead of re-inventing the rules. Each function names
 * the old-UI function it mirrors.
 */
import type { MoveOp, Order, OrderType, ReportMetric, ReportTab, Role, Settings, Stamp } from "@/api";
import { addDays, artisanName, formatWeight } from "./format";
import { canOp } from "./permissions";
import { SETTINGS } from "@/mocks/settings";

/* ---------------- Types ---------------- */

/** app.js/custom.js isWholesale(): missing flag means "id === wholesale". */
export const isWholesaleType = (t?: Pick<OrderType, "id" | "wholesale">) => t?.wholesale ?? t?.id === "wholesale";

/** Order types a new booking may use (inactive types are hidden). */
export const activeTypes = (s: Settings) => s.types.filter((t) => t.active !== false);

/* ---------------- Status filters (sidebar Orders menu) ---------------- */

/** Open and either past its promised date or over its stage / transfer time limit. */
export const isDelayed = (o: Order) => o.open && (o.late || o.stageLate);

/** The Orders menu's filters (`/orders?status=…`). The sidebar counts use the same tests. */
export const ORDER_STATUS = {
  "in-process": { label: "In Process", test: (o: Order) => o.open },
  delayed: { label: "Delayed", test: isDelayed },
  delivered: { label: "Delivered", test: (o: Order) => !o.open },
} as const satisfies Record<string, { label: string; test: (o: Order) => boolean }>;

export type OrderStatus = keyof typeof ORDER_STATUS;
export const isOrderStatus = (s: string | null): s is OrderStatus => !!s && Object.hasOwn(ORDER_STATUS, s);

/* ---------------- Dates ---------------- */

/** app.js soon(): open and promised between now and now + settings.horizon days. */
export function isDueSoon(o: Order, now: Stamp, horizonDays: number) {
  return o.open && o.due >= now && o.due <= addDays(now, horizonDays) + now.slice(10);
}

/** custom.js horizonLabel(): "Next 48 hours" / "Next 24 hours" / "Next 5 days". */
export function horizonLabel(horizonDays: number) {
  return "Next " + (horizonDays === 2 ? "48 hours" : horizonDays === 1 ? "24 hours" : horizonDays + " days");
}

/* ---------------- Stages ---------------- */

/** Id of the current step, or "delivery" once all steps are done. */
export const currentStageId = (o: Order) => o.steps[o.index]?.id ?? "delivery";

/**
 * Name to show in lists for the order's current stage: the stage master's CURRENT name for
 * that stage id (so a renamed stage shows its new name everywhere), else the name saved on
 * the order (a stage removed since), "Delivery" or "Delivered".
 */
export function currentStageName(o: Pick<Order, "steps" | "index" | "delivered">) {
  if (o.delivered) return "Delivered";
  const step = o.steps[o.index];
  if (!step) return "Delivery";
  return SETTINGS.processes.find((p) => p.id === step.id)?.label ?? step.label;
}

/** Label of the stage an "issue" would send the order to. */
export const nextStageLabel = (o: Order) => o.steps[o.index + 1]?.label ?? "Delivery";

/** Karigar at the current stage (name only), or "". */
export const currentKarigar = (o: Order) => artisanName(o.visits.at(-1)?.artisan ?? "");

/** Steps a rework may send the order back to (current step and earlier). `to` = index. */
export const reworkTargets = (o: Order) =>
  o.steps.slice(0, o.index + 1).map((s, i) => ({ to: i, label: s.label }));

/** app.js advice(): one-line "what to do next" for an open order. */
export function nextAction(o: Order): string {
  if (o.delivered) return "Collected";
  if (o.hold) return "Resolve the block · " + o.hold;
  if (o.sent) return "Confirm receipt at " + o.stage;
  if (o.stage === "Delivery") return "Arrange collection with the customer";
  if (o.stageLate) return "Check the delay with " + (currentKarigar(o) || o.visits.at(-1)?.by || o.handler);
  return "Review remaining work with " + o.handler;
}

/* ---------------- Actions on an order ---------------- */

export interface OrderAction {
  op: MoveOp;
  label: string;
  /** The main button (only one per order state). */
  primary?: boolean;
  /** Fields the form must show. `reason` true = required. */
  fields: {
    artisan?: "optional" | "required";
    to?: boolean;
    due?: boolean;
    weight?: boolean;
    reason: { label: string; required: boolean };
  };
}

const REASON_REQUIRED: MoveOp[] = ["deliver", "note", "hold", "rework", "promise"];

function reasonFor(op: MoveOp) {
  const label = op === "deliver" ? "Received by / proof reference" : op === "note" ? "Note" : "Reason or instructions";
  return { label, required: REASON_REQUIRED.includes(op) };
}

/**
 * app.js detail() + movement(): which buttons an order shows for a role, in the
 * old UI's order, and which form fields each needs. The server re-checks everything.
 */
export function orderActions(o: Order, role: Role | undefined): OrderAction[] {
  if (o.delivered || !role || role === "Viewer") return [];
  const out: OrderAction[] = [];
  const add = (op: MoveOp, label: string, fields: Omit<OrderAction["fields"], "reason"> = {}, primary = false) => {
    if (canOp(role, op)) out.push({ op, label, primary, fields: { ...fields, reason: reasonFor(op) } });
  };

  if (o.hold) add("resume", "Resume", {}, true);
  else if (o.sent) add("receive", "Receive at " + o.stage, { artisan: "optional", weight: true }, true);
  else if (o.index === o.steps.length) add("deliver", "Mark delivered", {}, true);
  else add("issue", "Issue to " + nextStageLabel(o), { weight: true }, true);

  if (!o.hold) add("hold", "Hold");
  if (!o.hold && !o.sent) {
    // No karigar works at Delivery.
    if (o.index < o.steps.length) add("assign", "Assign karigar", { artisan: "required" });
    add("rework", "Rework", { to: true });
  }
  add("promise", "Change promise date", { due: true });
  add("note", "Add note");
  return out;
}

/* ---------------- Report tabs (settings.reports) ---------------- */

/** custom.js metrics: label for each report metric. */
export const REPORT_METRIC_LABEL: Record<ReportMetric, string> = {
  pending: "Pending",
  overdue: "Overdue promise",
  new: "New orders",
  upcoming: "Upcoming deliveries",
  late: "Late at stage",
  transit: "In transit",
  ready: "Ready to collect",
  blocked: "Blocked",
  repeat: "Repeat",
  rework: "Rework",
  risk: "At risk before deadline",
  delivered: "Delivered",
  all: "All orders",
};

/** custom.js filteredReport(): orders counted by one report tab. */
export function reportOrders(orders: Order[], tab: ReportTab, now: Stamp, horizonDays: number): Order[] {
  const match: Record<ReportMetric, (o: Order) => boolean> = {
    pending: (o) => o.open,
    overdue: (o) => o.late,
    new: (o) => o.kind === "New",
    upcoming: (o) => isDueSoon(o, now, horizonDays),
    late: (o) => o.stageLate,
    transit: (o) => !!o.sent,
    ready: (o) => o.open && !o.sent && !o.hold && o.stage === "Delivery",
    blocked: (o) => !!o.hold,
    repeat: (o) => o.kind === "Repeat",
    rework: (o) => o.history.some((h) => h.action === "rework"),
    risk: (o) => o.open && !o.late && !!o.prediction?.risk,
    delivered: (o) => !!o.delivered,
    all: () => true,
  };
  return orders.filter(
    (o) =>
      (!tab.type || o.type === tab.type) &&
      (!tab.stage || (!o.delivered && currentStageId(o) === tab.stage)) &&
      match[tab.metric](o),
  );
}

/** custom.js summaryWidgets(): main number + sub line for a report card/shortcut. */
export function reportFigure(orders: Order[], tab: ReportTab, now: Stamp, horizonDays: number) {
  const list = reportOrders(orders, tab, now, horizonDays);
  const mg = list.reduce((s, o) => s + o.grams, 0);
  const grams = tab.measure === "Grams";
  return {
    orders: list,
    value: grams ? formatWeight(mg) : String(list.length),
    sub: tab.metric === "upcoming" ? horizonLabel(horizonDays) : grams ? `${list.length} orders` : `${formatWeight(mg)} approx.`,
  };
}

/** Report tabs for a placement, in the admin's order ("Card" = dashboard cards). */
export const reportTabs = (s: Settings, placement: ReportTab["placement"]) =>
  s.reports.filter((r) => r.placement === placement);
