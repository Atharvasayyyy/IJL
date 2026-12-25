import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Store } from "../src/app/store.ts";
import { exportData, importData } from "../src/features/migration/backup.ts";
import { processPhoto as photo } from "../src/features/photos/photo.process.ts";
import { seedDemo as seed } from "../src/features/demo/seed.ts";
import { initialSettings as initial } from "../src/features/settings/settings.defaults.ts";
import { stats } from "../src/features/orders/order.stats.ts";
import { now } from "../src/shared/time.ts";
import sharp from "sharp";
import QRCode from "qrcode";
import jsQR from "jsqr";
// Each test gets its own empty Postgres (PGlite, in memory).
const memory = () => Store.open("pglite:memory", "public");
const count = async (db: Store, table: string) =>
  (await db.db.one<{ n: number }>(`select count(*)::int as n from ${table}`))!.n;
const setup = async () => {
  const db = await memory(),
    pass = randomUUID();
  await db.account({ name: "Owner", mobile: "0000000000", role: "Admin", pass }, "");
  const a = (await db.users())[0]!;
  const b = {
    request: randomUUID(),
    version: 1,
    name: "Sample buyer",
    mobile: "0000000001",
    kind: "New",
    type: "retail",
    weight: "3.922",
    touch: "91.60",
    owner: "IJPL",
    advance: "12.34",
  };
  return { db, a, b, pass };
};
test("failed bookings roll back customer, photo and journal", async () => {
  const { db, a, b } = await setup();
  for (const x of [
    { ...b, weight: "0" },
    { ...b, touch: "" },
    { ...b, version: 2 },
  ])
    await assert.rejects(db.write(a, "orders.book", x, Buffer.from("a")));
  await assert.rejects(db.write(a, "orders.book", { ...b, photo: "invented" }, null));
  assert.equal((await db.people()).length, 0);
  assert.equal((await db.list()).length, 0);
  assert.equal(await count(db, "photos"), 0);
  assert.equal(await count(db, "audit"), 0);
});
test("request retry, revision conflict and price privacy", async () => {
  const { db, a, b } = await setup(),
    no = await db.write(a, "orders.book", b, Buffer.from("a"));
  assert.equal(await db.write(a, "orders.book", b, null), no);
  assert.equal((await db.list()).length, 1);
  assert.equal((await db.get(no)).advance, 1234);
  const move = { request: randomUUID(), no, rev: 1, op: "issue" };
  await db.write(a, "orders.move", move, null);
  await db.write(a, "orders.move", move, null);
  await assert.rejects(db.write(a, "orders.move", { ...move, request: randomUUID() }, null));
  const w = await db.view({ ...a, role: "Workshop" }, false);
  assert.equal(w.orders[0]!.advance, null);
  assert.equal(w.orders[0]!.mobile, "");
  assert.equal(w.users.length, 0);
});
test("roles, disabled users, current password, and last admin", async () => {
  const { db, a, b, pass } = await setup();
  assert.equal(await db.login(a.mobile, pass), a.id);
  assert.equal(await db.login(a.mobile, pass + "!"), "");
  await assert.rejects(db.account({ ...a, active: 0 }, a.id));
  for (const role of ["Viewer", "Workshop", "Counter"] as const) {
    for (const action of ["users.save", "settings.save", "directory.save"])
      await assert.rejects(db.write({ ...a, role }, action, b, null), /Access denied/);
  }
  const u = { mobile: "0000000002", role: "Workshop", name: "Bench", pass };
  const id = await db.account(u, a.id);
  await db.account({ ...u, id, active: 0 }, a.id);
  assert.equal(await db.login(u.mobile, pass), "");
  // Same mobile twice → friendly "already exists" (Postgres unique index)
  await assert.rejects(db.account({ ...u, name: "Other" }, a.id), /duplicate key|unique/i);
});
test("per-type overrides and version lock, old orders retain original plan", async () => {
  const { db, a, b } = await setup(),
    no = await db.write(a, "orders.book", b, Buffer.from("a"));
  const cfg = initial();
  cfg.types[3]!.route[0]!.mins = 10;
  await db.setup(cfg, 1);
  await assert.rejects(db.setup(cfg, 1));
  assert.equal((await db.get(no)).steps[0]!.mins, 1320);
  const n = await db.write(a, "orders.book", { ...b, request: randomUUID(), version: 2 }, Buffer.from("b"));
  assert.equal((await db.get(n)).steps[0]!.mins, 10);
});
test("actual QR image decodes locally and photo processing rejects false JPEG", async () => {
  const png = await QRCode.toBuffer("JW:JW24001", { width: 260, margin: 4 });
  const raw = await sharp(png).ensureAlpha().raw().toBuffer();
  assert.equal(jsQR(new Uint8ClampedArray(raw), 260, 260)?.data, "JW:JW24001");
  const valid = await photo("data:image/png;base64," + png.toString("base64"));
  assert.equal((await sharp(valid).metadata()).format, "jpeg");
  await assert.rejects(photo("data:image/jpeg;base64,AAAA"));
});
test("demo is isolated and local model uses completed peers", async () => {
  const db = await memory();
  await seed(db);
  const admin = (await db.users()).find((u) => u.role === "Admin")!;
  const view = await db.view(admin, true);
  assert.equal(view.orders.length, 44);
  assert.equal(view.orders.filter((x) => x.open).length, 14);
  assert.ok(
    view.orders.some(
      (o) => o.prediction?.learned && o.prediction.samples.length >= 3,
    ),
  );
  assert.ok(view.orders.every((o) => !o.prediction?.samples.includes(o.no)));
  assert.ok(
    view.orders
      .filter((o) => o.open)
      .every((o) => o.history.at(-1)!.at <= now()),
  );
});
test("backup file restores orders, images and numbering into an empty database", async () => {
  const { db, a, b } = await setup(),
    no = await db.write(a, "orders.book", b, Buffer.from("image"));
  const file = JSON.parse(JSON.stringify(await exportData(db)));
  const copy = await memory();
  await importData(copy, file);
  assert.deepEqual(await copy.get(no), await db.get(no));
  assert.equal(await count(copy, "photos"), 1);
  const photo = (await db.get(no)).photo;
  assert.deepEqual(await copy.photo(photo), Buffer.from("image"));
  assert.equal(await copy.login(a.mobile, "wrong-password"), "");
  // Restoring twice is refused, and new orders continue after the restored number.
  await assert.rejects(importData(copy, file), /empty/);
  const next = await copy.write(a, "orders.book", { ...b, request: randomUUID() }, Buffer.from("x"));
  assert.equal(next, "JW" + (Number(no.slice(2)) + 1));
});

import { transfer } from "../src/features/migration/transfer.ts";
test("reviewed migration previews without saving, rejects merged stages, prevents repeat imports", async () => {
  const { db, b } = await setup();
  const { version, request, ...fields } = b;
  const image = await QRCode.toDataURL("sample");
  const r = {
    ...fields,
    stage: "CAM",
    handler: "Clerk",
    verifiedBy: "Checker",
    at: "2026-01-01T10:30",
    due: "2026-01-13T14:00",
    received: "2026-01-04T11:00",
    legacy: "OLD-1",
    metal: "Yellow gold",
    image,
  };
  await assert.rejects(transfer(db, [{ ...r, stage: "DESIGN/CAM" }], true));
  await assert.rejects(transfer(db, [r, r], true));
  assert.equal((await transfer(db, [r])).mg, 3922);
  assert.equal((await db.list()).length, 0);
  assert.equal((await db.people()).length, 0);
  const done = await transfer(db, [r], true);
  assert.equal(done.count, 1);
  assert.equal((await db.list())[0]?.visits.length, 1);
  assert.equal((await db.list())[0]?.index, 1);
  await assert.rejects(transfer(db, [r], true));
  assert.equal((await db.list()).length, 1);
});
