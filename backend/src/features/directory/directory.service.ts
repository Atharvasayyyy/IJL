/**
 * Customers, karigars and items (see directory.schema.ts).
 */
import { randomUUID } from "node:crypto";
import type { Db } from "../../shared/database.ts";
import { mobile } from "../../shared/validation.ts";
import { directoryInput, type Person } from "./directory.schema.ts";

export async function createDirectoryTables(db: Db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS directory(id TEXT PRIMARY KEY,kind TEXT,name TEXT,mobile TEXT,company TEXT,city TEXT,active INTEGER);
 CREATE UNIQUE INDEX IF NOT EXISTS directory_phone ON directory(kind,mobile) WHERE mobile<>'';
 CREATE UNIQUE INDEX IF NOT EXISTS directory_sku ON directory(lower(name)) WHERE kind='Item';
 ALTER TABLE directory ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT '';`);
}

export function listDirectory(db: Db) {
  return db.query<Person>("select * from directory order by name");
}

/** Add (no id) or edit a record. Returns its id. */
export async function saveDirectoryEntry(db: Db, raw: unknown) {
  const x = directoryInput.parse(raw),
    id = x.id || randomUUID();
  // Items have no mobile; customers and karigars need a valid one.
  const phone = x.kind === "Item" ? "" : mobile.parse(x.mobile);
  const category = x.kind === "Item" ? x.category : "";
  if (x.id) {
    const changed = await db.run(
      "update directory set name=?,mobile=?,company=?,city=?,category=?,active=? where id=? and kind=?",
      [x.name, phone, x.company, x.city, category, x.active, id, x.kind],
    );
    if (!changed) throw Error("Check the directory entry");
  } else
    await db.run("insert into directory(id,kind,name,mobile,company,city,active,category) values(?,?,?,?,?,?,?,?)", [
      id, x.kind, x.name, phone, x.company, x.city, x.active, category,
    ]);
  return id;
}
