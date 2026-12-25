/**
 * Opens the Store the way backend/.env says (used by the server and the maintenance tools):
 *   supabase → Supabase Postgres, migrations must already be applied, photos in the Storage bucket
 *   local    → local PostgreSQL, migrations applied automatically, photos in the database
 *   pglite   → in-process Postgres (offline / tests), like local
 */
import { config } from "./config.ts";
import { Store } from "./store.ts";
import { supabaseStorage } from "../features/photos/photo.storage.ts";
import { dbErrorHint } from "../shared/db-errors.ts";

export function openStore(schema = config.schema) {
  return Store.open(config.databaseUrl, schema, {
    database: config.database,
    requireMigrations: config.provider === "supabase",
    photos: config.supabase ? supabaseStorage(config.supabase) : null,
  });
}

/** Friendly hint for a connection error (never includes the connection string). */
export const connectionHint = (e: unknown) => dbErrorHint(e, config.provider);
