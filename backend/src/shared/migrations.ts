/**
 * SQL migrations: the files in backend/supabase/migrations, run in name order, once each.
 * Which files already ran is recorded in the table `schema_migrations` of each schema.
 *
 *   npm run db:migrate        → applies them to the "public" and "demo" schemas (Supabase or local)
 *   PGlite / local PostgreSQL → applied automatically when the server starts (as before)
 *   Supabase                  → the server only CHECKS, and asks you to run npm run db:migrate
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Db } from "./database.ts";

const DIR = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));

export type Migration = { name: string; sql: string };

export function migrationFiles(): Migration[] {
  return readdirSync(DIR)
    .filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f))
    .sort()
    .map((name) => ({ name, sql: readFileSync(DIR + name, "utf8") }));
}

/** Names of the migration files not yet applied in this schema (all of them on an empty schema). */
export async function pendingMigrations(db: Db): Promise<string[]> {
  const exists = await db.one<{ t: string | null }>("select to_regclass('schema_migrations')::text as t");
  const done = exists?.t
    ? new Set((await db.query<{ name: string }>("select name from schema_migrations")).map((r) => r.name))
    : new Set<string>();
  return migrationFiles()
    .map((m) => m.name)
    .filter((n) => !done.has(n));
}

/** Applies every pending migration, each in its own transaction. Returns the names applied. */
export async function applyMigrations(db: Db): Promise<string[]> {
  await db.exec(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now());",
  );
  const applied: string[] = [];
  for (const m of migrationFiles()) {
    const ran = await db.transaction(async (tx) => {
      if (await tx.one("select 1 from schema_migrations where name=?", [m.name])) return false;
      await tx.exec(m.sql);
      await tx.run("insert into schema_migrations(name) values(?)", [m.name]);
      return true;
    });
    if (ran) applied.push(m.name);
  }
  return applied;
}

/** Thrown when Supabase tables are missing; the message says what to run. */
export class MigrationsMissing extends Error {
  constructor(schema: string, pending: string[]) {
    super(
      `The database schema "${schema}" is missing ${pending.length} migration(s): ${pending.join(", ")}. ` +
        "Run: npm run db:migrate",
    );
  }
}
