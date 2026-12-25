/**
 * Role dashboards (Counter desk, Workshop queue, Viewer): which orders each tab shows.
 * Orders are matched to stages by stage ID (`steps[index].id`), never by the stage name, so
 * renaming a stage in Settings never drops orders out of the counts.
 */
import type { Order, Stamp } from "@/api";
import { artisanName, formatDmy } from "@/lib/format";
import { currentStageId, isDueSoon, nextStageLabel } from "@/lib/orders";

/** Id of the stage the order is at, or is travelling to while in transit ("delivery" at the end). */
export const stageIdOf = currentStageId;

/** Open, at Delivery, received (not in transit) and not on hold. */
export const isReadyToCollect = (o: Order) => o.open && o.index === o.steps.length && !o.sent && !o.hold;

/** Overdue, on hold or predicted to miss its promise. */
export const needsFollowUp = (o: Order) => o.open && (o.late || !!o.hold || !!o.prediction?.risk);

/* ---------------- Counter desk ---------------- */

export type CounterTab = "followUp" | "ready" | "dueSoon" | "open";

export const COUNTER_TABS: { id: CounterTab; label: string }[] = [
  { id: "followUp", label: "Follow Up" },
  { id: "ready", label: "Ready to Collect" },
  { id: "dueSoon", label: "Due Soon" },
  { id: "open", label: "All Open" },
];

export function counterQueue(orders: Order[], tab: CounterTab, now: Stamp, horizonDays: number): Order[] {
  const open = orders.filter((o) => o.open);
  const pick: Record<CounterTab, (o: Order) => boolean> = {
    followUp: needsFollowUp,
    ready: isReadyToCollect,
    dueSoon: (o) => isDueSoon(o, now, horizonDays),
    open: () => true,
  };
  return open.filter(pick[tab]).sort(byDue);
}

/** Ready-made message for the customer about their order. */
export function customerMessage(o: Order, shop: string): string {
  const name = o.name || "Customer";
  const sign = shop ? `\n– ${shop}` : "";
  if (isReadyToCollect(o)) return `Dear ${name}, your order ${o.no} is ready for collection. Please visit us at your convenience.${sign}`;
  if (o.hold || o.late)
    return `Dear ${name}, your order ${o.no} is taking a little longer than planned. We will update you as soon as it moves ahead. Sorry for the wait.${sign}`;
  return `Dear ${name}, an update on your order ${o.no}: it is now at the ${o.stage} stage and is expected by ${formatDmy(o.due)}.${sign}`;
}

/* ---------------- Workshop queue ---------------- */

export type WorkshopTab = "toReceive" | "atBench" | "onHold" | "all";

export const WORKSHOP_TABS: { id: WorkshopTab; label: string }[] = [
  { id: "toReceive", label: "To Receive" },
  { id: "atBench", label: "At Bench" },
  { id: "onHold", label: "On Hold" },
  { id: "all", label: "All" },
];

/** Orders in (or on their way to) one department, by stage id. */
export function workshopQueue(orders: Order[], department: string, tab: WorkshopTab): Order[] {
  const mine = orders.filter((o) => o.open && stageIdOf(o) === department);
  const pick: Record<WorkshopTab, (o: Order) => boolean> = {
    toReceive: (o) => !!o.sent,
    atBench: (o) => !o.sent && !o.hold,
    onHold: (o) => !!o.hold,
    all: () => true,
  };
  // Late at the stage first, then earliest promise.
  return mine.filter(pick[tab]).sort((a, b) => Number(b.stageLate) - Number(a.stageLate) || byDue(a, b));
}

/** The card's one button: Receive when it is on its way here, Issue when it is at the bench. */
export function workshopAction(o: Order): { op: "receive" | "issue"; label: string } | null {
  if (o.hold) return null;
  if (o.sent) return { op: "receive", label: "Receive" };
  if (o.index < o.steps.length) return { op: "issue", label: "Issue to " + nextStageLabel(o) };
  return null;
}

const DEPT_KEY = "ijpl.department";

/** The department chosen on this device ("" = none yet). */
export const savedDepartment = () => {
  try {
    return localStorage.getItem(DEPT_KEY) ?? "";
  } catch {
    return "";
  }
};

export const saveDepartment = (id: string) => {
  try {
    localStorage.setItem(DEPT_KEY, id);
  } catch {
    /* private mode: remembered for this visit only */
  }
};

/* ---------------- Viewer ---------------- */

export type ViewerTab = "open" | "transit" | "hold" | "dueSoon";

export const VIEWER_TABS: { id: ViewerTab; label: string }[] = [
  { id: "open", label: "All Open" },
  { id: "transit", label: "In Transit" },
  { id: "hold", label: "On Hold" },
  { id: "dueSoon", label: "Due Soon" },
];

export function viewerQueue(orders: Order[], tab: ViewerTab, now: Stamp, horizonDays: number): Order[] {
  const pick: Record<ViewerTab, (o: Order) => boolean> = {
    open: () => true,
    transit: (o) => !!o.sent,
    hold: (o) => !!o.hold,
    dueSoon: (o) => isDueSoon(o, now, horizonDays),
  };
  return orders.filter((o) => o.open && pick[tab](o)).sort(byDue);
}

/* ---------------- Shared ---------------- */

/** Counts for every tab of a queue. */
export function tabCounts<T extends string>(tabs: { id: T }[], list: (tab: T) => Order[]): Record<T, number> {
  return Object.fromEntries(tabs.map((t) => [t.id, list(t.id).length])) as Record<T, number>;
}

/** Top-bar search: order no, customer, mobile, item, karigar, notes. */
export function matchesSearch(o: Order, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [o.no, o.legacy, o.name, o.mobile, o.itemName, o.typeName, o.handler, o.notes, artisanName(o.visits.at(-1)?.artisan ?? "")]
    .join(" ")
    .toLowerCase()
    .includes(s);
}

/** Admin "Process Status" cards: open orders per stage id (renaming a stage keeps its orders). */
export function stageCounts(orders: Order[], stages: { id: string; label: string }[], delayed: (o: Order) => boolean) {
  const open = orders.filter((o) => o.open);
  return stages.map((p) => {
    const here = open.filter((o) => stageIdOf(o) === p.id);
    return { id: p.id, label: p.label, inProcess: here.length, delayed: here.filter(delayed).length };
  });
}

function byDue(a: Order, b: Order) {
  return a.due.localeCompare(b.due) || a.no.localeCompare(b.no);
}
