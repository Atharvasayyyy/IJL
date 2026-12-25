/**
 * Masters (Stitch design "Masters"): customers, items, karigars, process lead times, users.
 * FRONTEND ONLY, in memory (lost on reload). All names are fictional and all mobiles are
 * deliberately fake (90000…).
 *
 * These lists are shared: New Order searches CUSTOMERS, lists ITEMS and plans with ORDER_TYPES,
 * so a change made in Masters shows up there straight away.
 *
 * Rules copied from the old backend (indian-jewelcast-oms/src/store.ts):
 *  - customers / karigars: name, mobile, company, city; a mobile is unique per kind
 *  - items: name unique (case-insensitive)
 *  - users: a new user needs a password of at least 12 characters; you can't demote yourself
 *  - process lead times are working minutes (1 working day = 11 h = 660 min)
 * TODO: new backend — saveDirectory / saveUser / saveSettings from src/api. The old backend
 * has no delete (only archive), no item category and no per-module permissions.
 */
import { useSyncExternalStore } from "react";
import type { Role } from "@/api";

/* ---------------- Change notification (so pages re-render after edits) ---------------- */

let version = 0;
const listeners = new Set<() => void>();
export function changed() {
  version++;
  listeners.forEach((l) => l());
}
/** Re-render when any master list changes. Returns a counter you can use as a memo key. */
export function useMastersVersion() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => version,
  );
}

let seq = 1000;
export const newId = (prefix: string) => `${prefix}${++seq}`;

/* ---------------- Directory: customers, karigars, items ---------------- */

export interface Contact {
  id: string;
  name: string;
  company: string;
  /** 10 digits */
  mobile: string;
  city: string;
}

export const CUSTOMERS: Contact[] = [
  { id: "c1", name: "Nasirbhai Mulla", company: "Mulla Ornaments", mobile: "9000000101", city: "Mumbai" },
  { id: "c2", name: "Rajesh Soni", company: "Soni Jewellers", mobile: "9000000102", city: "Surat" },
  { id: "c4", name: "Kiran Shah", company: "Kiran Jewellers", mobile: "9000000104", city: "Ahmedabad" },
  { id: "c3", name: "Mahesh Zaveri", company: "Zaveri Bullion & Gold", mobile: "9000000103", city: "Mumbai" },
  { id: "c5", name: "Bhavin Parekh", company: "Parekh Fine Craft", mobile: "9000000105", city: "Rajkot" },
  { id: "c6", name: "Sonal Gold", company: "Sonal Gold", mobile: "9000000106", city: "Pune" },
  { id: "c7", name: "Farhan Shaikh", company: "", mobile: "9000000107", city: "Thane" },
  { id: "c8", name: "Leela Ornaments", company: "Leela Ornaments", mobile: "9000000108", city: "Nashik" },
  { id: "c9", name: "Pooja Shah", company: "", mobile: "9000000109", city: "Mumbai" },
  { id: "c10", name: "Meena Jewels", company: "Meena Jewels", mobile: "9000000110", city: "Vadodara" },
];

export const KARIGARS: Contact[] = [
  { id: "k1", name: "Vishal Parmar", company: "IJPL CAD Studio", mobile: "9000000201", city: "Mumbai" },
  { id: "k2", name: "Ramesh Soni", company: "Soni Casting Works", mobile: "9000000202", city: "Mumbai" },
  { id: "k3", name: "Imran Shaikh", company: "Shaikh Wax & CAM", mobile: "9000000203", city: "Thane" },
  { id: "k4", name: "Dipak Panchal", company: "Panchal Finishing", mobile: "9000000204", city: "Mumbai" },
];

export const ITEM_CATEGORIES = ["Rings", "Bangles", "Necklaces", "Earrings", "Chains", "Pendants", "Mangalsutra", "Other"] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export interface Item {
  id: string;
  name: string;
  /** TODO: new backend — the old backend has no item category. */
  category: ItemCategory;
}

export const ITEMS: Item[] = [
  { id: "i1", name: "Antique Bridal Ring", category: "Rings" },
  { id: "i2", name: "22K Carved Bangle", category: "Bangles" },
  { id: "i3", name: "Temple Haram Necklace", category: "Necklaces" },
  { id: "i4", name: "Filigree Jhumka", category: "Earrings" },
  { id: "i5", name: "22K Machine Bangles Set", category: "Bangles" },
  { id: "i6", name: "22K Hollow Rope Chain", category: "Chains" },
  { id: "i7", name: "22K Fancy Mangalsutra", category: "Mangalsutra" },
];

/* ---------------- Processes: order types and lead times ---------------- */

export const STAGES = ["CAD", "CAM", "Wax", "Casting", "Factory"] as const;
export type Stage = (typeof STAGES)[number];

export type DurationUnit = "days" | "hours";
export interface Duration {
  value: number;
  unit: DurationUnit;
}
/** Shop hours per working day (old backend: open 10:00 – close 21:00). */
export const HOURS_PER_DAY = 11;
export const DURATION_MAX: Record<DurationUnit, number> = { days: 99, hours: 999 };

export interface OrderType {
  id: string;
  label: string;
  /** Stages this type goes through; a stage without a duration is skipped. */
  durations: Partial<Record<Stage, Duration>>;
  /** Shows the wholesale Item dropdown on New Order */
  wholesale?: boolean;
  /** Silver types use "Silver" as metal colour */
  silver?: boolean;
}

const d = (value: number, unit: DurationUnit = "days"): Duration => ({ value, unit });

/** Lead times from the Masters design (sample settings). */
export const ORDER_TYPES: OrderType[] = [
  { id: "gold", label: "Gold Casting Jobwork", durations: { CAD: d(2), CAM: d(2), Wax: d(1), Casting: d(1) } },
  { id: "beads", label: "Beads Casting Jobwork", durations: { CAD: d(2), CAM: d(1), Wax: d(1), Casting: d(1) } },
  { id: "silver", label: "Silver Casting Jobwork", silver: true, durations: { CAD: d(1), CAM: d(1), Wax: d(12, "hours"), Casting: d(1) } },
  { id: "retail", label: "Gold Ready Retail", durations: { CAD: d(2), CAM: d(2), Wax: d(1), Casting: d(1), Factory: d(4) } },
  { id: "wholesale", label: "Gold Ready Wholesale", wholesale: true, durations: { CAD: d(2), CAM: d(2), Wax: d(1), Casting: d(1), Factory: d(5) } },
];

/** Deleted types: kept so existing orders and job cards still show their type. */
export const ARCHIVED_TYPES: OrderType[] = [];

export const routeOf = (t: OrderType): Stage[] => STAGES.filter((s) => t.durations[s]);

/** Working days a stage takes on the day-level plan (hours round up to whole shop days). */
export function stageDays(x: Duration): number {
  return x.unit === "days" ? x.value : Math.max(1, Math.ceil(x.value / HOURS_PER_DAY));
}

/** Old-backend units: working minutes. */
export const toMinutes = (x: Duration) => (x.unit === "days" ? x.value * HOURS_PER_DAY * 60 : x.value * 60);

/* ---------------- Users and module permissions ---------------- */

/** Design names for the old backend's fixed roles. */
export const ROLE_LABEL: Record<Role, string> = {
  Admin: "Admin",
  Counter: "Order Desk",
  Workshop: "Floor Staff",
  Viewer: "Viewer",
};

export const MODULES = ["Dashboard", "Orders", "New Order", "Reports", "Masters", "Settings"] as const;
export type Module = (typeof MODULES)[number];
export const PERMISSION_OPS = ["View", "Create", "Edit", "Delete"] as const;
export type PermissionOp = (typeof PERMISSION_OPS)[number];
export type Permissions = Record<Module, Record<PermissionOp, boolean>>;

const row = (v: boolean, c = false, e = false, x = false) => ({ View: v, Create: c, Edit: e, Delete: x });

/** Starting rights per role, matching what the old backend allows that role today. */
export function defaultPermissions(role: Role): Permissions {
  switch (role) {
    case "Admin":
      return Object.fromEntries(MODULES.map((m) => [m, row(true, true, true, true)])) as Permissions;
    case "Counter":
      return {
        Dashboard: row(true),
        Orders: row(true, false, true),
        "New Order": row(true, true),
        Reports: row(true),
        Masters: row(false),
        Settings: row(false),
      };
    case "Workshop":
      return { Dashboard: row(true), Orders: row(true, false, true), "New Order": row(false), Reports: row(false), Masters: row(false), Settings: row(false) };
    case "Viewer":
      return { Dashboard: row(true), Orders: row(true), "New Order": row(false), Reports: row(true), Masters: row(false), Settings: row(false) };
  }
}

export interface User {
  id: string;
  name: string;
  mobile: string;
  role: Role;
  /** TODO: new backend — per-module rights. Today access still follows the role. */
  permissions: Permissions;
}

const user = (id: string, name: string, mobile: string, role: Role): User => ({ id, name, mobile, role, permissions: defaultPermissions(role) });

/** u1 is the signed-in mock user (src/mocks/session.ts). */
export let SELF_USER_ID = "u1";
/** Live mode (src/data): the signed-in user's id. */
export function setSelfUserId(id: string) {
  SELF_USER_ID = id;
}
export const USERS: User[] = [
  user("u1", "Rajesh Mehta", "9000000301", "Admin"),
  user("u2", "Vishal Parmar", "9000000302", "Workshop"),
  user("u3", "Priya Deshmukh", "9000000303", "Counter"),
];

/** Summary chip for the permissions panel. */
export function accessLevel(p: Permissions): "Full Access" | "View Only" | "No Access" | "Custom" {
  const all = MODULES.flatMap((m) => PERMISSION_OPS.map((o) => p[m][o]));
  if (all.every(Boolean)) return "Full Access";
  if (!all.some(Boolean)) return "No Access";
  if (MODULES.every((m) => !p[m].Create && !p[m].Edit && !p[m].Delete)) return "View Only";
  return "Custom";
}
