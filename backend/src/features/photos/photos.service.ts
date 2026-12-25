/**
 * Design photos, stored as JPEG blobs in the database.
 */
import { randomUUID } from "node:crypto";
import type { Db } from "../../shared/database.ts";

export function createPhotoTables(db: Db) {
  db.exec("CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, jpg BLOB NOT NULL);");
}

/** Saves a JPEG and returns its new id. */
export function storePhoto(db: Db, jpg: Buffer) {
  const id = randomUUID();
  db.prepare("insert into photos values(?,?)").run(id, jpg);
  return id;
}

export function readPhoto(db: Db, id: string): Buffer | null {
  const row = db.prepare("select jpg from photos where id=?").get(id);
  return row ? Buffer.from(row.jpg as Uint8Array) : null;
}
