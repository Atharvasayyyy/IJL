/**
 * Maintenance commands for the REAL database (data/workshop.sqlite):
 *   npm run maintenance -- backup <new-file.sqlite>
 *   npm run maintenance -- check  <orders.json>            preview an import, prints a digest
 *   npm run maintenance -- apply  <orders.json> <digest>   import after checking
 */
import { readFileSync, existsSync } from "node:fs";
import { backup, DatabaseSync } from "node:sqlite";
import { Store } from "../../app/store.ts";
import { transfer } from "./transfer.ts";
import { createHash } from "node:crypto";
process.umask(0o077);
const [command, file, confirm] = process.argv.slice(2),
  path = "data/workshop.sqlite";
if (!file || !existsSync(path))
  throw Error("Run against an initialized workshop and supply a file");
if (command === "backup") {
  if (existsSync(file)) throw Error("Choose a new destination");
  const db = new DatabaseSync(path, { readOnly: true });
  await backup(db, file);
  db.close();
  const snap = new DatabaseSync(file, { readOnly: true });
  if (snap.prepare("pragma integrity_check").get()?.integrity_check !== "ok")
    throw Error("Backup check failed");
  console.log(
    "Integrity checked",
    snap.prepare("select count(*) as orders from jobs").get(),
  );
  snap.close();
} else if (command === "check" || command === "apply") {
  const db = new Store(path);
  const input = readFileSync(file);
  const digest = createHash("sha256")
    .update(input)
    .update(JSON.stringify(db.config()))
    .digest("hex");
  if (command === "apply" && confirm !== digest)
    throw Error("Run check and review the matching digest first");
  const result = await transfer(
    db,
    JSON.parse(input.toString("utf8")),
    command === "apply",
  );
  console.log(JSON.stringify({ ...result, digest }, null, 2));
  db.db.close();
} else throw Error("Use backup, check or apply");
