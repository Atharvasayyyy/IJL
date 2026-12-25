/**
 * Store: ONE object that holds the database connection and gives access to every feature.
 * It contains no logic of its own; each method calls the feature that owns it.
 * Routes, the demo seed, the migration tool and the tests all use it.
 *
 *   const store = await Store.open(process.env.DATABASE_URL, "public");
 *   await store.atomic(async (tx) => { await tx.savePerson(...); await tx.create(...); });
 */
import { atomic, openDatabase, type Db } from "../shared/database.ts";
import { now } from "../shared/time.ts";
import { createActionTables, runAction } from "../features/actions/actions.service.ts";
import { createAuditTables, logAction } from "../features/audit/audit.service.ts";
import { buildDesk } from "../features/desk/desk.service.ts";
import { createDirectoryTables, listDirectory, saveDirectoryEntry } from "../features/directory/directory.service.ts";
import type { Order } from "../features/orders/order.create.ts";
import { bookOrder, createOrderTables, getOrder, listOrders, moveOrder, saveOrder } from "../features/orders/orders.service.ts";
import { createPhotoTables, readPhoto } from "../features/photos/photos.service.ts";
import { createSettingsTables, readSettings, saveSettings } from "../features/settings/settings.service.ts";
import type { User } from "../features/users/users.schema.ts";
import { checkPassword, createUserTables, listUsers, saveUser } from "../features/users/users.service.ts";

export class Store {
  readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }

  /** Connects to the database and creates any missing tables. */
  static async open(url: string, schema: string) {
    const db = await openDatabase(url, schema);
    await createSettingsTables(db);
    await createUserTables(db);
    await createDirectoryTables(db);
    await createPhotoTables(db);
    await createOrderTables(db);
    await createActionTables(db);
    await createAuditTables(db);
    return new Store(db);
  }

  /** Runs `fn` in one transaction; use the `tx` store it gets for every step. */
  atomic<T>(fn: (tx: Store) => Promise<T>) {
    return atomic(this.db, (tx) => fn(new Store(tx)));
  }

  close = () => this.db.close();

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
  create = (raw: Record<string, unknown>, jpg: Buffer | null, actor: string, at = now(), source?: string) =>
    bookOrder(this.db, raw, jpg, actor, at, source);
  update = (raw: Record<string, unknown>, user: User) => moveOrder(this.db, raw, user);
  photo = (id: string) => readPhoto(this.db, id);

  // Actions, audit, desk
  write = (u: User, action: string, b: Record<string, unknown>, jpg: Buffer | null) =>
    runAction(this.db, u, action, b, jpg);
  log = (actor: string, action: string, ref: string) => logAction(this.db, actor, action, ref);
  view = (u: User, demo: boolean) => buildDesk(this.db, u, demo);
}
