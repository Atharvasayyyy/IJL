/**
 * Server settings from the command line and environment variables (put them in backend/.env,
 * see .env.example).
 *
 *   --demo            sample data, no password (every request is the sample Admin)
 *   --offline         no Supabase: a local Postgres (PGlite) in ./data/offline, for trying the app
 *   DATABASE_URL      Supabase Postgres connection string (required)
 *   DB_SCHEMA         Postgres schema for the tables. Default "demo" with --demo, else "public"
 *   PORT              default 4178 in demo, 4179 otherwise
 *   HOST              address to listen on. Default 127.0.0.1; use 0.0.0.0 on a hosting service
 *   PUBLIC_ORIGIN     public https address when deployed (e.g. https://crm.example.com)
 *   ADMIN_NAME / ADMIN_MOBILE / ADMIN_PASSWORD   first admin, for a new real database
 */
const demo = process.argv.includes("--demo");
const port = Number(process.env.PORT || (demo ? 4178 : 4179));
const origin = process.env.PUBLIC_ORIGIN || "http://127.0.0.1:" + port;

if (demo && process.env.PUBLIC_ORIGIN) throw Error("Sample mode must stay on loopback");
if (process.env.PUBLIC_ORIGIN && (!origin.startsWith("https://") || new URL(origin).origin !== origin))
  throw Error("Use an HTTPS origin");

const offline = process.argv.includes("--offline");
const databaseUrl = offline ? "pglite:data/offline" : process.env.DATABASE_URL || "";
if (!databaseUrl)
  throw Error(
    "DATABASE_URL is missing. Copy backend/.env.example to backend/.env and paste your Supabase connection string.",
  );

const schema = process.env.DB_SCHEMA || (demo ? "demo" : "public");
if (demo && schema === "public") throw Error("Sample data must not go into the real schema (public)");

export const config = {
  demo,
  port,
  host: process.env.HOST || "127.0.0.1",
  origin,
  /** true when served on a public https address */
  secure: !!process.env.PUBLIC_ORIGIN,
  databaseUrl,
  /** Postgres schema: "demo" (sample data) or "public" (real data) */
  schema,
  /** Host headers we answer to */
  hosts: ["127.0.0.1:" + port, "localhost:" + port, new URL(origin).host],
};

export type AppConfig = typeof config;
