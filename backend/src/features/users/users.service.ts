/**
 * Staff accounts: list, add / edit, check a password.
 * Passwords are stored as "salt:scrypt-hash", never in plain text.
 */
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Db } from "../../shared/database.ts";
import { mobile } from "../../shared/validation.ts";
import { accountInput, type User } from "./users.schema.ts";

export async function createUserTables(db: Db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, mobile TEXT UNIQUE, role TEXT, active INTEGER, digest TEXT NOT NULL);
 ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions TEXT NOT NULL DEFAULT '';`);
}

function hash(pass: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(pass, salt, 64).toString("hex");
}

export function listUsers(db: Db) {
  return db.query<User>("select id,name,mobile,role,active,permissions from users order by name");
}

/**
 * Add a user (no id) or edit one. `self` = id of the admin doing it:
 * you cannot deactivate yourself or remove your own Admin role.
 */
export async function saveUser(db: Db, raw: unknown, self: string) {
  const x = accountInput.parse(raw);
  if (!x.id && !x.pass) throw Error("Create a password of at least 12 characters");
  if (x.id && x.id === self && (!x.active || x.role !== "Admin"))
    throw Error("Keep your own admin account active");
  const id = x.id || randomUUID();
  if (x.id) {
    const changed = await db.run("update users set name=?,mobile=?,role=?,active=? where id=?", [
      x.name, x.mobile, x.role, x.active, id,
    ]);
    if (!changed) throw Error("Unknown user");
    if (x.pass) await db.run("update users set digest=? where id=?", [hash(x.pass), id]);
  } else
    await db.run("insert into users(id,name,mobile,role,active,digest) values(?,?,?,?,?,?)", [
      id, x.name, x.mobile, x.role, x.active, hash(x.pass),
    ]);
  if (x.permissions) await db.run("update users set permissions=? where id=?", [JSON.stringify(x.permissions), id]);
  return id;
}

/** Returns the user id when mobile + password match an active user, else "". */
export async function checkPassword(db: Db, phone: unknown, pass: unknown) {
  const u = await db.one("select id,digest from users where mobile=? and active=1", [mobile.parse(phone)]);
  // Hash even when the user does not exist, so the answer takes the same time.
  const digest = String(u?.digest ?? hash("invalid"));
  const actual = hash(z.string().max(160).parse(pass), digest.split(":")[0]);
  return u && timingSafeEqual(Buffer.from(actual), Buffer.from(digest)) ? String(u.id) : "";
}
