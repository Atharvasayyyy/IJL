/**
 * Design photos, stored as JPEG bytes (bytea) in the database.
 */
import { randomUUID } from "node:crypto";
import type { Db } from "../../shared/database.ts";

export async function createPhotoTables(db: Db) {
  await db.exec("CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, jpg BYTEA NOT NULL);");
}

/** Saves a JPEG and returns its new id. */
export async function storePhoto(db: Db, jpg: Buffer) {
  const id = randomUUID();
  await db.run("insert into photos(id,jpg) values(?,?)", [id, jpg]);
  return id;
}

export async function readPhoto(db: Db, id: string): Promise<Buffer | null> {
  const row = await db.one("select jpg from photos where id=?", [id]);
  return row ? Buffer.from(row.jpg as Uint8Array) : null;
}
