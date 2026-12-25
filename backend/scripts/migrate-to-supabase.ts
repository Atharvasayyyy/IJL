/**
 * Copy your existing data from the OLD local PostgreSQL (OLD_DATABASE_URL) to Supabase (DATABASE_URL).
 * Only the real data (schema "public") is copied; sample data is re-created with npm run db:seed.
 *
 *   npm run migrate:dry     counts what would be copied. Changes nothing anywhere.
 *   npm run migrate:apply   copies every table (same ids, same order numbers), continues the numbering,
 *                           uploads every photo to the bucket, saves its path and keeps no bytes in Supabase.
 *
 * Safe to run again: rows and photos already copied are skipped. The local database is only READ,
 * so it stays a complete copy for rollback (DATABASE_PROVIDER=local).
 * Before applying, Supabase must have the tables (npm run db:migrate) and the bucket (npm run storage:setup).
 */
import { exitWithProblems, readLocalDatabase, readSupabaseDatabase, readSupabaseSettings, type Problem } from "../src/app/env.ts";
import { openDatabase, type Db, type Row } from "../src/shared/database.ts";
import { dbErrorHint } from "../src/shared/db-errors.ts";
import { pendingMigrations } from "../src/shared/migrations.ts";
import { now } from "../src/shared/time.ts";
import { photoPath, supabaseStorage } from "../src/features/photos/photo.storage.ts";

const apply = process.argv.includes("--apply");
if (!apply && !process.argv.includes("--dry-run")) {
  console.error("Use --dry-run (npm run migrate:dry) or --apply (npm run migrate:apply).");
  process.exit(1);
}

const problems: Problem[] = [];
const old = readLocalDatabase(problems);
const target = readSupabaseDatabase(problems);
const settings = readSupabaseSettings(problems);
if (problems.length) exitWithProblems(problems, "migrate: backend/.env needs attention");
const storage = supabaseStorage(settings);

/** Tables in copy order, with their key column. Photos are handled separately (upload). */
const TABLES = [
  ["config", "id"],
  ["users", "id"],
  ["directory", "id"],
  ["photos", "id"],
  ["jobs", "seq"],
  ["requests", "id"],
  ["audit", "id"],
] as const;
type Table = (typeof TABLES)[number][0];

const connect = async (label: string, url: string, options: typeof old.options) => {
  try {
    return await openDatabase(url, "public", { ...options, createDatabase: false });
  } catch (e) {
    console.error(`Cannot connect to ${label}: ${(e as Error).message}`);
    const hint = dbErrorHint(e, label === "local PostgreSQL" ? "local" : "supabase");
    if (hint) console.error(hint);
    process.exit(1);
  }
};

const from = await connect("local PostgreSQL", old.url, old.options);
const to = await connect("Supabase", target.url, target.options);

const pending = await pendingMigrations(to);
if (pending.length) {
  console.error(`Supabase is missing migrations (${pending.join(", ")}). Run npm run db:migrate first.`);
  process.exit(1);
}

const columns = async (db: Db, t: Table) =>
  (
    await db.query<{ c: string }>(
      "select column_name as c from information_schema.columns where table_schema='public' and table_name=? order by ordinal_position",
      [t],
    )
  ).map((r) => r.c);
const keys = async (db: Db, t: Table, key: string) =>
  new Set((await db.query<{ k: unknown }>(`select ${key}::text as k from ${t}`)).map((r) => String(r.k)));
const count = async (db: Db, t: Table) => Number((await db.one<{ n: number }>(`select count(*)::int as n from ${t}`))!.n);

if (!(await columns(from, "jobs")).length) {
  console.error("The local database has no tables in schema \"public\" (nothing to copy).");
  process.exit(1);
}

// What is there, and what is missing in Supabase?
const plan: { table: Table; old: number; supabase: number; toCopy: number }[] = [];
const missing: Record<string, Set<string>> = {};
for (const [t, key] of TABLES) {
  const oldKeys = await keys(from, t, key);
  const newKeys = await keys(to, t, key);
  missing[t] = new Set([...oldKeys].filter((k) => !newKeys.has(k)));
  plan.push({ table: t, old: oldKeys.size, supabase: newKeys.size, toCopy: missing[t]!.size });
}
const oldBytes = Number(
  (await from.one<{ n: number }>("select count(*)::int as n from photos where jpg is not null"))!.n,
);
const newBytesLeft = async () =>
  Number((await to.one<{ n: number }>("select count(*)::int as n from photos where jpg is not null"))!.n);
const toUpload = missing.photos!.size + (await newBytesLeft());

console.log(`\n${apply ? "APPLY" : "DRY RUN"}: local PostgreSQL (public) → Supabase (public), photos → bucket "${settings.bucket}"\n`);
console.table(plan.map((p) => ({ table: p.table, "local rows": p.old, "already in Supabase": p.supabase, "to copy": p.toCopy })));
console.log(`Photos: ${oldBytes} with image bytes in the local database; ${toUpload} to upload to the bucket.`);

if (!apply) {
  console.log("\nNothing was changed. Run npm run migrate:apply to copy.");
  await Promise.all([from.close(), to.close()]);
  process.exit(0);
}

// Safety: Supabase may only hold rows that came from the local database (an earlier, partial run).
for (const [t, key] of [["users", "id"], ["jobs", "seq"]] as const) {
  const oldKeys = await keys(from, t, key);
  const extra = [...(await keys(to, t, key))].filter((k) => !oldKeys.has(k));
  if (extra.length) {
    console.error(
      `\nStopped: Supabase already has ${extra.length} ${t === "users" ? "user(s)" : "order(s)"} that are not in your local database ` +
        `(for example a first admin made by "npm start"). Copying now could mix two sets of data.\n` +
        `If Supabase holds nothing you need, empty it (Supabase Dashboard → SQL Editor: ` +
        `drop schema public cascade; create schema public; then npm run db:migrate) and run npm run migrate:apply again.`,
    );
    process.exit(1);
  }
}

/** Inserts rows in batches; rows already there are skipped. */
async function insertRows(t: Table, rows: Row[], cols: string[]) {
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    const values: unknown[] = [];
    const tuples = batch.map((r) => {
      for (const c of cols) values.push(r[c] ?? null);
      return "(" + cols.map(() => "?").join(",") + ")";
    });
    await to.run(
      `insert into ${t}(${cols.map((c) => `"${c}"`).join(",")}) values ${tuples.join(",")} on conflict do nothing`,
      values,
    );
  }
}

// 1. Settings: copied when Supabase has no orders yet (it then only has the default settings).
if (!(await count(to, "jobs"))) {
  const cfg = await from.one("select body, version from config where id=1");
  if (cfg) {
    await to.run(
      "insert into config(id,body,version) values(1,?,?) on conflict (id) do update set body=excluded.body, version=excluded.version",
      [cfg.body, cfg.version],
    );
    console.log("config: settings copied");
  }
}

// 2. Plain tables (same ids / order numbers).
for (const [t, key] of TABLES) {
  if (t === "config" || t === "photos") continue;
  const want = missing[t]!;
  if (!want.size) continue;
  const targetCols = new Set(await columns(to, t));
  const cols = (await columns(from, t)).filter((c) => targetCols.has(c));
  const rows = (await from.query(`select * from ${t} order by ${key}`)).filter((r) => want.has(String(r[key])));
  await insertRows(t, rows, cols);
  console.log(`${t}: ${rows.length} row(s) copied`);
}

// 3. Continue the numbering after the copied orders (JW…) and audit entries.
for (const [t, col] of [["jobs", "seq"], ["audit", "id"]] as const)
  await to.query(`select setval(pg_get_serial_sequence('${t}','${col}'), coalesce((select max(${col}) from ${t}), 0) + 1, false)`);

// 4. Photos: upload the bytes, store only the path in Supabase.
const bookedAt = new Map<string, string>();
for (const r of await from.query<{ body: string }>("select body from jobs where body <> ''")) {
  try {
    const o = JSON.parse(r.body) as { photo?: string; at?: string };
    if (o.photo && o.at && !bookedAt.has(o.photo)) bookedAt.set(o.photo, o.at);
  } catch {
    /* unreadable order body: the photo gets today's folder */
  }
}

async function uploadOnce(path: string, jpg: Buffer) {
  try {
    await storage.upload(path, jpg);
  } catch (e) {
    // Uploaded by an earlier run that stopped before saving the path: same file, keep it.
    if (!/already exists|duplicate/i.test((e as Error).message)) throw e;
  }
}

let uploaded = 0;
for (const id of missing.photos!) {
  const row = await from.one<{ jpg: Uint8Array | null }>("select jpg from photos where id=?", [id]);
  if (!row?.jpg) {
    console.warn(`photos: ${id} has no image bytes in the local database; skipped`);
    continue;
  }
  const jpg = Buffer.from(row.jpg);
  const path = photoPath(id, bookedAt.get(id) ?? now());
  await uploadOnce(path, jpg);
  await to.run(
    "insert into photos(id,path,size) values(?,?,?) on conflict (id) do update set path=excluded.path, size=excluded.size, jpg=null",
    [id, path, jpg.length],
  );
  if (++uploaded % 25 === 0) console.log(`photos: ${uploaded} uploaded …`);
}
// Rows in Supabase that still hold bytes (e.g. from a restore): move them to the bucket too.
for (const r of await to.query<{ id: string }>("select id from photos where jpg is not null")) {
  const row = (await to.one<{ jpg: Uint8Array }>("select jpg from photos where id=?", [r.id]))!;
  const jpg = Buffer.from(row.jpg);
  const path = photoPath(r.id, bookedAt.get(r.id) ?? now());
  await uploadOnce(path, jpg);
  await to.run("update photos set path=?, size=?, jpg=null where id=?", [path, jpg.length, r.id]);
  uploaded++;
}
console.log(`photos: ${uploaded} uploaded to the bucket`);

// 5. Final comparison.
const result = [];
for (const [t] of TABLES) result.push({ table: t, local: await count(from, t), supabase: await count(to, t) });
console.log("\nFinal count (local → Supabase):");
console.table(result.map((r) => ({ ...r, match: r.local === r.supabase ? "yes" : "NO" })));
const left = await newBytesLeft();
console.log(`Photos still holding bytes in Supabase: ${left} (should be 0).`);
const mismatch = result.filter((r) => r.local !== r.supabase);
if (mismatch.length)
  console.log(
    "Some counts differ. Rows that clash with a unique rule (same mobile / item name) are skipped; check them in the dashboard.",
  );
await Promise.all([from.close(), to.close()]);
process.exit(mismatch.length || left ? 1 : 0);
