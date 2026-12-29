/**
 * Masters (Stitch design "Masters"): customers, items, karigars, process lead times, users.
 * Mock mode: in memory (lost on reload). All names are fictional and all mobiles are
 * deliberately fake (90000…). Live mode fills these lists from /desk and saves through
 * src/data/writes.ts.
 *
 * These lists are shared: New Order searches CUSTOMERS, lists ITEMS and plans with ORDER_TYPES,
 * so a change made in Masters shows up there straight away.
 *
 * Rules copied from the old backend (indian-jewelcast-oms/src/store.ts):
 *  - customers / karigars: name, mobile, company, city; a mobile is unique per kind
 *  - items: name unique (case-insensitive)
 *  - users: a new user needs a password of at least 12 characters; you can't demote yourself
 *  - stage times are working minutes (1 working day = closing hour − opening hour)
 * The backend never deletes: "delete" archives the record.
 */
import { useSyncExternalStore } from "react";
import type { Role, Settings } from "@/api";
import { dayMinutes, SETTINGS } from "./settings";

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
  /** Stored by the backend (directory `category` column) */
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

/* ---------------- Order types (from settings.types) ---------------- */

/** One stage of an order type's route, by stage id. `mins` = effective working minutes. */
export interface RouteStage {
  id: string;
  label: string;
  mins: number;
}

/**
 * Order type as New Order, Job Card and Scan use it. Built from the settings document
 * (mocks/settings.ts SETTINGS), so stages are never a fixed list: they come from
 * settings.processes, matched by id.
 */
export interface OrderType {
  id: string;
  label: string;
  route: RouteStage[];
  /** Shows the wholesale Item dropdown on New Order */
  wholesale?: boolean;
  /** Silver types use "Silver" as metal colour */
  silver?: boolean;
}

/** Active order types (offered on New Order). */
export const ORDER_TYPES: OrderType[] = [];
/** Archived types: kept so existing orders and job cards still show their type. */
export const ARCHIVED_TYPES: OrderType[] = [];

/** Rebuilds ORDER_TYPES / ARCHIVED_TYPES from a settings document. */
export function applyOrderTypes(s: Settings) {
  const build = (t: Settings["types"][number]): OrderType => ({
    id: t.id,
    label: t.label,
    route: t.route.flatMap((r) => {
      const p = s.processes.find((x) => x.id === r.id);
      return p ? [{ id: p.id, label: p.label, mins: r.mins || p.mins }] : [];
    }),
    wholesale: t.wholesale ?? t.id === "wholesale",
    silver: t.id === "silver" || /silver/i.test(t.label),
  });
  ORDER_TYPES.splice(0, ORDER_TYPES.length, ...s.types.filter((t) => t.active !== false).map(build));
  ARCHIVED_TYPES.splice(0, ARCHIVED_TYPES.length, ...s.types.filter((t) => t.active === false).map(build));
}
applyOrderTypes(SETTINGS);

/** Stage names of a type's route, in order. */
export const routeOf = (t: OrderType): string[] => t.route.map((s) => s.label);

/** Whole shop days a stage takes on the day-level plan (rounded up). */
export const stageDays = (mins: number) => Math.max(1, Math.ceil(mins / dayMinutes()));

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
  /** Short login name, e.g. "ADM01" ("" = the server gives one) */
  staffId: string;
  role: Role;
  /** TODO: new backend — per-module rights. Today access still follows the role. */
  permissions: Permissions;
}

const user = (id: string, name: string, mobile: string, staffId: string, role: Role): User => ({ id, name, mobile, staffId, role, permissions: defaultPermissions(role) });

/** u1 is the signed-in mock user (src/mocks/session.ts). */
export let SELF_USER_ID = "u1";
/** Live mode (src/data): the signed-in user's id. */
export function setSelfUserId(id: string) {
  SELF_USER_ID = id;
}
export const USERS: User[] = [
  user("u1", "Rajesh Mehta", "9000000301", "ADM01", "Admin"),
  user("u2", "Vishal Parmar", "9000000302", "WRK01", "Workshop"),
  user("u3", "Priya Deshmukh", "9000000303", "CNT01", "Counter"),
];

/** Summary chip for the permissions panel. */
export function accessLevel(p: Permissions): "Full Access" | "View Only" | "No Access" | "Custom" {
  const all = MODULES.flatMap((m) => PERMISSION_OPS.map((o) => p[m][o]));
  if (all.every(Boolean)) return "Full Access";
  if (!all.some(Boolean)) return "No Access";
  if (MODULES.every((m) => !p[m].Create && !p[m].Edit && !p[m].Delete)) return "View Only";
  return "Custom";
}
