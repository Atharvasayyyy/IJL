/**
 * Orders in the database (table `jobs`, one JSON document per order).
 * Order numbers are "JW" + (24000 + row number): JW24001, JW24002, …
 */
import type { Db } from "../../shared/database.ts";
import { now } from "../../shared/time.ts";
import { label, mobile } from "../../shared/validation.ts";
import { listDirectory, saveDirectoryEntry } from "../directory/directory.service.ts";
import { storePhoto } from "../photos/photos.service.ts";
import { readSettings } from "../settings/settings.service.ts";
import type { User } from "../users/users.schema.ts";
import { makeOrder, type Order } from "./order.create.ts";
import { change } from "./order.move.ts";

export function createOrderTables(db: Db) {
  db.exec("CREATE TABLE IF NOT EXISTS jobs(seq INTEGER PRIMARY KEY AUTOINCREMENT, no TEXT UNIQUE, body TEXT NOT NULL, source TEXT UNIQUE);");
}

/** All orders, newest first. */
export function listOrders(db: Db) {
  return db
    .prepare("select body from jobs order by seq desc")
    .all()
    .map((r) => JSON.parse(String(r.body)) as Order);
}

export function getOrder(db: Db, no: string) {
  const r = db.prepare("select body from jobs where no=?").get(no);
  if (!r) throw Error("Order not found");
  return JSON.parse(String(r.body)) as Order;
}

export function saveOrder(db: Db, o: Order) {
  db.prepare("update jobs set body=? where no=?").run(JSON.stringify(o), o.no);
}

/**
 * Book an order ("orders.book"). Also:
 * - adds the customer to the customer master when the mobile is new,
 * - stores the design photo (or reuses the photo of the repeated order).
 * `raw.version` must match the settings version the form was filled with.
 * Returns the new order number.
 */
export function bookOrder(
  db: Db,
  raw: Record<string, unknown>,
  jpg: Buffer | null,
  actor: string,
  at = now(),
  source?: string,
) {
  const { settings, version } = readSettings(db);
  if (raw.version !== version) throw Error("Route settings changed. Refresh before booking.");

  // Customer: find by mobile, or create.
  const phone = mobile.parse(raw.mobile),
    name = label.parse(raw.name);
  const existing = listDirectory(db).find((p) => p.kind === "Customer" && p.mobile === phone);
  if (existing && (!existing.active || existing.name !== name))
    throw Error("Mobile already in the customer master. Check the name and active status.");
  const customer =
    existing?.id ||
    saveDirectoryEntry(db, { kind: "Customer", name, mobile: phone, company: raw.company, city: raw.city });

  // Item (wholesale only).
  let itemName = "";
  if (raw.item) {
    const i = listDirectory(db).find((p) => p.kind === "Item" && p.id === raw.item && p.active);
    if (!i) throw Error("Select a current item");
    itemName = i.name;
  }

  // Photo: new upload, or the photo of the order being repeated.
  let photo = "";
  if (raw.repeat) {
    const prior = getOrder(db, label.parse(raw.repeat));
    if (prior.customer !== customer || raw.kind !== "Repeat") throw Error("Check repeat order and customer");
    photo = prior.photo;
  }
  if (jpg) photo = storePhoto(db, jpg);
  if (!photo) throw Error("A design photo is required");

  // Reserve the row to get the number, then save the order.
  const seq = db.prepare("insert into jobs(body,source) values('',?)").run(source || null).lastInsertRowid;
  const no = "JW" + (24000 + Number(seq));
  const o = makeOrder(settings, { ...raw, legacy: source || "", name, customer, photo, itemName }, no, actor, at);
  db.prepare("update jobs set no=?,body=? where seq=?").run(no, JSON.stringify(o), seq);
  return no;
}

/**
 * Change an order ("orders.move"): stage moves, hold, promise date, notes …
 * `raw.rev` must match the order's current revision.
 */
export function moveOrder(db: Db, raw: Record<string, unknown>, user: User) {
  const o = getOrder(db, label.parse(raw.no));
  if (o.rev !== raw.rev) throw Error("Another operator updated this order. Refresh to review.");
  if (raw.op === "promise" && user.role !== "Admin" && user.role !== "Counter")
    throw Error("Counter or admin required");
  if (raw.op === "deliver" && user.role === "Workshop")
    throw Error("Only the counter or admin can confirm collection");
  if (raw.op === "rework" && user.role === "Counter") throw Error("Workshop or admin must log rework");
  const k = raw.artisan
    ? listDirectory(db).find((p) => p.kind === "Karigar" && p.active && p.id === raw.artisan)
    : undefined;
  if (raw.artisan && !k) throw Error("Select a current karigar");
  change(o, { ...raw, artisan: k ? k.name + " · " + k.id.slice(0, 6) : "" }, user.name, now());
  saveOrder(db, o);
  return o.no;
}
