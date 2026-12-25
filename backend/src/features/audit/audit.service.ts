/**
 * Audit log: who did what, and when. Admins see the latest 50 entries.
 */
import type { Db } from "../../shared/database.ts";
import { now } from "../../shared/time.ts";

export async function logAction(db: Db, actor: string, action: string, ref: string) {
  await db.run("insert into audit(at,actor,action,ref) values(?,?,?,?)", [now(), actor, action, ref]);
}

export function recentAudit(db: Db) {
  return db.query(
    "select audit.at,users.name,audit.action,audit.ref from audit left join users on users.id=audit.actor order by audit.id desc limit 50",
  );
}
