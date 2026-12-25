/**
 * Server settings from the command line and environment variables.
 *
 *   --demo            sample data, no password (every request is the sample Admin)
 *   PORT              default 4178 in demo, 4179 otherwise
 *   PUBLIC_ORIGIN     public https address when deployed (e.g. https://crm.example.com)
 *   ADMIN_NAME / ADMIN_MOBILE / ADMIN_PASSWORD   first admin, for a new real database
 *   DATA_DIR          folder for the database files (default ./data)
 */
const demo = process.argv.includes("--demo");
const port = Number(process.env.PORT || (demo ? 4178 : 4179));
const origin = process.env.PUBLIC_ORIGIN || "http://127.0.0.1:" + port;

if (demo && process.env.PUBLIC_ORIGIN) throw Error("Sample mode must stay on loopback");
if (process.env.PUBLIC_ORIGIN && (!origin.startsWith("https://") || new URL(origin).origin !== origin))
  throw Error("Use an HTTPS origin");

const dataDir = process.env.DATA_DIR || "data";

export const config = {
  demo,
  port,
  origin,
  /** true when served on a public https address */
  secure: !!process.env.PUBLIC_ORIGIN,
  dataDir,
  database: dataDir + "/" + (demo ? "sample.sqlite" : "workshop.sqlite"),
  /** Host headers we answer to */
  hosts: ["127.0.0.1:" + port, "localhost:" + port, new URL(origin).host],
};

export type AppConfig = typeof config;
