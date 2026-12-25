/**
 * Read and save the settings document (table `config`, one row).
 * `version` goes up by one on every save; a save with an old version is refused,
 * so two admins cannot overwrite each other.
 */
import type { Db } from "../../shared/database.ts";
import { initialSettings } from "./settings.defaults.ts";
import { settingsSchema } from "./settings.schema.ts";

/** Adds the default settings row when the table is empty (the table comes from the migrations). */
export async function ensureDefaultSettings(db: Db) {
  await db.run("insert into config values(1,?,1) on conflict (id) do nothing", [JSON.stringify(initialSettings())]);
}

export async function readSettings(db: Db) {
  const r = (await db.one("select * from config where id=1"))!;
  return {
    settings: settingsSchema.parse(JSON.parse(String(r.body))),
    version: Number(r.version),
  };
}

export async function saveSettings(db: Db, raw: unknown, version: number) {
  const cfg = settingsSchema.parse(raw);
  const saved = await db.run("update config set body=?,version=version+1 where id=1 and version=?", [
    JSON.stringify(cfg),
    version,
  ]);
  if (!saved) throw Error("Setup changed. Refresh first.");
}
