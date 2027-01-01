// Photos in (fake) Supabase Storage, migrations and .env checks. No real Supabase calls.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Store } from "../src/app/store.ts";
import { readSupabaseDatabase, readSupabaseSettings, type Problem } from "../src/app/env.ts";
import { memoryStorage } from "../src/features/photos/photo.storage.ts";
import { photoRoutes } from "../src/features/photos/photos.routes.ts";
import { applyMigrations, migrationFiles, MigrationsMissing, pendingMigrations } from "../src/shared/migrations.ts";
import { openDatabase } from "../src/shared/database.ts";

const count = async (db: Store, table: string) =>
  (await db.db.one<{ n: number }>(`select count(*)::int as n from ${table}`))!.n;

// Each test closes its in-memory database (PGlite) so memory stays low.
const open: Store[] = [];
test.afterEach(async () => {
  for (const db of open.splice(0)) await db.close().catch(() => {});
});

async function setup(schema = "public") {
  const photos = memoryStorage();
  const db = await Store.open("pglite:memory", schema, { photos });
  open.push(db);
  await db.account({ name: "Owner", mobile: "0000000000", role: "Admin", pass: randomUUID() }, "");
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
  return { db, a, b, photos };
}

test("booking uploads the photo first, the database keeps only its path", async () => {
  const { db, a, b, photos } = await setup();
  const no = await db.write(a, "orders.book", b, Buffer.from("jpeg-1"));
  const id = (await db.get(no)).photo;
  const row = (await db.db.one<{ path: string; jpg: unknown; size: number }>("select path, jpg, size from photos where id=?", [id]))!;
  assert.match(row.path, new RegExp(`^orders/\\d{4}/\\d{2}/${id}\\.jpg$`));
  assert.equal(row.jpg, null);
  assert.equal(row.size, 6);
  assert.deepEqual(photos.files.get(row.path), Buffer.from("jpeg-1"));
  assert.deepEqual(await db.photo(id), Buffer.from("jpeg-1"));
});

test("a failed save deletes the uploaded file; a failed upload creates no order", async () => {
  const { db, a, b, photos } = await setup();
  // Wrong settings version → the transaction fails after the upload.
  await assert.rejects(db.write(a, "orders.book", { ...b, version: 99 }, Buffer.from("x")), /Route settings changed/);
  assert.equal(photos.files.size, 0);
  assert.equal(await count(db, "photos"), 0);
  assert.equal(await count(db, "jobs"), 0);
  // Upload fails → clear message, nothing saved.
  photos.state.failNextUpload = true;
  await assert.rejects(db.write(a, "orders.book", b, Buffer.from("x")), /Could not save the photo/);
  assert.equal(await count(db, "jobs"), 0);
  assert.equal((await db.people()).length, 0);
});

test("the same request twice keeps one file; a repeat order reuses the old photo", async () => {
  const { db, a, b, photos } = await setup();
  const no = await db.write(a, "orders.book", b, Buffer.from("first"));
  assert.equal(await db.write(a, "orders.book", b, Buffer.from("first")), no);
  assert.equal(photos.files.size, 1);
  const repeat = await db.write(
    a,
    "orders.book",
    { ...b, request: randomUUID(), kind: "Repeat", reason: "Casting defect", repeat: no },
    null,
  );
  assert.equal((await db.get(repeat)).photo, (await db.get(no)).photo);
  assert.equal(photos.files.size, 1);
  assert.equal(await count(db, "photos"), 1);
});

test("old rows with bytes are still served; sample data goes under demo/; failed batches clean up", async () => {
  const { db, a, b, photos } = await setup("demo");
  const id = randomUUID();
  await db.db.run("insert into photos(id,jpg) values(?,?)", [id, Buffer.from("old-bytes")]);
  assert.deepEqual(await db.photo(id), Buffer.from("old-bytes"));
  assert.equal(await db.photo(randomUUID()), null);

  const no = await db.write(a, "orders.book", b, Buffer.from("demo"));
  const path = (await db.db.one<{ path: string }>("select path from photos where id=?", [(await db.get(no)).photo]))!.path;
  assert.match(path, /^demo\/orders\//);

  // Inside store.atomic(): files are removed when the whole transaction fails.
  const before = photos.files.size;
  await assert.rejects(
    db.atomic(async (tx) => {
      await tx.create({ ...b, version: 1, name: "Other buyer", mobile: "0000000002" }, Buffer.from("batch"), "Owner");
      assert.equal(photos.files.size, before + 1);
      throw Error("stop");
    }),
    /stop/,
  );
  assert.equal(photos.files.size, before);
});

test("GET /photo keeps its URL and sends a private, cacheable JPEG", async () => {
  const { db, a, b } = await setup();
  const id = (await db.get(await db.write(a, "orders.book", b, Buffer.from("img")))).photo;
  const headers: Record<string, string> = {};
  let sent: { value: unknown; code: number | undefined; mime: string | undefined } | undefined;
  const route = photoRoutes[0]!;
  assert.ok((route.path as RegExp).test("/photo/" + id));
  await route.handle({
    store: db,
    path: "/photo/" + id,
    res: { setHeader: (k: string, v: string) => (headers[k] = v) },
    send: (value: unknown, code?: number, mime?: string) => (sent = { value, code, mime }),
  } as never);
  assert.equal(sent?.mime, "image/jpeg");
  assert.deepEqual(sent?.value, Buffer.from("img"));
  assert.equal(headers["Cache-Control"], "private, max-age=3600");
});

test("migrations: applied once, re-runnable, required for Supabase", async () => {
  const db = await openDatabase("pglite:memory", "public");
  assert.deepEqual(await pendingMigrations(db), migrationFiles().map((m) => m.name));
  assert.equal((await applyMigrations(db)).length, migrationFiles().length);
  assert.deepEqual(await applyMigrations(db), []);
  assert.deepEqual(await pendingMigrations(db), []);
  const rls = await db.query<{ t: string }>(
    "select c.relname as t from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity",
  );
  assert.deepEqual(rls, []);
  await db.close();
  await assert.rejects(Store.open("pglite:memory", "public", { requireMigrations: true }), MigrationsMissing);
});

test(".env check names the variable, never the value", () => {
  const saved = { ...process.env };
  try {
    Object.assign(process.env, {
      DATABASE_URL: "postgresql://postgres.<project-ref>:<db-password>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
      SUPABASE_URL: "https://<project-ref>.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "x." + Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url") + ".y",
      SUPABASE_STORAGE_BUCKET: "order-photos",
    });
    const problems: Problem[] = [];
    readSupabaseDatabase(problems);
    readSupabaseSettings(problems);
    assert.deepEqual(problems.map((p) => p.variable).sort(), ["DATABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL"]);
    assert.match(problems.find((p) => p.variable === "SUPABASE_SERVICE_ROLE_KEY")!.problem, /"anon" key/);
    assert.ok(problems.every((p) => !p.problem.includes("aws-0")));

    process.env.DATABASE_URL = "postgresql://postgres.abc:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres";
    const p2: Problem[] = [];
    readSupabaseDatabase(p2);
    assert.match(p2[0]!.problem, /Transaction pooler/);
    assert.ok(!JSON.stringify(p2).includes("secret"));
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test("extra photos: up to 6 per order, and a linked repeat reuses them all", async () => {
  const { db, a, b, photos } = await setup();
  const no = await db.write(a, "orders.book", b, Buffer.from("photo-1"));
  for (let i = 2; i <= 6; i++)
    assert.equal(await db.write(a, "orders.photo", { request: randomUUID(), no }, Buffer.from("photo-" + i)), no);
  const o = await db.get(no);
  assert.equal(o.photos?.length, 5);
  assert.deepEqual(await db.photo(o.photos![4]!), Buffer.from("photo-6"));
  // A 7th photo is refused and its uploaded file is removed again.
  await assert.rejects(db.write(a, "orders.photo", { request: randomUUID(), no }, Buffer.from("photo-7")), /up to 6 photos/);
  assert.equal(photos.files.size, 6);
  // The same request twice adds the photo once.
  const other = await db.write(a, "orders.book", { ...b, request: randomUUID() }, Buffer.from("x"));
  const again = { request: randomUUID(), no: other };
  await db.write(a, "orders.photo", again, Buffer.from("y"));
  await db.write(a, "orders.photo", again, Buffer.from("y"));
  assert.equal((await db.get(other)).photos?.length, 1);
  // A linked repeat without a new photo keeps all 6; with a new photo it has only that one.
  const rb = { ...b, kind: "Repeat", reason: "Second piece", repeat: no };
  const r1 = await db.get(await db.write(a, "orders.book", { ...rb, request: randomUUID() }, null));
  assert.equal(r1.photo, o.photo);
  assert.deepEqual(r1.photos, o.photos);
  const r2 = await db.get(await db.write(a, "orders.book", { ...rb, request: randomUUID() }, Buffer.from("new")));
  assert.equal(r2.photos, undefined);
  // Workshop staff cannot add photos.
  await db.account({ name: "Bench", mobile: "0000000009", role: "Workshop", pass: randomUUID() }, "");
  const w = (await db.users()).find((u) => u.role === "Workshop")!;
  await assert.rejects(db.write(w, "orders.photo", { request: randomUUID(), no: other }, Buffer.from("z")), /Access denied/);
});
