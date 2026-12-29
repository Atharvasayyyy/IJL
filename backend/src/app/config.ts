/**
 * Server settings from the command line and environment variables (put them in backend/.env,
 * see .env.example). Database and storage values are checked in env.ts.
 *
 *   --demo              sample data, no password (every request is the sample Admin)
 *   --offline           no database server needed: PGlite in ./data/offline, for a quick try
 *   DATABASE_PROVIDER   supabase (Supabase Postgres + Storage) or local (your PostgreSQL, rollback)
 *   DATABASE_URL        Supabase session pooler connection string
 *   OLD_DATABASE_URL    local PostgreSQL (used by DATABASE_PROVIDER=local and by migrate:dry/apply)
 *   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_STORAGE_BUCKET   photo storage
 *   DB_SCHEMA           Postgres schema for the tables. Default "demo" with --demo, else "public"
 *   PORT                default 4178 in demo, 4179 otherwise
 *   HOST                address to listen on. Default 127.0.0.1; use 0.0.0.0 on a hosting service
 *   PUBLIC_ORIGIN       public https address of the website when deployed (e.g. https://crm.example.com).
 *                       On Vercel: the address of the website (client) project; its /login, /desk… are
 *                       passed on to this backend. The backend's own Vercel addresses (VERCEL_URL,
 *                       VERCEL_PROJECT_PRODUCTION_URL, VERCEL_BRANCH_URL, set by Vercel) are accepted too.
 *   ADMIN_NAME / ADMIN_MOBILE / ADMIN_PASSWORD   first admin, for a new real database
 */
import { exitWithProblems, readDatabase, readSupabaseSettings, type Problem } from "./env.ts";

const demo = process.argv.includes("--demo");
const port = Number(process.env.PORT || (demo ? 4178 : 4179));
// "https://site.vercel.app/" → "https://site.vercel.app" (the router compares it with the browser's Origin).
if (process.env.PUBLIC_ORIGIN) process.env.PUBLIC_ORIGIN = process.env.PUBLIC_ORIGIN.trim().replace(/\/+$/, "");
const origin = process.env.PUBLIC_ORIGIN || "http://127.0.0.1:" + port;

if (process.env.VERCEL && !process.env.PUBLIC_ORIGIN)
  throw Error("Set PUBLIC_ORIGIN to the website's https address (the client project on Vercel)");
if (demo && process.env.PUBLIC_ORIGIN) throw Error("Sample mode must stay on loopback");
if (process.env.PUBLIC_ORIGIN && (!origin.startsWith("https://") || new URL(origin).origin !== origin))
  throw Error("PUBLIC_ORIGIN must be the website's address only, like https://your-site.vercel.app");

const offline = process.argv.includes("--offline");
const problems: Problem[] = [];
const database = readDatabase(offline, problems);
const supabase = database.provider === "supabase" ? readSupabaseSettings(problems) : null;
if (problems.length) exitWithProblems(problems);

const schema = process.env.DB_SCHEMA || (demo ? "demo" : "public");
if (demo && schema === "public") throw Error("Sample data must not go into the real schema (public)");

export const config = {
  demo,
  port,
  host: process.env.HOST || "127.0.0.1",
  origin,
  /** true when served on a public https address */
  secure: !!process.env.PUBLIC_ORIGIN,
  /** supabase | local | pglite */
  provider: database.provider,
  databaseUrl: database.url,
  database: database.options,
  /** Supabase Storage settings (only with DATABASE_PROVIDER=supabase) */
  supabase,
  /** Postgres schema: "demo" (sample data) or "public" (real data) */
  schema,
  /** Host headers we answer to */
  hosts: [
    "127.0.0.1:" + port,
    "localhost:" + port,
    new URL(origin).host,
    ...[process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL].filter(
      (h): h is string => !!h,
    ),
  ],
};

export type AppConfig = typeof config;
