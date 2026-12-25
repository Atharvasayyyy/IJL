/**
 * Where photo FILES live when they are not in the database.
 *
 *   supabaseStorage(...)  a private Supabase Storage bucket, reached with the service_role key
 *                         (backend only; the browser never sees the key or the bucket)
 *   memoryStorage()       a Map in memory, for tests (no Supabase calls)
 *
 * The database keeps only the path: orders/<YYYY>/<MM>/<photoId>.jpg
 * (sample data from `npm run dev` goes under demo/orders/… so it never mixes with real photos).
 */
import { createClient } from "@supabase/supabase-js";
import type { SupabaseSettings } from "../../app/env.ts";

export interface PhotoStorage {
  /** Saves a JPEG. Throws when the upload fails. */
  upload(path: string, jpg: Buffer): Promise<void>;
  /** The file, or null when it does not exist. */
  download(path: string): Promise<Buffer | null>;
  /** Deletes files (missing files are ignored). */
  remove(paths: string[]): Promise<void>;
  /** All file paths under a folder (recursive). */
  list(prefix: string): Promise<string[]>;
}

/** Bucket path for a new photo, e.g. "orders/2026/12/<id>.jpg". `at` is an IST stamp "YYYY-MM-DDTHH:mm". */
export function photoPath(id: string, at: string, prefix = "") {
  return `${prefix}orders/${at.slice(0, 4)}/${at.slice(5, 7)}/${id}.jpg`;
}

/** Folder prefix for a database schema: real data at the top, sample data under "demo/". */
export const prefixFor = (schema: string) => (schema === "public" ? "" : schema + "/");

const notFound = (e: unknown) => {
  const err = e as { status?: number; statusCode?: string | number; message?: string; originalError?: { status?: number } };
  const status = Number(err.status ?? err.statusCode ?? err.originalError?.status ?? 0);
  return status === 404 || status === 400 || /not.?found/i.test(err.message ?? "");
};

export function supabaseStorage(s: SupabaseSettings): PhotoStorage {
  const client = createClient(s.url, s.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const bucket = () => client.storage.from(s.bucket);
  return {
    async upload(path, jpg) {
      const { error } = await bucket().upload(path, jpg, { contentType: "image/jpeg", upsert: false, cacheControl: "3600" });
      if (error) throw Object.assign(Error("Storage upload failed: " + error.message), { cause: error });
    },
    async download(path) {
      const { data, error } = await bucket().download(path);
      if (error) {
        if (notFound(error)) return null;
        throw Object.assign(Error("Storage download failed: " + error.message), { cause: error });
      }
      return Buffer.from(await data.arrayBuffer());
    },
    async remove(paths) {
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await bucket().remove(paths.slice(i, i + 100));
        if (error) throw Object.assign(Error("Storage delete failed: " + error.message), { cause: error });
      }
    },
    async list(prefix) {
      const files: string[] = [];
      const walk = async (folder: string) => {
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await bucket().list(folder, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
          if (error) throw Object.assign(Error("Storage list failed: " + error.message), { cause: error });
          for (const f of data) {
            const full = folder ? folder + "/" + f.name : f.name;
            // Folders have no id; files do.
            if (f.id) files.push(full);
            else await walk(full);
          }
          if (data.length < 1000) break;
        }
      };
      await walk(prefix.replace(/\/+$/, ""));
      return files;
    },
  };
}

/** In-memory storage for tests. `fail` makes the next upload fail (to test error handling). */
export function memoryStorage() {
  const files = new Map<string, Buffer>();
  const state = { failNextUpload: false };
  const storage: PhotoStorage & { files: Map<string, Buffer>; state: typeof state } = {
    files,
    state,
    async upload(path, jpg) {
      if (state.failNextUpload) {
        state.failNextUpload = false;
        throw Error("Storage upload failed: test");
      }
      if (files.has(path)) throw Error("Storage upload failed: The resource already exists");
      files.set(path, Buffer.from(jpg));
    },
    async download(path) {
      return files.get(path) ?? null;
    },
    async remove(paths) {
      for (const p of paths) files.delete(p);
    },
    async list(prefix) {
      return [...files.keys()].filter((k) => k.startsWith(prefix));
    },
  };
  return storage;
}
