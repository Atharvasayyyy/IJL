/**
 * Staff accounts: list, add / edit, check a password.
 * Passwords are stored as "salt:scrypt-hash", never in plain text.
 */
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Db } from "../../shared/database.ts";
import { mobile } from "../../shared/validation.ts";
import { accountInput, type Role, type User } from "./users.schema.ts";

function hash(pass: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(pass, salt, 64).toString("hex");
}

export function listUsers(db: Db) {
  return db.query<User>('select id,name,mobile,staff_id as "staffId",role,active,permissions from users order by name');
}

const PREFIX: Record<Role, string> = { Admin: "ADM", Counter: "CNT", Workshop: "WRK", Viewer: "VWR" };

/** Next free Staff ID for a role: ADM01, ADM02… */
async function nextStaffId(db: Db, role: Role) {
  const used = await db.query<{ s: string }>("select staff_id as s from users where staff_id like ?", [PREFIX[role] + "%"]);
  const top = Math.max(0, ...used.map((r) => Number(r.s.slice(3)) || 0));
  return PREFIX[role] + String(top + 1).padStart(2, "0");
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
  if (x.staffId) {
    const clash = await db.one<{ name: string }>("select name from users where staff_id=? and id<>?", [x.staffId, id]);
    if (clash) throw Error(`Staff ID ${x.staffId} already belongs to ${clash.name}`);
  }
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
  // Keep the current Staff ID when none is sent; give one to a user who has none yet.
  if (x.staffId) await db.run("update users set staff_id=? where id=?", [x.staffId, id]);
  else if (!(await db.one("select 1 from users where id=? and staff_id<>''", [id])))
    await db.run("update users set staff_id=? where id=?", [await nextStaffId(db, x.role), id]);
  if (x.permissions) await db.run("update users set permissions=? where id=?", [JSON.stringify(x.permissions), id]);
  return id;
}

/** What the login box holds: a mobile number (10 digits) or a Staff ID (in capitals). */
export function loginName(raw: unknown) {
  const text = z.string().trim().max(40).parse(raw ?? "");
  const m = mobile.safeParse(text);
  return m.success ? { mobile: m.data } : { staffId: text.toUpperCase() };
}

/** Returns the user id when the mobile or Staff ID + password match an active user, else "". */
export async function checkPassword(db: Db, login: unknown, pass: unknown) {
  const who = loginName(login);
  const u = "mobile" in who
    ? await db.one("select id,digest from users where mobile=? and active=1", [who.mobile])
    : await db.one("select id,digest from users where staff_id=? and staff_id<>'' and active=1", [who.staffId]);
  // Hash even when the user does not exist, so the answer takes the same time.
  const digest = String(u?.digest ?? hash("invalid"));
  const actual = hash(z.string().max(160).parse(pass), digest.split(":")[0]);
  return u && timingSafeEqual(Buffer.from(actual), Buffer.from(digest)) ? String(u.id) : "";
}
