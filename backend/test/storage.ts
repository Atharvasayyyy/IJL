import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backup } from "node:sqlite";
import { Store } from "../src/app/store.ts";
import { processPhoto as photo } from "../src/features/photos/photo.process.ts";
import { seedDemo as seed } from "../src/features/demo/seed.ts";
import { initialSettings as initial } from "../src/features/settings/settings.defaults.ts";
import { stats } from "../src/features/orders/order.stats.ts";
import { now } from "../src/shared/time.ts";
import sharp from "sharp";
import QRCode from "qrcode";
import jsQR from "jsqr";
const setup = () => {
  const db = new Store(":memory:"),
    pass = randomUUID();
  db.account({ name: "Owner", mobile: "0000000000", role: "Admin", pass }, "");
  const a = db.users()[0]!;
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
test("failed bookings roll back customer, photo and journal", () => {
  const { db, a, b } = setup();
  for (const x of [
    { ...b, weight: "0" },
    { ...b, touch: "" },
    { ...b, version: 2 },
  ])
    assert.throws(() => db.write(a, "orders.book", x, Buffer.from("a")));
  assert.throws(() =>
    db.write(a, "orders.book", { ...b, photo: "invented" }, null),
  );
  assert.equal(db.people().length, 0);
  assert.equal(db.list().length, 0);
  assert.equal(db.db.prepare("select count(*) as n from photos").get()!.n, 0);
});
test("request retry, revision conflict and price privacy", () => {
  const { db, a, b } = setup(),
    no = db.write(a, "orders.book", b, Buffer.from("a"));
  assert.equal(db.write(a, "orders.book", b, null), no);
  assert.equal(db.list().length, 1);
  assert.equal(db.get(no).advance, 1234);
  const move = { request: randomUUID(), no, rev: 1, op: "issue" };
  db.write(a, "orders.move", move, null);
  db.write(a, "orders.move", move, null);
  assert.throws(() =>
    db.write(a, "orders.move", { ...move, request: randomUUID() }, null),
  );
  const w = db.view({ ...a, role: "Workshop" }, false);
  assert.equal(w.orders[0]!.advance, null);
  assert.equal(w.orders[0]!.mobile, "");
  assert.equal(w.users.length, 0);
});
test("roles, disabled users, current password, and last admin", () => {
  const { db, a, b, pass } = setup();
  assert.equal(db.login(a.mobile, pass), a.id);
  assert.equal(db.login(a.mobile, pass + "!"), "");
  assert.throws(() => db.account({ ...a, active: 0 }, a.id));
  for (const role of ["Viewer", "Workshop", "Counter"] as const) {
    for (const action of ["users.save", "settings.save", "directory.save"])
      assert.throws(
        () => db.write({ ...a, role }, action, b, null),
        /Access denied/,
      );
  }
  const u = { mobile: "0000000002", role: "Workshop", name: "Bench", pass };
  const id = db.account(u, a.id);
  db.account({ ...u, id, active: 0 }, a.id);
  assert.equal(db.login(u.mobile, pass), "");
});
test("per-type overrides and version lock, old orders retain original plan", () => {
  const { db, a, b } = setup(),
    no = db.write(a, "orders.book", b, Buffer.from("a"));
  const cfg = initial();
  cfg.types[3]!.route[0]!.mins = 10;
  db.setup(cfg, 1);
  assert.throws(() => db.setup(cfg, 1));
  assert.equal(db.get(no).steps[0]!.mins, 1320);
  const n = db.write(
    a,
    "orders.book",
    { ...b, request: randomUUID(), version: 2 },
    Buffer.from("b"),
  );
  assert.equal(db.get(n).steps[0]!.mins, 10);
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
  const db = new Store(":memory:");
  await seed(db);
  const view = db.view(db.users()[0]!, true);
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
test("snapshot restore retains order, images and original promise", async () => {
  const { db, a, b } = setup(),
    no = db.write(a, "orders.book", b, Buffer.from("image"));
  const dest = join(mkdtempSync(join(tmpdir(), "jewel-qc-")), "restore.sqlite");
  await backup(db.db, dest);
  const copy = new Store(dest);
  assert.deepEqual(copy.get(no), db.get(no));
  assert.equal(copy.db.prepare("select count(*) n from photos").get()!.n, 1);
  assert.equal(
    copy.db.prepare("pragma integrity_check").get()!.integrity_check,
    "ok",
  );
  copy.db.close();
});

import { transfer } from "../src/features/migration/transfer.ts";
test("reviewed migration previews without saving, rejects merged stages, prevents repeat imports", async () => {
  const { db, b } = setup();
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
  assert.equal(db.list().length, 0);
  assert.equal(db.people().length, 0);
  const done = await transfer(db, [r], true);
  assert.equal(done.count, 1);
  assert.equal(db.list()[0]?.visits.length, 1);
  assert.equal(db.list()[0]?.index, 1);
  await assert.rejects(transfer(db, [r], true));
  assert.equal(db.list().length, 1);
});
