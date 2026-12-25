/**
 * Maintenance commands. They use DATABASE_URL from backend/.env and the "public" schema
 * (set DB_SCHEMA=demo to work on the sample data instead).
 *
 *   npm run maintenance -- backup  <new-file.json>          all data (with photos) to one file
 *   npm run maintenance -- restore <file.json>              into an EMPTY schema only
 *   npm run maintenance -- check   <orders.json>            preview an order import, prints a digest
 *   npm run maintenance -- apply   <orders.json> <digest>   import after checking
 *   npm run maintenance -- reset-demo                       deletes the "demo" schema (sample data)
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { config } from "../../app/config.ts";
import { openStore } from "../../app/open-store.ts";
import { openDatabase } from "../../shared/database.ts";
import { applyMigrations } from "../../shared/migrations.ts";
import { prefixFor, supabaseStorage } from "../photos/photo.storage.ts";
import { exportData, importData } from "./backup.ts";
import { transfer } from "./transfer.ts";

const [command, file, confirm] = process.argv.slice(2);

if (command === "reset-demo") {
  // Only the sample schema; real data ("public") is never touched here.
  const db = await openDatabase(config.databaseUrl, "demo", config.database);
  await db.exec('drop schema if exists "demo" cascade');
  await db.close();
  if (config.supabase) {
    // Sample photos live under demo/ in the bucket.
    const storage = supabaseStorage(config.supabase);
    const files = await storage.list(prefixFor("demo"));
    await storage.remove(files);
    console.log(`Deleted ${files.length} sample photo file(s) from the bucket.`);
    // Supabase tables come from the migrations: put the empty demo tables back.
    const fresh = await openDatabase(config.databaseUrl, "demo", config.database);
    await applyMigrations(fresh);
    await fresh.close();
  }
  console.log('Sample data deleted. The next "npm run dev" adds it again.');
  process.exit(0);
}

if (!file) throw Error("Use: backup <file.json> | restore <file.json> | check <orders.json> | apply <orders.json> <digest> | reset-demo");
const store = await openStore();
try {
  if (command === "backup") {
    if (existsSync(file)) throw Error("Choose a new file name (it will not be overwritten)");
    const data = await exportData(store);
    writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
    console.log("Backup saved to " + file, Object.fromEntries(Object.entries(data.tables).map(([t, r]) => [t, r.length])));
  } else if (command === "restore") {
    const counts = await importData(store, JSON.parse(readFileSync(file, "utf8")));
    console.log("Restored into schema \"" + config.schema + "\"", counts);
  } else if (command === "check" || command === "apply") {
    const input = readFileSync(file);
    const digest = createHash("sha256")
      .update(input)
      .update(JSON.stringify(await store.config()))
      .digest("hex");
    if (command === "apply" && confirm !== digest) throw Error("Run check and review the matching digest first");
    const result = await transfer(store, JSON.parse(input.toString("utf8")), command === "apply");
    console.log(JSON.stringify({ ...result, digest }, null, 2));
  } else throw Error("Use backup, restore, check, apply or reset-demo");
} finally {
  await store.close();
}
