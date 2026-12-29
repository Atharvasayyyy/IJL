/**
 * Reads and checks the database / storage settings from backend/.env (with Zod).
 * When something is missing or still a placeholder, it prints WHICH variable to fill in and
 * WHERE to find it in the Supabase dashboard, then stops. Values are never printed.
 *
 *   DATABASE_PROVIDER=supabase  → Supabase Postgres (DATABASE_URL) + photos in Supabase Storage
 *   DATABASE_PROVIDER=local     → local PostgreSQL (OLD_DATABASE_URL, or DATABASE_URL), photos in the database
 *   (empty)                     → "supabase" when DATABASE_URL points at supabase.com, else "local"
 *   DATABASE_URL=pglite:...     → in-process PGlite (tests, offline mode); no Supabase needed
 */
import { readFileSync } from "node:fs";
import { z } from "zod";

export type Provider = "supabase" | "local" | "pglite";

export type DatabaseOptions = {
  /** false = no SSL (local PostgreSQL) */
  ssl: false | { rejectUnauthorized: boolean; ca?: string };
  poolSize: number;
  /** Create the database when it is missing (local PostgreSQL only; Supabase already has "postgres"). */
  createDatabase: boolean;
};

export type SupabaseSettings = { url: string; serviceKey: string; bucket: string };

export type DatabaseTarget = { provider: Provider; url: string; options: DatabaseOptions };

/** Where each value comes from: printed next to a missing or wrong variable. */
export const WHERE: Record<string, string> = {
  DATABASE_URL:
    "Supabase Dashboard → your project → Connect (top bar) → Connection string → \"Session pooler\" (port 5432). " +
    "Replace [YOUR-PASSWORD] with the database password (Project Settings → Database → Reset database password if you forgot it).",
  SUPABASE_URL:
    "Supabase Dashboard → Project Settings → API (Data API) → Project URL (https://<project-ref>.supabase.co). " +
    "Or leave it EMPTY: it is then taken from the project id in DATABASE_URL.",
  SUPABASE_SERVICE_ROLE_KEY:
    "Supabase Dashboard → Project Settings → API Keys → the secret \"service_role\" key (or a \"sb_secret_…\" key). NOT the anon/publishable key.",
  SUPABASE_STORAGE_BUCKET: "Any bucket name, e.g. order-photos. `npm run storage:setup` creates it.",
  OLD_DATABASE_URL: "Your local PostgreSQL: postgresql://postgres:PASSWORD@localhost:5432/ijpl_crm",
  DATABASE_PROVIDER: "supabase or local",
  DATABASE_SSL: "true (Supabase) or false (local PostgreSQL)",
  DATABASE_SSL_CA: "Path to the CA certificate from Supabase Dashboard → Project Settings → Database → SSL Configuration (optional).",
};

const PLACEHOLDER = /<[^>]*>|\[YOUR-PASSWORD\]|PUT-YOUR|your-postgres-password|your-project|project-ref/i;
const isSupabaseDb = (url: string) => /\.supabase\.(com|co)(:|\/|$)/i.test(hostOf(url));

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

/** One problem per variable; printed by `exitWithProblems`. */
export type Problem = { variable: string; problem: string };

const env = (name: string) => (process.env[name] ?? "").trim();

const boolText = z
  .string()
  .transform((v) => v.toLowerCase())
  .pipe(z.enum(["", "true", "false", "on", "off", "require", "1", "0", "yes", "no"]));

/** Checks a Postgres connection string without ever showing it. */
function checkPostgresUrl(name: string, value: string, problems: Problem[], supabase: boolean) {
  if (!value) return void problems.push({ variable: name, problem: "is empty" });
  if (PLACEHOLDER.test(value)) return void problems.push({ variable: name, problem: "still has a placeholder (<…> or [YOUR-PASSWORD])" });
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    return void problems.push({
      variable: name,
      problem: "is not a valid connection string. If the password has special characters (@ # / ? & %), URL-encode them (@ → %40, # → %23).",
    });
  }
  if (!/^postgres(ql)?:$/.test(u.protocol)) return void problems.push({ variable: name, problem: "must start with postgresql://" });
  if (!u.password) problems.push({ variable: name, problem: "has no password" });
  if (supabase) {
    if (u.port === "6543")
      problems.push({ variable: name, problem: "uses the Transaction pooler (port 6543). Use the Session pooler (port 5432)." });
    if (/^db\.[^.]+\.supabase\.co$/i.test(u.hostname))
      console.warn(
        `Note: ${name} is Supabase's Direct connection (IPv6 only). If it cannot connect, use the Session pooler string (…pooler.supabase.com:5432).`,
      );
    if (/pooler\.supabase\.com$/i.test(u.hostname) && !u.username.includes("."))
      problems.push({ variable: name, problem: "user must be postgres.<project-ref> for the pooler (copy the whole string from the dashboard)." });
  }
}

/** Is this the service_role key? Looks inside the key without printing it. */
function checkServiceKey(value: string, problems: Problem[]) {
  const variable = "SUPABASE_SERVICE_ROLE_KEY";
  if (!value) return void problems.push({ variable, problem: "is empty" });
  if (PLACEHOLDER.test(value)) return void problems.push({ variable, problem: "still has a placeholder" });
  if (value.startsWith("sb_publishable_"))
    return void problems.push({ variable, problem: "is the publishable (public) key. Use the secret key." });
  if (value.startsWith("sb_secret_")) return;
  const parts = value.split(".");
  if (parts.length !== 3) return void problems.push({ variable, problem: "does not look like a Supabase API key" });
  try {
    const role = JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8")).role;
    if (role !== "service_role")
      problems.push({ variable, problem: `is the "${String(role)}" key. Use the service_role key.` });
  } catch {
    problems.push({ variable, problem: "does not look like a Supabase API key" });
  }
}

/** Removes SSL settings from the URL: pg would let them override ours (and turn "require" into full checking). */
function withoutSslParams(url: string) {
  const u = new URL(url);
  for (const k of ["sslmode", "ssl", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) u.searchParams.delete(k);
  return u.toString();
}

function sslFor(supabase: boolean, problems: Problem[]): DatabaseOptions["ssl"] {
  const parsed = boolText.safeParse(env("DATABASE_SSL"));
  if (!parsed.success) {
    problems.push({ variable: "DATABASE_SSL", problem: "must be true or false" });
    return false;
  }
  let on = parsed.data === "" ? supabase : ["true", "on", "require", "1", "yes"].includes(parsed.data);
  if (supabase && !on) {
    // Supabase is reached over the internet: always encrypted, whatever an old local setting says.
    console.warn("Note: DATABASE_SSL is off in backend/.env; Supabase connections always use SSL (set DATABASE_SSL=true).");
    on = true;
  }
  if (!on) return false;
  const caPath = env("DATABASE_SSL_CA");
  if (caPath) {
    try {
      // With Supabase's CA certificate the server certificate is fully checked.
      return { rejectUnauthorized: true, ca: readFileSync(caPath, "utf8") };
    } catch {
      problems.push({ variable: "DATABASE_SSL_CA", problem: "file not found" });
    }
  }
  // Encrypted, but the certificate chain is not checked: Supabase's pooler certificate is signed by
  // Supabase's own CA, which is not in Node's default list. Set DATABASE_SSL_CA to check it fully.
  return { rejectUnauthorized: false };
}

function poolSize(fallback: number, problems: Problem[]) {
  const raw = env("DATABASE_POOL_SIZE");
  if (!raw) return fallback;
  const n = z.coerce.number().int().min(1).max(50).safeParse(raw);
  if (!n.success) problems.push({ variable: "DATABASE_POOL_SIZE", problem: "must be a whole number from 1 to 50" });
  return n.success ? n.data : fallback;
}

/** "<project-ref>" from a Supabase pooler URL (user postgres.<project-ref>) or a direct URL (db.<project-ref>.supabase.co). */
export function projectRef(databaseUrl: string) {
  try {
    const u = new URL(databaseUrl);
    const fromUser = /^postgres\.([a-z0-9]{10,40})$/.exec(decodeURIComponent(u.username))?.[1];
    const fromHost = /^db\.([a-z0-9]{10,40})\.supabase\.co$/.exec(u.hostname)?.[1];
    return fromUser ?? fromHost ?? "";
  } catch {
    return "";
  }
}

/** What kind of value was found instead (never the value itself). */
function urlShape(v: string) {
  if (/^postgres/i.test(v)) return "; it looks like a database connection string (that belongs in DATABASE_URL)";
  if (/^http:\/\//i.test(v)) return "; it starts with http:// (use https://)";
  if (/^(ey|sb_)/.test(v)) return "; it looks like an API key (that belongs in SUPABASE_SERVICE_ROLE_KEY)";
  if (!v.includes("://")) return v.includes(".") ? "; https:// is missing at the start" : "; it looks like a name, not an address";
  if (/\s/.test(v)) return "; it contains spaces";
  return "";
}
function bucketShape(v: string) {
  if (v.includes("://")) return "; it looks like a URL (that belongs in SUPABASE_URL)";
  if (/\s/.test(v)) return "; it contains spaces";
  if (/^(ey|sb_)/.test(v)) return "; it looks like an API key";
  return "";
}

/** The Supabase API settings (needed for photos). */
export function readSupabaseSettings(problems: Problem[]): SupabaseSettings {
  let url = env("SUPABASE_URL").replace(/\/+$/, "");
  if (!url) {
    // Empty: the project URL follows from the pooler user "postgres.<project-ref>" in DATABASE_URL.
    const ref = projectRef(env("DATABASE_URL"));
    if (ref) url = `https://${ref}.supabase.co`;
  }
  if (!url) problems.push({ variable: "SUPABASE_URL", problem: "is empty" });
  else if (PLACEHOLDER.test(url)) problems.push({ variable: "SUPABASE_URL", problem: "still has a placeholder" });
  else if (!z.url({ protocol: /^https$/ }).safeParse(url).success)
    problems.push({ variable: "SUPABASE_URL", problem: "must be an https:// address" + urlShape(url) });
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  checkServiceKey(serviceKey, problems);
  const bucket = env("SUPABASE_STORAGE_BUCKET") || "order-photos";
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,62}$/.test(bucket))
    problems.push({
      variable: "SUPABASE_STORAGE_BUCKET",
      problem: "use letters, digits, - . _ (e.g. order-photos)" + bucketShape(bucket),
    });
  return { url, serviceKey, bucket };
}

/** Supabase database target (DATABASE_URL), whatever DATABASE_PROVIDER says. Used by the migration tools. */
export function readSupabaseDatabase(problems: Problem[]): DatabaseTarget {
  const raw = env("DATABASE_URL");
  checkPostgresUrl("DATABASE_URL", raw, problems, true);
  if (raw && !problems.some((p) => p.variable === "DATABASE_URL") && !isSupabaseDb(raw))
    problems.push({ variable: "DATABASE_URL", problem: "does not point at Supabase (…supabase.com)" });
  const ok = !problems.some((p) => p.variable === "DATABASE_URL");
  return {
    provider: "supabase",
    url: ok ? withoutSslParams(raw) : "",
    options: { ssl: sslFor(true, problems), poolSize: poolSize(10, problems), createDatabase: false },
  };
}

/** Local PostgreSQL target (OLD_DATABASE_URL). */
export function readLocalDatabase(problems: Problem[], name = "OLD_DATABASE_URL"): DatabaseTarget {
  const raw = env(name);
  checkPostgresUrl(name, raw, problems, false);
  if (raw && isSupabaseDb(raw)) problems.push({ variable: name, problem: "points at Supabase; it must be your local PostgreSQL" });
  return {
    provider: "local",
    url: raw,
    options: { ssl: false, poolSize: poolSize(5, problems), createDatabase: true },
  };
}

/** Which database the server uses (DATABASE_PROVIDER). */
export function readDatabase(offline: boolean, problems: Problem[]): DatabaseTarget {
  const url = env("DATABASE_URL");
  if (offline) return { provider: "pglite", url: "pglite:data/offline", options: { ssl: false, poolSize: 1, createDatabase: false } };
  if (url.startsWith("pglite:")) return { provider: "pglite", url, options: { ssl: false, poolSize: 1, createDatabase: false } };

  const chosen = env("DATABASE_PROVIDER").toLowerCase();
  if (chosen && chosen !== "supabase" && chosen !== "local") {
    problems.push({ variable: "DATABASE_PROVIDER", problem: "must be supabase or local" });
    return { provider: "local", url: "", options: { ssl: false, poolSize: 5, createDatabase: false } };
  }
  const provider = chosen || (url && isSupabaseDb(url) ? "supabase" : "local");
  if (provider === "supabase") return readSupabaseDatabase(problems);

  // Local PostgreSQL (rollback path): OLD_DATABASE_URL, or DATABASE_URL when that is the local one.
  if (env("OLD_DATABASE_URL")) return readLocalDatabase(problems);
  if (url && isSupabaseDb(url)) {
    problems.push({ variable: "OLD_DATABASE_URL", problem: "is needed for DATABASE_PROVIDER=local (DATABASE_URL is the Supabase one)" });
    return { provider: "local", url: "", options: { ssl: false, poolSize: 5, createDatabase: false } };
  }
  const local = readLocalDatabase(problems, "DATABASE_URL");
  local.options.ssl = sslFor(false, problems);
  return local;
}

/** Prints the problems (names and hints only, never values) and stops the process. */
export function exitWithProblems(problems: Problem[], title = "backend/.env needs attention"): never {
  // Vercel: no terminal to read, so the reply says what to fix (setting names and problems only, never values).
  if (process.env.VERCEL)
    throw Error(
      "Fix these Environment Variables in the Vercel backend project, then redeploy: " +
        problems.map((p) => `${p.variable} ${p.problem}`).join("; "),
    );
  console.error(`\n${title}:\n`);
  for (const variable of [...new Set(problems.map((p) => p.variable))]) {
    console.error(`  ✗ ${variable}: ${problems.filter((p) => p.variable === variable).map((p) => p.problem).join("; ")}`);
    if (WHERE[variable]) console.error(`      where: ${WHERE[variable]}`);
  }
  console.error("\nEdit backend/.env (see backend/.env.example), then run the command again.\n");
  process.exit(1);
}
