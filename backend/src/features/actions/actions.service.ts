/**
 * Every change goes through one entry point: POST /action/<name>.
 *
 * - The table below says WHICH ROLES may run each action.
 * - Each request carries a `request` id (UUID). If the same id arrives again (the user pressed
 *   Save twice, or the network dropped the reply), the first result is returned instead of
 *   saving twice.
 * - Everything runs in one transaction and is written to the audit log.
 */
import { z } from "zod";
import { atomic, type Db } from "../../shared/database.ts";
import { logAction } from "../audit/audit.service.ts";
import { saveDirectoryEntry } from "../directory/directory.service.ts";
import { addOrderPhoto, bookOrder, moveOrder } from "../orders/orders.service.ts";
import type { PhotoInput } from "../photos/photos.service.ts";
import { saveSettings } from "../settings/settings.service.ts";
import type { Role, User } from "../users/users.schema.ts";
import { saveUser } from "../users/users.service.ts";

type Body = Record<string, unknown>;
type Action = {
  roles: Role[];
  run: (db: Db, user: User, body: Body, jpg: PhotoInput | null) => Promise<string>;
};

export const ACTIONS: Record<string, Action> = {
  "orders.book": { roles: ["Admin", "Counter"], run: (db, u, b, jpg) => bookOrder(db, b, jpg, u.name) },
  "orders.photo": { roles: ["Admin", "Counter"], run: (db, u, b, jpg) => addOrderPhoto(db, b, jpg, u.name) },
  "orders.move": { roles: ["Admin", "Counter", "Workshop"], run: (db, u, b) => moveOrder(db, b, u) },
  "settings.save": {
    roles: ["Admin"],
    run: async (db, _u, b) => {
      await saveSettings(db, b.settings, Number(b.version));
      return "settings";
    },
  },
  "directory.save": { roles: ["Admin"], run: (db, _u, b) => saveDirectoryEntry(db, b) },
  "users.save": { roles: ["Admin"], run: (db, u, b) => saveUser(db, b, u.id) },
};

/** Runs an action and returns its result id (order no, record id …). */
export function runAction(db: Db, u: User, name: string, b: Body, jpg: PhotoInput | null) {
  return atomic(db, async (tx) => {
    const key = z.uuid().parse(b.request);
    const known = await tx.one("select result from requests where id=? and actor=?", [key, u.id]);
    if (known) return String(known.result);
    const action = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : undefined;
    if (!action || !action.roles.includes(u.role)) throw Error("Access denied");
    const id = await action.run(tx, u, b, jpg);
    await logAction(tx, u.id, name, id);
    await tx.run("insert into requests(id,actor,result) values(?,?,?)", [key, u.id, id]);
    return id;
  });
}
