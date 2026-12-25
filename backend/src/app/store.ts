/**
 * Store: ONE object that holds the database connection and gives access to every feature.
 * It contains no business logic of its own; each method calls the feature that owns it.
 * Routes, the demo seed, the migration tools and the tests all use it.
 *
 *   const store = await Store.open(url, "public", { requireMigrations: true, photos });
 *   await store.atomic(async (tx) => { await tx.savePerson(...); await tx.create(...); });
 *
 * Photos: when a PhotoStorage is given (Supabase), a new JPEG is uploaded BEFORE the database
 * transaction (so the slow upload never holds the write lock), and the file is deleted again if
 * the transaction fails or did not use it.
 */
import { atomic, openDatabase, type Db } from "../shared/database.ts";
import { applyMigrations, MigrationsMissing, pendingMigrations } from "../shared/migrations.ts";
import { now } from "../shared/time.ts";
import type { DatabaseOptions } from "./env.ts";
import { runAction } from "../features/actions/actions.service.ts";
import { logAction } from "../features/audit/audit.service.ts";
import { buildDesk } from "../features/desk/desk.service.ts";
import { listDirectory, saveDirectoryEntry } from "../features/directory/directory.service.ts";
import type { Order } from "../features/orders/order.create.ts";
import { bookOrder, getOrder, listOrders, moveOrder, saveOrder } from "../features/orders/orders.service.ts";
import type { PhotoStorage } from "../features/photos/photo.storage.ts";
import { prefixFor } from "../features/photos/photo.storage.ts";
import { photoExists, readPhoto, uploadPhoto, type PhotoInput } from "../features/photos/photos.service.ts";
import { ensureDefaultSettings, readSettings, saveSettings } from "../features/settings/settings.service.ts";
import type { User } from "../features/users/users.schema.ts";
import { checkPassword, listUsers, saveUser } from "../features/users/users.service.ts";

export type StoreOptions = {
  /** Connection settings (from env.ts). Default: the old behaviour (local PostgreSQL / PGlite). */
  database?: DatabaseOptions;
  /** Supabase: only CHECK that the migrations ran (they are applied with npm run db:migrate). */
  requireMigrations?: boolean;
  /** Where photo files go. null = bytes in the database (local PostgreSQL, PGlite). */
  photos?: PhotoStorage | null;
};

export class Store {
  readonly db: Db;
  /** Photo file storage, or null (bytes in the database). */
  readonly photos: PhotoStorage | null;
  /** Bucket folder for this schema: "" for real data, "demo/" for sample data. */
  readonly prefix: string;
  /** Inside store.atomic(): files uploaded in this transaction (deleted if it fails). */
  private readonly uploads: string[] | null;

  constructor(db: Db, photos: PhotoStorage | null = null, prefix = "", uploads: string[] | null = null) {
    this.db = db;
    this.photos = photos;
    this.prefix = prefix;
    this.uploads = uploads;
  }

  /** Connects to the database, applies (or checks) the migrations and adds the default settings. */
  static async open(url: string, schema: string, opts: StoreOptions = {}) {
    const db = await openDatabase(url, schema, opts.database);
    try {
      if (opts.requireMigrations) {
        const pending = await pendingMigrations(db);
        if (pending.length) throw new MigrationsMissing(schema, pending);
      } else await applyMigrations(db);
      await ensureDefaultSettings(db);
    } catch (e) {
      await db.close().catch(() => {});
      throw e;
    }
    return new Store(db, opts.photos ?? null, prefixFor(schema));
  }

  /** Runs `fn` in one transaction; use the `tx` store it gets for every step. */
  async atomic<T>(fn: (tx: Store) => Promise<T>) {
    const uploads = this.uploads ?? [];
    try {
      return await atomic(this.db, (tx) => fn(new Store(tx, this.photos, this.prefix, uploads)));
    } catch (e) {
      // Nothing was saved: delete the files uploaded for it (only the outermost transaction does this).
      if (!this.uploads) await this.removeQuietly(uploads.splice(0));
      throw e;
    }
  }

  close = () => this.db.close();

  /** Upload first (outside the database transaction), then run `fn` with the uploaded photo. */
  private async withPhoto<T>(jpg: PhotoInput | null, fn: (photo: PhotoInput | null) => Promise<T>): Promise<T> {
    if (!jpg || !Buffer.isBuffer(jpg) || !this.photos) return fn(jpg);
    const photo = await uploadPhoto(this.photos, jpg, this.prefix);
    if (this.uploads) {
      // Inside store.atomic(): the transaction decides (see atomic above).
      this.uploads.push(photo.path);
      return fn(photo);
    }
    let result: T;
    try {
      result = await fn(photo);
    } catch (e) {
      await this.removeQuietly([photo.path]);
      throw e;
    }
    // Saved without using the photo (e.g. the same request sent twice): delete the extra file.
    const used = await photoExists(this.db, photo.id).catch(() => true);
    if (!used) await this.removeQuietly([photo.path]);
    return result;
  }

  private async removeQuietly(paths: string[]) {
    if (!paths.length || !this.photos) return;
    await this.photos.remove(paths).catch((e: Error) => console.error("Could not delete unused photo file(s):", e.message));
  }

  // Settings
  config = () => readSettings(this.db);
  setup = (raw: unknown, version: number) => saveSettings(this.db, raw, version);

  // Users
  users = () => listUsers(this.db);
  account = (raw: unknown, self: string) => saveUser(this.db, raw, self);
  login = (phone: unknown, pass: unknown) => checkPassword(this.db, phone, pass);

  // Customers, karigars, items
  people = () => listDirectory(this.db);
  savePerson = (raw: unknown) => saveDirectoryEntry(this.db, raw);

  // Orders and photos
  list = () => listOrders(this.db);
  get = (no: string) => getOrder(this.db, no);
  save = (o: Order) => saveOrder(this.db, o);
  create = (raw: Record<string, unknown>, jpg: PhotoInput | null, actor: string, at = now(), source?: string) =>
    this.withPhoto(jpg, (photo) => bookOrder(this.db, raw, photo, actor, at, source));
  update = (raw: Record<string, unknown>, user: User) => moveOrder(this.db, raw, user);
  photo = (id: string) => readPhoto(this.db, this.photos, id);

  // Actions, audit, desk
  write = (u: User, action: string, b: Record<string, unknown>, jpg: PhotoInput | null) =>
    this.withPhoto(jpg, (photo) => runAction(this.db, u, action, b, photo));
  log = (actor: string, action: string, ref: string) => logAction(this.db, actor, action, ref);
  view = (u: User, demo: boolean) => buildDesk(this.db, u, demo);
}
