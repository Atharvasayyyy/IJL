/**
 * SQLite database (built into Node: node:sqlite).
 * Each feature creates its own tables (see `createTables` in the feature services).
 */
import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

export function openDatabase(path: string): Db {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;");
  return db;
}

/** Run `fn` in one transaction: everything is saved, or nothing is. */
export function atomic<T>(db: Db, fn: () => T): T {
  db.exec("begin immediate");
  try {
    const x = fn();
    db.exec("commit");
    return x;
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}

/** Add a column to an existing table if it is missing (for databases made by older versions). */
export function addColumn(db: Db, table: string, column: string, type: string) {
  const cols = db.prepare(`pragma table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column))
    db.exec(`alter table ${table} add column ${column} ${type}`);
}
