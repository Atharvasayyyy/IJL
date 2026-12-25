/**
 * npm run db:migrate
 * Applies the SQL files in supabase/migrations (in name order, each once) to the database chosen in
 * backend/.env, for BOTH schemas: "public" (real data) and "demo" (sample data for npm run dev).
 * Which files ran is recorded in <schema>.schema_migrations. Safe to run again.
 *
 *   npm run db:migrate -- public     only the real-data schema
 */
import { config } from "../src/app/config.ts";
import { connectionHint } from "../src/app/open-store.ts";
import { openDatabase } from "../src/shared/database.ts";
import { applyMigrations, migrationFiles } from "../src/shared/migrations.ts";

const only = process.argv[2];
const schemas = only ? [only] : ["public", "demo"];
const where = config.provider === "supabase" ? "Supabase" : config.provider === "local" ? "local PostgreSQL" : "PGlite";
console.log(`Migrating ${where}: ${migrationFiles().length} migration file(s), schemas ${schemas.join(", ")}`);

try {
  for (const schema of schemas) {
    const db = await openDatabase(config.databaseUrl, schema, config.database);
    try {
      const applied = await applyMigrations(db);
      console.log(`  ${schema}: ` + (applied.length ? "applied " + applied.join(", ") : "already up to date"));
    } finally {
      await db.close();
    }
  }
  console.log("Done.");
} catch (e) {
  console.error("Migration failed: " + (e as Error).message);
  const hint = connectionHint(e);
  if (hint) console.error(hint);
  process.exit(1);
}
