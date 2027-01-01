/**
 * Live-mode saves: each one calls the backend, then reloads /desk so every page shows the
 * server's version (the server's ids, order numbers, statuses …).
 * In mock mode (VITE_DATA=mock) the pages keep their in-memory behaviour and don't call these.
 */
import { saveDirectory, saveUser, type Metal, type Person, type Role } from "@/api";
import { write } from "@/api/client";
import type { Contact, Item, Permissions } from "@/mocks/masters";
import { liveDesk } from "./fromDesk";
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
  /** Delivery date "YYYY-MM-DD" typed by hand; "" = the server's automatic date (/plan) */
  due: string;
  /** Rupees as typed ("" = none) */
  charges: string;
  notes: string;
  /** Original order number of a linked repeat ("" = not linked) */
  repeat: string;
  /** Design photos as data URLs (already made smaller); [] = reuse the linked original's photos */
  photos: string[];
  /** For a new customer: saved to the Customer Master with the order */
  company?: string;
  city?: string;
}

/**
 * Books the order on the server with its first photo, then adds each extra photo with its own
 * request ("orders.photo"): one request per photo stays under the hosting's 4.5 MB request limit.
 * Returns the new order number and how many extra photos could not be added.
 * Pass the same `requestId` for every attempt of one form: if an earlier attempt was saved but its
 * reply was lost, the server returns that order instead of booking it twice.
 * (src/api bookOrder() takes a File; the form already holds a data URL, so `write` is used directly.)
 */
export async function bookLive(v: BookInput, requestId?: string) {
  const [first, ...more] = v.photos;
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
    charges: v.charges.replace(/,/g, ""),
    notes: v.notes,
    metal: v.metal,
    owner: v.owner,
    item: v.item,
    // Sent only when changed by hand (at closing time); otherwise the server uses its route plan.
    ...(v.due ? { due: `${v.due}T${close}:00` } : {}),
    ...(v.repeat ? { repeat: v.repeat } : {}),
    ...(v.company ? { company: v.company } : {}),
    ...(v.city ? { city: v.city } : {}),
    ...(first ? { image: first } : {}),
  }, requestId);
  let photosFailed = 0;
  let problem = "";
  for (const image of more) {
    try {
      await write("orders.photo", { no: id, image });
    } catch (e) {
      photosFailed++;
      problem = e instanceof Error ? e.message : "";
    }
  }
  await refreshDesk();
  return { no: id, photosFailed, problem };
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

/** Add or edit a staff login. `pass` "" keeps the current password. Returns the server id. */
export async function saveUserLive(
  u: { id: string; name: string; mobile: string; staffId?: string; role: Role; permissions: Permissions },
  isNew: boolean,
  pass: string,
) {
  // Re-adding the mobile of a deactivated login brings that login back.
  const archived = isNew ? liveDesk?.users.find((x) => !x.active && x.mobile === u.mobile) : undefined;
  const { id } = await saveUser({
    ...(archived ? { id: archived.id, active: 1 } : isNew ? {} : { id: u.id }),
    name: u.name,
    mobile: u.mobile,
    staffId: u.staffId ?? "",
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
  u: { id: string; name: string; mobile: string; staffId?: string; role: Role; permissions: Permissions },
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
