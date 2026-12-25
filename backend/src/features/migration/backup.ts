/**
 * Backup and restore of all workshop data as ONE JSON file.
 * (PostgreSQL's own tool works too: pg_dump -U postgres ijpl_crm > backup.sql)
 *
 * Photos are stored as base64 inside the file (photos in Supabase Storage are downloaded into it,
 * so the backup is complete on its own). Restore only works into an EMPTY schema, so it can never
 * overwrite live data; restored photos are kept as bytes in the database (GET /photo serves them).
 */
import type { Store } from "../../app/store.ts";
import type { Row } from "../../shared/database.ts";

/** Tables in the order they are restored. */
const TABLES = ["config", "users", "directory", "photos", "jobs", "requests", "audit"] as const;
const ORDER_BY: Record<(typeof TABLES)[number], string> = {
  config: "id", users: "id", directory: "id", photos: "id", jobs: "seq", requests: "id", audit: "id",
};

export type Backup = { format: "ijpl-crm-backup-1"; at: string; tables: Record<string, Row[]> };

export async function exportData(store: Store): Promise<Backup> {
  const tables: Record<string, Row[]> = {};
  for (const t of TABLES) {
    const rows = await store.db.query(`select * from ${t} order by ${ORDER_BY[t]}`);
    if (t === "photos")
      for (const r of rows)
        if (r.path && !r.jpg) {
          r.jpg = await store.photo(String(r.id));
          if (!r.jpg) throw Error("Photo file missing in storage: " + String(r.path));
          r.path = null;
        }
    tables[t] = rows.map((r) => {
      const out: Row = {};
      for (const [k, v] of Object.entries(r))
        out[k] = Buffer.isBuffer(v) || v instanceof Uint8Array ? { base64: Buffer.from(v).toString("base64") } : v;
      return out;
    });
  }
  return { format: "ijpl-crm-backup-1", at: new Date().toISOString(), tables };
}

export async function importData(store: Store, data: Backup) {
  if (data?.format !== "ijpl-crm-backup-1") throw Error("Not an IJPL CRM backup file");
  return store.atomic(async (tx) => {
    const orders = await tx.db.one<{ n: number }>("select count(*)::int as n from jobs");
    const users = await tx.db.one<{ n: number }>("select count(*)::int as n from users");
    if (orders!.n || users!.n) throw Error("Restore needs an empty database schema");
    await tx.db.run("delete from config");
    const counts: Record<string, number> = {};
    for (const t of TABLES) {
      const rows = data.tables[t] ?? [];
      for (const r of rows) {
        const cols = Object.keys(r);
        const values = cols.map((c) => {
          const v = r[c] as { base64?: string } | unknown;
          return v && typeof v === "object" && "base64" in (v as object) ? Buffer.from((v as { base64: string }).base64, "base64") : v;
        });
        await tx.db.run(
          `insert into ${t}(${cols.map((c) => `"${c}"`).join(",")}) values(${cols.map(() => "?").join(",")})`,
          values,
        );
      }
      counts[t] = rows.length;
    }
    // Continue numbering after the restored orders (JW…) and audit entries.
    for (const [t, col] of [["jobs", "seq"], ["audit", "id"]] as const)
      await tx.db.query(
        `select setval(pg_get_serial_sequence('${t}','${col}'), coalesce((select max(${col}) from ${t}), 0) + 1, false)`,
      );
    return counts;
  });
}
