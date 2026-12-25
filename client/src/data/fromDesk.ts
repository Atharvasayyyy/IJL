/**
 * Copies the backend's /desk answer into the shared lists the pages read
 * (src/mocks/*: ORDERS, CUSTOMERS, ITEMS, ORDER_TYPES, USERS, dashboard figures …).
 *
 * The pages were built on those lists, so filling them from the server attaches every page
 * to the backend without rewriting it. Called by <DeskSync> each time /desk loads.
 */
import { photoUrl, type Desk, type Order, type Role } from "@/api";
import { orderStatus } from "@/lib/format";
import {
  GAUGE,
  ORDERS,
  ORDER_COUNTS,
  ORDER_MIX,
  STAGES as DASH_STAGES,
  SUMMARY,
  TREND,
  setTrendPeriod,
  type DashboardOrder,
} from "@/mocks/dashboard";
import { clearJobCards, saveJobCard } from "@/mocks/jobCards";
import {
  ARCHIVED_TYPES,
  CUSTOMERS,
  HOURS_PER_DAY,
  ITEMS,
  KARIGARS,
  ORDER_TYPES,
  STAGES,
  USERS,
  changed,
  defaultPermissions,
  setSelfUserId,
  type Duration,
  type ItemCategory,
  type OrderType,
  type Permissions,
  type Stage,
} from "@/mocks/masters";
import { MOCK_USER, setMockNow } from "@/mocks/session";

/** Full backend orders by number (Scan QR needs `rev` and `index` to move them). */
export const LIVE_ORDERS = new Map<string, Order>();

/** Settings as last loaded (Processes tab saves a changed copy back). */
export let liveDesk: Desk | null = null;

const DAY_MINS = HOURS_PER_DAY * 60;

/** Working minutes → the Masters design's "2 days" / "12 hours". */
export const toDuration = (mins: number): Duration =>
  mins % DAY_MINS === 0 ? { value: mins / DAY_MINS, unit: "days" } : { value: Math.round(mins / 60), unit: "hours" };

const replace = <T,>(list: T[], items: T[]) => list.splice(0, list.length, ...items);

const TITLE: Record<Role, string> = {
  Admin: "Workshop Admin",
  Counter: "Order Desk",
  Workshop: "Floor Staff",
  Viewer: "Viewer",
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

function orderTypes(desk: Desk) {
  const { processes, types } = desk.settings;
  return types.map((t): OrderType & { active: boolean } => {
    const durations: OrderType["durations"] = {};
    for (const r of t.route) {
      const p = processes.find((x) => x.id === r.id);
      if (p && (STAGES as readonly string[]).includes(p.label)) durations[p.label as Stage] = toDuration(r.mins || p.mins);
    }
    return {
      id: t.id,
      label: t.label,
      durations,
      wholesale: t.wholesale ?? t.id === "wholesale",
      silver: t.id === "silver" || /silver/i.test(t.label),
      active: t.active !== false,
    };
  });
}

const day = (stamp: string) => stamp.slice(0, 10);

function dashboardOrder(o: Order): DashboardOrder {
  return {
    no: o.no,
    customer: o.name,
    item: o.itemName || o.notes || o.typeName,
    touch: o.touch,
    stage: o.stage as DashboardOrder["stage"],
    due: day(o.due),
    status: orderStatus(o),
  };
}

function parsePermissions(raw: string | undefined, role: Role): Permissions {
  if (raw)
    try {
      return { ...defaultPermissions(role), ...(JSON.parse(raw) as Permissions) };
    } catch {
      /* fall back to the role's defaults */
    }
  return defaultPermissions(role);
}

const pctChange = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 1000) / 10 : 0);

/** Dashboard figures, computed from the orders. */
function dashboard(desk: Desk) {
  const at = desk.at;
  const today = day(at);
  const open = desk.orders.filter((o) => o.open);
  const delayed = (o: Order) => o.late || o.stageLate;
  const addDays = (n: number) => new Date(Date.parse(today + "T00:00Z") + n * 86400000).toISOString().slice(0, 10);
  const weekAgo = addDays(-7);

  // Open / overdue a week ago, for the "vs last week" trends.
  const openThen = desk.orders.filter((o) => day(o.at) <= weekAgo && (!o.delivered || day(o.delivered) > weekAgo));
  const lateThen = openThen.filter((o) => day(o.due) < weekAgo);
  const grams = (from: string, to: string) =>
    desk.orders.filter((o) => day(o.at) > from && day(o.at) <= to).reduce((s, o) => s + o.grams, 0);
  const horizon = desk.settings.horizon ?? 2;

  SUMMARY.pending = { value: open.length, trend: pctChange(open.length, openThen.length) };
  SUMMARY.delayed = { value: open.filter(delayed).length, trend: pctChange(open.filter((o) => o.late).length, lateThen.length) };
  SUMMARY.dueSoon = { value: open.filter((o) => day(o.due) >= today && day(o.due) <= addDays(horizon)).length, horizonDays: horizon };
  SUMMARY.newOrderMg = { value: grams(addDays(-30), today), trend: pctChange(grams(addDays(-30), today), grams(addDays(-60), addDays(-30))) };

  replace(
    DASH_STAGES,
    desk.settings.processes.map((p) => {
      const here = open.filter((o) => o.stage === p.label);
      return { id: p.id, label: p.label, inProcess: here.length, delayed: here.filter(delayed).length };
    }),
  );

  Object.assign(ORDER_COUNTS, {
    inProcess: open.length,
    delayed: open.filter(delayed).length,
    delivered: desk.orders.filter((o) => o.delivered).length,
  });

  // On-time delivery rate per period (target 90 % — TODO: a setting in the new backend).
  const rate = (from: string, to: string) => {
    const done = desk.orders.filter((o) => o.delivered && day(o.delivered) >= from && day(o.delivered) <= to);
    const onTime = done.filter((o) => o.delivered <= o.due).length;
    return { onTime, delayed: done.length - onTime, pct: done.length ? (onTime / done.length) * 100 : 100 };
  };
  const monthStart = today.slice(0, 8) + "01";
  const weekStart = addDays(-6);
  const periods = {
    month: [rate(monthStart, today), rate(addDays(-60).slice(0, 8) + "01", addDays(-30))],
    week: [rate(weekStart, today), rate(addDays(-13), addDays(-7))],
    today: [rate(today, today), rate(addDays(-1), addDays(-1))],
  } as const;
  for (const k of Object.keys(periods) as (keyof typeof periods)[]) {
    const [cur, prev] = periods[k];
    Object.assign(GAUGE[k], {
      pct: Math.round(cur.pct * 100) / 100,
      delta: Math.round((cur.pct - prev.pct) * 10) / 10,
      onTime: cur.onTime,
      delayed: cur.delayed,
    });
  }

  // Monthly trend for the current year.
  const year = Number(today.slice(0, 4));
  TREND.forEach((m, i) => {
    const ym = `${year}-${String(i + 1).padStart(2, "0")}`;
    const done = desk.orders.filter((o) => o.delivered.startsWith(ym));
    Object.assign(m, {
      newOrders: desk.orders.filter((o) => o.at.startsWith(ym)).length,
      completed: done.length,
      delayed: done.filter((o) => o.delivered > o.due).length,
    });
  });
  setTrendPeriod(year, Number(today.slice(5, 7)) - 1);

  // Order mix: open orders per type (top 4).
  const tones = ["bg-accent", "bg-primary", "bg-accent/70", "bg-primary/65"];
  const byType = new Map<string, number>();
  for (const o of open) byType.set(o.typeName, (byType.get(o.typeName) ?? 0) + 1);
  replace(
    ORDER_MIX,
    [...byType.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([type, orders], i) => ({ type, orders, tone: tones[i]! })),
  );
}

/** `notify: false` when called during a render: the caller must call changed() after commit. */
export function applyDesk(desk: Desk, notify = true) {
  liveDesk = desk;
  setMockNow(desk.at);

  // Signed-in user
  Object.assign(MOCK_USER, {
    id: desk.me.id,
    name: desk.me.name,
    initials: initials(desk.me.name),
    title: TITLE[desk.me.role],
    role: desk.me.role,
  });
  setSelfUserId(desk.me.id);

  // Masters (archived entries are hidden)
  const people = desk.people.filter((p) => p.active);
  const contact = (p: (typeof people)[number]) => ({ id: p.id, name: p.name, company: p.company, mobile: p.mobile, city: p.city });
  replace(CUSTOMERS, people.filter((p) => p.kind === "Customer").map(contact));
  replace(KARIGARS, people.filter((p) => p.kind === "Karigar").map(contact));
  replace(
    ITEMS,
    people
      .filter((p) => p.kind === "Item")
      .map((p) => ({ id: p.id, name: p.name, category: (p.category || "Rings") as ItemCategory })),
  );
  const types = orderTypes(desk);
  replace(ORDER_TYPES, types.filter((t) => t.active));
  replace(ARCHIVED_TYPES, types.filter((t) => !t.active));
  replace(
    USERS,
    desk.users
      .filter((u) => u.active)
      .map((u) => ({ id: u.id, name: u.name, mobile: u.mobile, role: u.role, permissions: parsePermissions(u.permissions, u.role) })),
  );

  // Orders: open ones on the dashboard lists; every order gets a job card.
  LIVE_ORDERS.clear();
  for (const o of desk.orders) LIVE_ORDERS.set(o.no, o);
  replace(ORDERS, desk.orders.filter((o) => o.open).map(dashboardOrder));
  clearJobCards();
  for (const o of desk.orders)
    saveJobCard({
      no: o.no,
      typeId: o.type,
      placedAt: o.at,
      kind: o.kind,
      customer: o.name,
      mobile: o.mobile,
      touch: o.touch,
      weightMg: o.grams,
      metal: o.metal,
      charges: o.charges,
      advance: o.advance,
      due: day(o.due),
      staff: o.handler.split(" ")[0] ?? o.handler,
      photo: o.photo ? photoUrl(o.photo) : null,
    });

  dashboard(desk);
  if (notify) changed();
}
