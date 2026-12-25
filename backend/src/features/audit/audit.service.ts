/**
 * Audit log: who did what, and when. Admins see the latest 50 entries.
 */
import type { Db } from "../../shared/database.ts";
import { now } from "../../shared/time.ts";

export function createAuditTables(db: Db) {
  db.exec("CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, actor TEXT, action TEXT, ref TEXT);");
}

export function logAction(db: Db, actor: string, action: string, ref: string) {
  db.prepare("insert into audit(at,actor,action,ref) values(?,?,?,?)").run(now(), actor, action, ref);
}

export function recentAudit(db: Db) {
  return db
    .prepare(
      "select audit.at,users.name,audit.action,audit.ref from audit left join users on users.id=audit.actor order by audit.id desc limit 50",
    )
    .all();
}
