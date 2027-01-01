/**
 * Copies the backend's /desk answer into the shared lists the pages read
 * (src/mocks/*: ORDERS, CUSTOMERS, ITEMS, ORDER_TYPES, USERS, dashboard figures …).
 *
 * The pages were built on those lists, so filling them from the server attaches every page
 * to the backend without rewriting it. Called by <DeskSync> each time /desk loads.
 */
import { stageCounts } from "@/features/dashboard/queues";
import { photoUrl, type Desk, type Order, type Role } from "@/api";
import { orderStatus } from "@/lib/format";
import {
  DELIVERED_ORDERS,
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
  CUSTOMERS,
  ITEMS,
  KARIGARS,
  USERS,
  applyOrderTypes,
  changed,
  defaultPermissions,
  setSelfUserId,
  type ItemCategory,
  type Permissions,
} from "@/mocks/masters";
import { MOCK_USER, setMockNow } from "@/mocks/session";
import { setSettings } from "@/mocks/settings";
import { ORDER_STATUS, currentStageId, currentStageName } from "@/lib/orders";

/** Full backend orders by number (Scan QR needs `rev` and `index` to move them). */
export const LIVE_ORDERS = new Map<string, Order>();

/** Settings as last loaded (Processes tab saves a changed copy back). */
export let liveDesk: Desk | null = null;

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

const day = (stamp: string) => stamp.slice(0, 10);

function dashboardOrder(o: Order): DashboardOrder {
  return {
    no: o.no,
    customer: o.name,
    item: o.itemName || o.notes || o.typeName,
    touch: o.touch,
    stage: currentStageName(o),
    stageId: o.delivered ? "delivered" : currentStageId(o),
    due: day(o.due),
    status: orderStatus(o),
    // elapsed / limit: working minutes at the current stage (or in hand-off) and the time allowed.
    overMins: o.stageLate ? Math.max(0, o.elapsed - o.limit) : 0,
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
  const horizon = desk.settings.horizon ?? 2;

  SUMMARY.pending = { value: open.length, trend: pctChange(open.length, openThen.length) };
  SUMMARY.delayed = { value: open.filter(delayed).length, trend: pctChange(open.filter((o) => o.late).length, lateThen.length) };
  SUMMARY.dueSoon = { value: open.filter((o) => day(o.due) >= today && day(o.due) <= addDays(horizon)).length, horizonDays: horizon };

  // By stage id, so a renamed stage keeps its orders (features/dashboard/queues.ts).
  replace(DASH_STAGES, stageCounts(desk.orders, desk.settings.processes, delayed));

  // Same tests as the Orders page filters (lib/orders.ts ORDER_STATUS).
  Object.assign(ORDER_COUNTS, {
    inProcess: desk.orders.filter(ORDER_STATUS["in-process"].test).length,
    delayed: desk.orders.filter(ORDER_STATUS.delayed.test).length,
    delivered: desk.orders.filter(ORDER_STATUS.delivered.test).length,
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
  // Settings: stages, order types, calendar … (one source for every page, matched by stage id).
  setSettings(desk.settings, desk.version);
  applyOrderTypes(desk.settings);
  replace(
    USERS,
    desk.users
      .filter((u) => u.active)
      .map((u) => ({ id: u.id, name: u.name, mobile: u.mobile, staffId: u.staffId ?? "", role: u.role, permissions: parsePermissions(u.permissions, u.role) })),
  );

  // Orders: open ones on the dashboard lists; every order gets a job card.
  LIVE_ORDERS.clear();
  for (const o of desk.orders) LIVE_ORDERS.set(o.no, o);
  replace(ORDERS, desk.orders.filter((o) => o.open).map(dashboardOrder));
  replace(
    DELIVERED_ORDERS,
    desk.orders.filter((o) => !o.open).map((o) => ({ ...dashboardOrder(o), delivered: day(o.delivered), proof: o.proof })),
  );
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
      photos: (o.photos ?? []).map(photoUrl),
      notes: o.notes,
      repeat: o.repeat,
      reason: o.reason,
    });

  dashboard(desk);
  if (notify) changed();
}
