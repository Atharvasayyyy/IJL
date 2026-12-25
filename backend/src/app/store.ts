/**
 * Store: ONE object that opens the database and gives access to every feature.
 * It contains no logic of its own; each method calls the feature that owns it.
 * Routes, the demo seed, the migration tool and the tests all use it.
 */
import { atomic, openDatabase, type Db } from "../shared/database.ts";
import { now } from "../shared/time.ts";
import { runAction } from "../features/actions/actions.service.ts";
import { createActionTables } from "../features/actions/actions.service.ts";
import { createAuditTables, logAction } from "../features/audit/audit.service.ts";
import { buildDesk } from "../features/desk/desk.service.ts";
import { createDirectoryTables, listDirectory, saveDirectoryEntry } from "../features/directory/directory.service.ts";
import type { Order } from "../features/orders/order.create.ts";
import { bookOrder, createOrderTables, getOrder, listOrders, moveOrder, saveOrder } from "../features/orders/orders.service.ts";
import { createPhotoTables } from "../features/photos/photos.service.ts";
import { createSettingsTables, readSettings, saveSettings } from "../features/settings/settings.service.ts";
import type { User } from "../features/users/users.schema.ts";
import { checkPassword, createUserTables, listUsers, saveUser } from "../features/users/users.service.ts";

export class Store {
  db: Db;

  constructor(path: string) {
    this.db = openDatabase(path);
    createSettingsTables(this.db);
    createUserTables(this.db);
    createDirectoryTables(this.db);
    createPhotoTables(this.db);
    createOrderTables(this.db);
    createActionTables(this.db);
    createAuditTables(this.db);
  }

  atomic<T>(fn: () => T) {
    return atomic(this.db, fn);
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

  // Orders
  list = () => listOrders(this.db);
  get = (no: string) => getOrder(this.db, no);
  save = (o: Order) => saveOrder(this.db, o);
  create = (raw: Record<string, unknown>, jpg: Buffer | null, actor: string, at = now(), source?: string) =>
    bookOrder(this.db, raw, jpg, actor, at, source);
  update = (raw: Record<string, unknown>, user: User) => moveOrder(this.db, raw, user);

  // Actions, audit, desk
  write = (u: User, action: string, b: Record<string, unknown>, jpg: Buffer | null) =>
    runAction(this.db, u, action, b, jpg);
  log = (actor: string, action: string, ref: string) => logAction(this.db, actor, action, ref);
  view = (u: User, demo: boolean) => buildDesk(this.db, u, demo);
}
