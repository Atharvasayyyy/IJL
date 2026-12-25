/**
 * npm run check:supabase
 * Health check of the Supabase setup. Prints OK / FAIL per check; never prints keys or passwords.
 *   1. .env values           2. database connection     3. migrations (public + demo)
 *   4. Row Level Security    5. bucket exists, private   6. upload → read → delete a tiny JPEG
 *   7. photo files in the bucket that no order uses (information only)
 */
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { exitWithProblems, readSupabaseDatabase, readSupabaseSettings, type Problem } from "../src/app/env.ts";
import { openDatabase, type Db } from "../src/shared/database.ts";
import { dbErrorHint } from "../src/shared/db-errors.ts";
import { pendingMigrations } from "../src/shared/migrations.ts";
import { prefixFor, supabaseStorage } from "../src/features/photos/photo.storage.ts";

const problems: Problem[] = [];
const target = readSupabaseDatabase(problems);
const s = readSupabaseSettings(problems);
if (problems.length) exitWithProblems(problems, "check:supabase: backend/.env needs attention");
console.log("OK   .env values present (DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET)");

let failed = 0;
const ok = (msg: string) => console.log("OK   " + msg);
const bad = (msg: string) => {
  failed++;
  console.log("FAIL " + msg);
};
const errText = (e: unknown) => (e as Error).message;

// 2–4: database
const dbs: Record<string, Db> = {};
try {
  dbs.public = await openDatabase(target.url, "public", target.options);
  const v = await dbs.public.one<{ v: string }>("select current_setting('server_version') as v");
  ok(`database connection (PostgreSQL ${v?.v}, SSL ${target.options.ssl ? "on" : "off"})`);
  dbs.demo = await openDatabase(target.url, "demo", target.options);
} catch (e) {
  bad("database connection: " + errText(e));
  const hint = dbErrorHint(e, "supabase");
  if (hint) console.log("     " + hint);
}

for (const [schema, db] of Object.entries(dbs)) {
  try {
    const pending = await pendingMigrations(db);
    if (pending.length) bad(`migrations in "${schema}": missing ${pending.join(", ")} → run npm run db:migrate`);
    else ok(`migrations in "${schema}": all applied`);
    const rows = await db.query<{ t: string; rls: boolean }>(
      "select c.relname as t, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname=? and c.relkind='r'",
      [schema],
    );
    const off = rows.filter((r) => !r.rls).map((r) => r.t);
    if (!rows.length) bad(`Row Level Security in "${schema}": no tables yet`);
    else if (off.length) bad(`Row Level Security in "${schema}": OFF on ${off.join(", ")} → run npm run db:migrate`);
    else ok(`Row Level Security in "${schema}": on for all ${rows.length} tables (no public access)`);
  } catch (e) {
    bad(`schema "${schema}": ` + errText(e));
  }
}

// 5: bucket
const client = createClient(s.url, s.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
let bucketOk = false;
try {
  const { data, error } = await client.storage.getBucket(s.bucket);
  if (error || !data) bad(`bucket "${s.bucket}": ${error?.message ?? "not found"} → run npm run storage:setup`);
  else if (data.public) bad(`bucket "${s.bucket}" is PUBLIC → run npm run storage:setup to make it private`);
  else {
    bucketOk = true;
    ok(`bucket "${s.bucket}" exists and is private (limit ${data.file_size_limit ? Math.round(Number(data.file_size_limit) / 1048576) + " MB" : "none"})`);
  }
} catch (e) {
  bad(`bucket "${s.bucket}": ` + errText(e));
}

// 6: upload → read → delete
if (bucketOk) {
  const storage = supabaseStorage(s);
  const path = `healthcheck/${randomUUID()}.jpg`;
  try {
    const jpg = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#c9a227" } }).jpeg().toBuffer();
    await storage.upload(path, jpg);
    ok("upload a test JPEG");
    const back = await storage.download(path);
    if (back && back.equals(jpg)) ok("read it back (same bytes)");
    else bad("read it back: " + (back ? "bytes differ" : "file not found"));
    // A private bucket must not serve files through the public URL.
    const pub = await fetch(`${s.url}/storage/v1/object/public/${s.bucket}/${path}`);
    if (pub.ok) bad("the file is readable WITHOUT a key → make the bucket private (npm run storage:setup)");
    else ok("not readable without the key (public link refused)");
    await storage.remove([path]);
    // Listing is not cached (a download right after a delete can still come from Supabase's cache).
    if ((await storage.list("healthcheck")).includes(path)) bad("delete the test file: still there");
    else ok("delete the test file");
  } catch (e) {
    bad("storage round trip: " + errText(e));
    await storage.remove([path]).catch(() => {});
  }

  // 7: unused files (information only)
  try {
    for (const [schema, db] of Object.entries(dbs)) {
      const prefix = prefixFor(schema);
      const files = (await storage.list(prefix + "orders")).filter((f) => f.endsWith(".jpg"));
      const used = new Set(
        (await db.query<{ path: string }>("select path from photos where path is not null")).map((r) => r.path),
      );
      const orphans = files.filter((f) => !used.has(f));
      console.log(`INFO ${schema}: ${files.length} photo file(s) in the bucket, ${orphans.length} not used by any order`);
    }
  } catch (e) {
    console.log("INFO could not count photo files: " + errText(e));
  }
}

for (const db of Object.values(dbs)) await db.close().catch(() => {});
console.log(failed ? `\n${failed} check(s) FAILED.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
