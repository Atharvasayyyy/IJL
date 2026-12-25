/**
 * Staff accounts: list, add / edit, check a password.
 * Passwords are stored as "salt:scrypt-hash", never in plain text.
 */
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { addColumn, type Db } from "../../shared/database.ts";
import { mobile } from "../../shared/validation.ts";
import { accountInput, type User } from "./users.schema.ts";

export function createUserTables(db: Db) {
  db.exec("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, mobile TEXT UNIQUE, role TEXT, active INTEGER, digest TEXT NOT NULL);");
  // Added for the new design (module permissions). Older databases get the column here.
  addColumn(db, "users", "permissions", "TEXT NOT NULL DEFAULT ''");
}

function hash(pass: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(pass, salt, 64).toString("hex");
}

export function listUsers(db: Db) {
  return db.prepare("select id,name,mobile,role,active,permissions from users").all() as User[];
}

/**
 * Add a user (no id) or edit one. `self` = id of the admin doing it:
 * you cannot deactivate yourself or remove your own Admin role.
 */
export function saveUser(db: Db, raw: unknown, self: string) {
  const x = accountInput.parse(raw);
  if (!x.id && !x.pass) throw Error("Create a password of at least 12 characters");
  if (x.id && x.id === self && (!x.active || x.role !== "Admin"))
    throw Error("Keep your own admin account active");
  const id = x.id || randomUUID();
  if (x.id) {
    const changed = db
      .prepare("update users set name=?,mobile=?,role=?,active=? where id=?")
      .run(x.name, x.mobile, x.role, x.active, id).changes;
    if (!changed) throw Error("Unknown user");
    if (x.pass) db.prepare("update users set digest=? where id=?").run(hash(x.pass), id);
  } else
    db.prepare("insert into users(id,name,mobile,role,active,digest) values(?,?,?,?,?,?)").run(
      id, x.name, x.mobile, x.role, x.active, hash(x.pass),
    );
  if (x.permissions) db.prepare("update users set permissions=? where id=?").run(JSON.stringify(x.permissions), id);
  return id;
}

/** Returns the user id when mobile + password match an active user, else "". */
export function checkPassword(db: Db, phone: unknown, pass: unknown) {
  const u = db.prepare("select id,digest from users where mobile=? and active=1").get(mobile.parse(phone));
  // Hash even when the user does not exist, so the answer takes the same time.
  const digest = String(u?.digest ?? hash("invalid"));
  const actual = hash(z.string().max(160).parse(pass), digest.split(":")[0]);
  return u && timingSafeEqual(Buffer.from(actual), Buffer.from(digest)) ? String(u.id) : "";
}
