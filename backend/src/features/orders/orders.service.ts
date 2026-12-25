/**
 * Orders in the database (table `jobs`, one JSON document per order).
 * Order numbers are "JW" + (24000 + row number): JW24001, JW24002, …
 */
import type { Db } from "../../shared/database.ts";
import { now } from "../../shared/time.ts";
import { label, mobile } from "../../shared/validation.ts";
import { listDirectory, saveDirectoryEntry } from "../directory/directory.service.ts";
import { storePhoto, type PhotoInput } from "../photos/photos.service.ts";
import { readSettings } from "../settings/settings.service.ts";
import type { User } from "../users/users.schema.ts";
import { makeOrder, type Order } from "./order.create.ts";
import { change } from "./order.move.ts";

/** All orders, newest first. */
export async function listOrders(db: Db) {
  const rows = await db.query<{ body: string }>("select body from jobs where no is not null order by seq desc");
  return rows.map((r) => JSON.parse(r.body) as Order);
}

export async function getOrder(db: Db, no: string) {
  const r = await db.one<{ body: string }>("select body from jobs where no=?", [no]);
  if (!r) throw Error("Order not found");
  return JSON.parse(r.body) as Order;
}

export async function saveOrder(db: Db, o: Order) {
  await db.run("update jobs set body=? where no=?", [JSON.stringify(o), o.no]);
}

/**
 * Book an order ("orders.book"). Also:
 * - adds the customer to the customer master when the mobile is new,
 * - stores the design photo (or reuses the photo of the repeated order).
 * `raw.version` must match the settings version the form was filled with.
 * Returns the new order number.
 */
export async function bookOrder(
  db: Db,
  raw: Record<string, unknown>,
  jpg: PhotoInput | null,
  actor: string,
  at = now(),
  source?: string,
) {
  const { settings, version } = await readSettings(db);
  if (raw.version !== version) throw Error("Route settings changed. Refresh before booking.");

  // Customer: find by mobile, or create.
  const phone = mobile.parse(raw.mobile),
    name = label.parse(raw.name);
  const existing = (await listDirectory(db)).find((p) => p.kind === "Customer" && p.mobile === phone);
  if (existing && (!existing.active || existing.name !== name))
    throw Error("Mobile already in the customer master. Check the name and active status.");
  const customer =
    existing?.id ||
    (await saveDirectoryEntry(db, { kind: "Customer", name, mobile: phone, company: raw.company, city: raw.city }));

  // Item (wholesale only).
  let itemName = "";
  if (raw.item) {
    const i = (await listDirectory(db)).find((p) => p.kind === "Item" && p.id === raw.item && p.active);
    if (!i) throw Error("Select a current item");
    itemName = i.name;
  }

  // Photo: new upload, or the photo of the order being repeated.
  let photo = "";
  if (raw.repeat) {
    const prior = await getOrder(db, label.parse(raw.repeat));
    if (prior.customer !== customer || raw.kind !== "Repeat") throw Error("Check repeat order and customer");
    photo = prior.photo;
  }
  if (jpg) photo = await storePhoto(db, jpg);
  if (!photo) throw Error("A design photo is required");

  // Reserve the row to get the number, then save the order.
  const row = await db.one<{ seq: string | number }>("insert into jobs(body,source) values('',?) returning seq", [
    source || null,
  ]);
  const seq = Number(row!.seq);
  const no = "JW" + (24000 + seq);
  const o = makeOrder(settings, { ...raw, legacy: source || "", name, customer, photo, itemName }, no, actor, at);
  await db.run("update jobs set no=?,body=? where seq=?", [no, JSON.stringify(o), seq]);
  return no;
}

/**
 * Change an order ("orders.move"): stage moves, hold, promise date, notes …
 * `raw.rev` must match the order's current revision.
 */
export async function moveOrder(db: Db, raw: Record<string, unknown>, user: User) {
  const o = await getOrder(db, label.parse(raw.no));
  if (o.rev !== raw.rev) throw Error("Another operator updated this order. Refresh to review.");
  if (raw.op === "promise" && user.role !== "Admin" && user.role !== "Counter")
    throw Error("Counter or admin required");
  if (raw.op === "deliver" && user.role === "Workshop")
    throw Error("Only the counter or admin can confirm collection");
  if (raw.op === "rework" && user.role === "Counter") throw Error("Workshop or admin must log rework");
  const k = raw.artisan
    ? (await listDirectory(db)).find((p) => p.kind === "Karigar" && p.active && p.id === raw.artisan)
    : undefined;
  if (raw.artisan && !k) throw Error("Select a current karigar");
  change(o, { ...raw, artisan: k ? k.name + " · " + k.id.slice(0, 6) : "" }, user.name, now());
  await saveOrder(db, o);
  return o.no;
}
