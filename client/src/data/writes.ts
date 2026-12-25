/**
 * Live-mode saves: each one calls the backend, then reloads /desk so every page shows the
 * server's version (the server's ids, order numbers, statuses …).
 * In mock mode (VITE_DATA=mock) the pages keep their in-memory behaviour and don't call these.
 */
import { moveOrder, saveDirectory, saveSettings, saveUser, type Metal, type Person, type Role } from "@/api";
import { write } from "@/api/client";
import type { Contact, Item, OrderType, Permissions, Stage } from "@/mocks/masters";
import { ARCHIVED_TYPES, ORDER_TYPES, toMinutes } from "@/mocks/masters";
import { LIVE_ORDERS, liveDesk } from "./fromDesk";
import { refreshDesk } from "./refresh";

/* ---------------- Orders ---------------- */

export interface BookInput {
  typeId: string;
  kind: "New" | "Repeat";
  reason: string;
  customer: string;
  mobile: string;
  /** Grams / percent / rupees as typed (decimal strings) */
  weight: string;
  touch: string;
  advance: string;
  metal: Metal;
  owner: "Customer" | "IJPL";
  /** Item master id (wholesale) */
  item: string;
  /** Delivery date "YYYY-MM-DD" shown on the form */
  due: string;
  /** Design photo as data URL */
  photo: string;
}

/**
 * Books the order on the server. Returns the new order number.
 * (src/api bookOrder() takes a File; the form already holds a data URL, so `write` is used directly.)
 */
export async function bookLive(v: BookInput) {
  const close = String(liveDesk?.settings.calendar.close ?? 21).padStart(2, "0");
  const { id } = await write("orders.book", {
    version: liveDesk?.version,
    type: v.typeId,
    kind: v.kind,
    reason: v.reason,
    name: v.customer,
    mobile: v.mobile,
    weight: v.weight,
    touch: v.touch,
    advance: v.advance.replace(/,/g, ""),
    metal: v.metal,
    owner: v.owner,
    item: v.item,
    // The date shown on the form, at closing time.
    due: `${v.due}T${close}:00`,
    image: v.photo,
  });
  await refreshDesk();
  return id;
}

/** Move an order to its next stage: "issue" (leave this stage) + "receive" (arrive at the next). */
export async function moveNextLive(no: string) {
  const o = LIVE_ORDERS.get(no);
  if (!o) throw Error(`Order ${no} not found`);
  let rev = o.rev;
  if (!o.sent) await moveOrder({ no, rev: rev++, op: "issue" });
  await moveOrder({ no, rev, op: "receive" });
  await refreshDesk();
}

/** Undo a move from Scan QR: send the order back to the stage it was at ("rework") and receive it there. */
export async function moveBackLive(no: string, toStage: string) {
  const o = LIVE_ORDERS.get(no);
  if (!o) throw Error(`Order ${no} not found`);
  const to = o.steps.findIndex((s) => s.label === toStage);
  if (to < 0) throw Error("Cannot undo this move");
  await moveOrder({ no, rev: o.rev, op: "rework", to, reason: "Undo from Scan QR" });
  await moveOrder({ no, rev: o.rev + 1, op: "receive" });
  await refreshDesk();
}

/* ---------------- Masters ---------------- */

/** An archived (deleted) directory record matching `test`, if any. */
const archivedMatch = (test: (p: Person) => boolean) => liveDesk?.people.find((p) => !p.active && test(p));

/** Add or edit a customer / karigar. Returns the server id. */
export async function saveContactLive(kind: "Customer" | "Karigar", c: Contact, isNew: boolean) {
  // Adding a mobile that belongs to an archived record brings that record back.
  const archived = isNew ? archivedMatch((p) => p.kind === kind && p.mobile === c.mobile) : undefined;
  const { id } = await saveDirectory({
    ...(archived ? { id: archived.id, active: 1 } : isNew ? {} : { id: c.id }),
    kind,
    name: c.name,
    mobile: c.mobile,
    company: c.company,
    city: c.city,
  });
  await refreshDesk();
  return id;
}

/** Add or edit an item. */
export async function saveItemLive(i: Item, isNew: boolean) {
  // Re-adding the name of an archived item brings that item back.
  const archived = isNew ? archivedMatch((p) => p.kind === "Item" && p.name.toLowerCase() === i.name.toLowerCase()) : undefined;
  const { id } = await saveDirectory({
    ...(archived ? { id: archived.id, active: 1 } : isNew ? {} : { id: i.id }),
    kind: "Item",
    name: i.name,
    category: i.category,
  });
  await refreshDesk();
  return id;
}

/** "Delete" = archive (the backend never deletes; old orders keep their links). */
export async function archiveLive(kind: "Customer" | "Karigar" | "Item", record: { id: string; name: string; mobile?: string; company?: string; city?: string; category?: string }) {
  await saveDirectory({
    id: record.id,
    kind,
    name: record.name,
    mobile: record.mobile ?? "",
    company: record.company ?? "",
    city: record.city ?? "",
    category: record.category ?? "",
    active: 0,
  });
  await refreshDesk();
}

/**
 * Save all order types (the Processes tab) into the settings document.
 * Stage durations become working minutes; deleted types are archived (active: false).
 */
export async function saveOrderTypesLive(types: OrderType[], archived: OrderType[]) {
  if (!liveDesk) throw Error("Not loaded yet");
  const { settings, version } = liveDesk;
  const idOf = (label: Stage) => settings.processes.find((p) => p.label === label)?.id;
  const toType = (t: OrderType, active: boolean) => {
    const old = settings.types.find((x) => x.id === t.id);
    return {
      ...(old ?? { target: 0 }),
      id: t.id,
      label: t.label,
      active,
      wholesale: !!t.wholesale,
      route: (Object.entries(t.durations) as [Stage, { value: number; unit: "days" | "hours" }][])
        .map(([stage, d]) => ({ id: idOf(stage), mins: toMinutes(d) }))
        .filter((r): r is { id: string; mins: number } => !!r.id)
        // keep the process order (CAD → Factory)
        .sort((a, b) => settings.processes.findIndex((p) => p.id === a.id) - settings.processes.findIndex((p) => p.id === b.id)),
    };
  };
  await saveSettings({
    settings: { ...settings, types: [...types.map((t) => toType(t, true)), ...archived.map((t) => toType(t, false))] },
    version,
  });
  await refreshDesk();
}

let typesTimer: ReturnType<typeof setTimeout> | undefined;
let typesChain = Promise.resolve();

/**
 * Save the order types after an inline edit (Processes tab duration cells).
 * Waits until typing pauses, and runs saves one after another (each needs the latest version).
 * On failure the server's version is reloaded, undoing the local edit.
 */
export function queueTypesSave(onError: (e: unknown) => void, delayMs = 700) {
  clearTimeout(typesTimer);
  typesTimer = setTimeout(() => {
    typesChain = typesChain
      .then(() => saveOrderTypesLive(ORDER_TYPES, ARCHIVED_TYPES))
      .catch(async (e) => {
        onError(e);
        await refreshDesk().catch(() => {});
      });
  }, delayMs);
}

/** Add or edit a staff login. `pass` "" keeps the current password. Returns the server id. */
export async function saveUserLive(
  u: { id: string; name: string; mobile: string; role: Role; permissions: Permissions },
  isNew: boolean,
  pass: string,
) {
  // Re-adding the mobile of a deactivated login brings that login back.
  const archived = isNew ? liveDesk?.users.find((x) => !x.active && x.mobile === u.mobile) : undefined;
  const { id } = await saveUser({
    ...(archived ? { id: archived.id, active: 1 } : isNew ? {} : { id: u.id }),
    name: u.name,
    mobile: u.mobile,
    role: u.role,
    pass,
    permissions: u.permissions,
  });
  await refreshDesk();
  return id;
}

let permTimer: ReturnType<typeof setTimeout> | undefined;

/** Save a user's permission ticks after a short pause (Users tab checkboxes). */
export function queuePermissionsSave(
  u: { id: string; name: string; mobile: string; role: Role; permissions: Permissions },
  onError: (e: unknown) => void,
) {
  clearTimeout(permTimer);
  permTimer = setTimeout(() => {
    saveUserLive(u, false, "").catch(async (e) => {
      onError(e);
      await refreshDesk().catch(() => {});
    });
  }, 600);
}

/** "Delete" a user = deactivate the login. */
export async function archiveUserLive(u: { id: string; name: string; mobile: string; role: Role }) {
  await saveUser({ id: u.id, name: u.name, mobile: u.mobile, role: u.role, active: 0, pass: "" });
  await refreshDesk();
}
