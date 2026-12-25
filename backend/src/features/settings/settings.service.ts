/**
 * Read and save the settings document (table `config`, one row).
 * `version` goes up by one on every save; a save with an old version is refused,
 * so two admins cannot overwrite each other.
 */
import type { Db } from "../../shared/database.ts";
import { initialSettings } from "./settings.defaults.ts";
import { settingsSchema } from "./settings.schema.ts";

export function createSettingsTables(db: Db) {
  db.exec("CREATE TABLE IF NOT EXISTS config (id INTEGER PRIMARY KEY, body TEXT NOT NULL, version INTEGER NOT NULL);");
  db.prepare("insert or ignore into config values(1,?,1)").run(JSON.stringify(initialSettings()));
}

export function readSettings(db: Db) {
  const r = db.prepare("select * from config").get()!;
  return {
    settings: settingsSchema.parse(JSON.parse(String(r.body))),
    version: Number(r.version),
  };
}

export function saveSettings(db: Db, raw: unknown, version: number) {
  const cfg = settingsSchema.parse(raw);
  const saved = db
    .prepare("update config set body=?,version=version+1 where version=?")
    .run(JSON.stringify(cfg), version).changes;
  if (!saved) throw Error("Setup changed. Refresh first.");
}
