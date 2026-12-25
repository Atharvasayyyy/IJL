/**
 * Database connection (through the `pg` driver), chosen in backend/.env (see app/env.ts):
 *
 *   Supabase           Postgres hosted by Supabase, reached through its SESSION pooler (port 5432), with SSL.
 *   local PostgreSQL   postgresql://postgres:PASSWORD@localhost:5432/ijpl_crm (rollback path). The database
 *                      is created automatically when it does not exist yet.
 *   pglite:memory / pglite:./dir   PGlite, a Postgres that runs inside Node (tests / offline only)
 *
 * Why the SESSION pooler and not the transaction pooler (port 6543): every connection here keeps
 * its own `search_path` (the schema), and each write runs as one transaction that holds an advisory
 * lock. The transaction pooler may give the next statement to a different server connection, which
 * would lose the schema setting and break those guarantees. The session pooler keeps one server
 * connection per client connection, like a normal Postgres.
 *
 * All tables live in one Postgres schema: "public" for real data, "demo" for the sample data,
 * so `npm run dev` never touches the real orders. Tables come from supabase/migrations (shared/migrations.ts).
 * SQL is written with `?` placeholders; they are turned into Postgres `$1, $2 …` here.
 */
import { mkdirSync } from "node:fs";
import pg from "pg";
import type { DatabaseOptions } from "../app/env.ts";

export type Row = Record<string, unknown>;

/** What every feature service uses to talk to the database. */
export interface Db {
  /** All rows */
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  /** First row, or undefined */
  one<T = Row>(sql: string, params?: unknown[]): Promise<T | undefined>;
  /** Number of rows changed */
  run(sql: string, params?: unknown[]): Promise<number>;
  /** Several statements without parameters (table setup) */
  exec(sql: string): Promise<void>;
  /** Runs `fn` in one transaction: everything is saved, or nothing is. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

type Result = { rows: Row[]; rowCount: number };
type Runner = (text: string, values: unknown[]) => Promise<Result>;

/** "a=? and b=?" → "a=$1 and b=$2" (our SQL never has "?" inside quotes). */
const placeholders = (sql: string) => {
  let i = 0;
  return sql.replace(/\?/g, () => "$" + ++i);
};

function wrap(run: Runner, exec: (sql: string) => Promise<void>, transaction: Db["transaction"], close: () => Promise<void>): Db {
  return {
    query: async <T>(sql: string, params: unknown[] = []) => (await run(placeholders(sql), params)).rows as T[],
    one: async <T>(sql: string, params: unknown[] = []) => (await run(placeholders(sql), params)).rows[0] as T | undefined,
    run: async (sql, params = []) => (await run(placeholders(sql), params)).rowCount,
    exec,
    transaction,
    close,
  };
}

const schemaName = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw Error("DB_SCHEMA may use only a-z, 0-9 and _");
  return s;
};

/** Any lock number works; it only has to be the same for every write. */
const WRITE_LOCK = 7438;

/** Used when the caller gives no options (tools and tests): the old behaviour. */
const defaultOptions = (): DatabaseOptions => ({
  ssl: process.env.DATABASE_SSL === "require" ? { rejectUnauthorized: false } : false,
  poolSize: Number(process.env.DATABASE_POOL_SIZE || 5),
  createDatabase: true,
});

/**
 * Creates the database named in the URL when it is missing (first run on a fresh PostgreSQL).
 * Connects to the built-in "postgres" database to do it.
 */
async function ensureDatabase(url: string, ssl: DatabaseOptions["ssl"]) {
  const probe = new pg.Client({ connectionString: url, ssl });
  try {
    await probe.connect();
    return;
  } catch (e) {
    if ((e as { code?: string }).code !== "3D000") throw e; // 3D000 = database does not exist
  } finally {
    await probe.end().catch(() => {});
  }
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw Error("Database name may use only letters, digits and _");
  target.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: target.toString(), ssl });
  await admin.connect();
  try {
    await admin.query(`create database "${name}"`);
    console.log(`Created database "${name}".`);
  } finally {
    await admin.end();
  }
}

/** PostgreSQL server (local install, or any hosted Postgres). */
function openPostgres(url: string, schema: string, options: DatabaseOptions): Db {
  const pool = new pg.Pool({
    connectionString: url,
    max: options.poolSize,
    ssl: options.ssl,
    // Hosted databases: give up on a connection attempt after 15 s instead of hanging.
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
  });
  pool.on("error", (e) => console.error("Database connection error:", e.message));

  // Every connection works inside our schema: set it once, before the connection is first used.
  const ready = new WeakSet<pg.PoolClient>();
  const acquire = async () => {
    const client = await pool.connect();
    if (!ready.has(client)) {
      try {
        await client.query(`set search_path to "${schema}"`);
      } catch (e) {
        client.release(true);
        throw e;
      }
      ready.add(client);
    }
    return client;
  };
  const fromClient = (c: pg.PoolClient): Runner => async (text, values) => {
    const r = await c.query(text, values);
    return { rows: r.rows, rowCount: r.rowCount ?? 0 };
  };
  /** One statement on any free connection. */
  const onPool: Runner = async (text, values) => {
    const client = await acquire();
    try {
      return await fromClient(client)(text, values);
    } finally {
      client.release();
    }
  };
  const nested = <T>(fn: (tx: Db) => Promise<T>, tx: Db) => fn(tx);

  return wrap(
    onPool,
    async (sql) => void (await onPool(sql, [])),
    async (fn) => {
      const client = await acquire();
      try {
        await client.query("begin");
        // One write at a time (like the old SQLite "begin immediate"): order numbers,
        // revisions and "same request twice" checks stay correct even with several servers.
        await client.query("select pg_advisory_xact_lock($1)", [WRITE_LOCK]);
        const tx: Db = wrap(
          fromClient(client),
          async (sql) => void (await client.query(sql)),
          (inner) => nested(inner, tx),
          async () => {},
        );
        const result = await fn(tx);
        await client.query("commit");
        return result;
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    () => pool.end(),
  );
}

/** PGlite: Postgres compiled to WebAssembly, in this process. For tests and offline runs. */
async function openPglite(where: string, schema: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite").catch(() => {
    throw Error("pglite needs the dev dependencies: run npm install");
  });
  type Pg = InstanceType<typeof PGlite>;
  type Tx = Parameters<Parameters<Pg["transaction"]>[0]>[0];
  if (where !== "memory") mkdirSync(where, { recursive: true });
  const db = await PGlite.create(where === "memory" ? undefined : where);
  await db.exec(`create schema if not exists "${schema}"; set search_path to "${schema}";`);

  const fromConn = (c: Pg | Tx): Runner => async (text, values) => {
    const r = await c.query<Row>(text, values);
    return {
      // bytea comes back as Uint8Array; the code expects Buffers.
      rows: r.rows.map((row) => {
        for (const k in row) if (row[k] instanceof Uint8Array) row[k] = Buffer.from(row[k] as Uint8Array);
        return row;
      }),
      rowCount: r.affectedRows ?? r.rows.length,
    };
  };
  const nested = <T>(fn: (tx: Db) => Promise<T>, tx: Db) => fn(tx);

  return wrap(
    fromConn(db),
    async (sql) => void (await db.exec(sql)),
    (fn) =>
      db.transaction(async (t) => {
        const tx: Db = wrap(
          fromConn(t),
          async (sql) => void (await t.exec(sql)),
          (inner) => nested(inner, tx),
          async () => {},
        );
        return fn(tx);
      }),
    () => db.close(),
  );
}

/** Opens the database and makes sure the schema exists. */
export async function openDatabase(url: string, schema: string, options: DatabaseOptions = defaultOptions()): Promise<Db> {
  schema = schemaName(schema);
  if (url.startsWith("pglite:")) return openPglite(url.slice(7), schema);
  if (options.createDatabase) await ensureDatabase(url, options.ssl);
  const db = openPostgres(url, schema, options);
  try {
    await db.exec(`create schema if not exists "${schema}"`);
  } catch (e) {
    await db.close().catch(() => {});
    throw e;
  }
  return db;
}

/** Run `fn` in one transaction: everything is saved, or nothing is. */
export function atomic<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  return db.transaction(fn);
}
