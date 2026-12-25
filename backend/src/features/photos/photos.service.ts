/**
 * Design photos.
 *   - With Supabase: the JPEG is a file in a private Storage bucket; the `photos` row keeps its path.
 *   - Local PostgreSQL / PGlite: the JPEG bytes are in the `photos` row (as before).
 * Old rows that still hold bytes keep working everywhere (fallback while moving data).
 * The table itself comes from supabase/migrations (0001 + 0002).
 */
import { randomUUID } from "node:crypto";
import type { Db } from "../../shared/database.ts";
import { now } from "../../shared/time.ts";
import { photoPath, type PhotoStorage } from "./photo.storage.ts";

/** A photo already uploaded to storage, ready to be recorded in the database. */
export type UploadedPhoto = { id: string; path: string; size: number };

/** What booking gets: raw JPEG bytes (stored in the database) or an uploaded file. */
export type PhotoInput = Buffer | UploadedPhoto;

/** Uploads a JPEG to storage BEFORE the database transaction. A failed upload stops the booking. */
export async function uploadPhoto(storage: PhotoStorage, jpg: Buffer, prefix: string): Promise<UploadedPhoto> {
  const id = randomUUID();
  const path = photoPath(id, now(), prefix);
  try {
    await storage.upload(path, jpg);
  } catch (e) {
    console.error("Photo upload failed:", (e as Error).message);
    throw Error("Could not save the photo. Please try again.");
  }
  return { id, path, size: jpg.length };
}

/** Records a photo and returns its id (bytes in the database, or the path of an uploaded file). */
export async function storePhoto(db: Db, photo: PhotoInput) {
  if (Buffer.isBuffer(photo)) {
    const id = randomUUID();
    await db.run("insert into photos(id,jpg,size) values(?,?,?)", [id, photo, photo.length]);
    return id;
  }
  await db.run("insert into photos(id,path,size) values(?,?,?)", [photo.id, photo.path, photo.size]);
  return photo.id;
}

export async function photoExists(db: Db, id: string) {
  return !!(await db.one("select 1 from photos where id=?", [id]));
}

/** The JPEG, or null when the row or the file is missing. */
export async function readPhoto(db: Db, storage: PhotoStorage | null, id: string): Promise<Buffer | null> {
  const row = await db.one<{ jpg: Uint8Array | null; path: string | null }>("select jpg, path from photos where id=?", [id]);
  if (!row) return null;
  if (row.path && storage) return storage.download(row.path);
  if (row.jpg) return Buffer.from(row.jpg);
  if (row.path)
    console.error("Photo " + id + " is in Supabase Storage, but this server runs without it (DATABASE_PROVIDER=local).");
  return null;
}
