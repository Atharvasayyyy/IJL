/**
 * Customers, karigars and items (see directory.schema.ts).
 */
import { randomUUID } from "node:crypto";
import { addColumn, type Db } from "../../shared/database.ts";
import { mobile } from "../../shared/validation.ts";
import { directoryInput, type Person } from "./directory.schema.ts";

export function createDirectoryTables(db: Db) {
  db.exec(`CREATE TABLE IF NOT EXISTS directory(id TEXT PRIMARY KEY,kind TEXT,name TEXT,mobile TEXT,company TEXT,city TEXT,active INTEGER);
 CREATE UNIQUE INDEX IF NOT EXISTS phone ON directory(kind,mobile) WHERE mobile!='';
 CREATE UNIQUE INDEX IF NOT EXISTS sku ON directory(lower(name)) WHERE kind='Item';`);
  // Added for the new design (item category). Older databases get the column here.
  addColumn(db, "directory", "category", "TEXT NOT NULL DEFAULT ''");
}

export function listDirectory(db: Db) {
  return db.prepare("select * from directory order by name").all() as Person[];
}

/** Add (no id) or edit a record. Returns its id. */
export function saveDirectoryEntry(db: Db, raw: unknown) {
  const x = directoryInput.parse(raw),
    id = x.id || randomUUID();
  // Items have no mobile; customers and karigars need a valid one.
  const phone = x.kind === "Item" ? "" : mobile.parse(x.mobile);
  const category = x.kind === "Item" ? x.category : "";
  if (x.id) {
    const changed = db
      .prepare("update directory set name=?,mobile=?,company=?,city=?,category=?,active=? where id=? and kind=?")
      .run(x.name, phone, x.company, x.city, category, x.active, id, x.kind).changes;
    if (!changed) throw Error("Check the directory entry");
  } else
    db.prepare("insert into directory(id,kind,name,mobile,company,city,active,category) values(?,?,?,?,?,?,?,?)")
      .run(id, x.kind, x.name, phone, x.company, x.city, x.active, category);
  return id;
}
