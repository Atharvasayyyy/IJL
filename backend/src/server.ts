/**
 * Start here. `npm run dev` (sample data) or `npm start` (real data).
 *
 * Connects to the database chosen in backend/.env (Supabase, or local PostgreSQL for rollback), checks the
 * tables (Supabase: they come from `npm run db:migrate`), creates the first account if there is none, and starts
 * the HTTP API (127.0.0.1 unless HOST is set). The React app (../client) talks to it through the Vite dev proxy.
 */
import { createServer } from "node:http";
import { config } from "./app/config.ts";
import { createHandler } from "./app/router.ts";
import { connectionHint } from "./app/open-store.ts";
import { AdminMissing, prepareStore } from "./app/startup.ts";
import { MigrationsMissing } from "./shared/migrations.ts";
import { Sessions } from "./features/auth/sessions.ts";

const where = config.provider === "supabase" ? "Supabase" : config.provider === "local" ? "local PostgreSQL" : "PGlite";
const store = await prepareStore().catch((e: Error) => {
  if (e instanceof MigrationsMissing || e instanceof AdminMissing) {
    console.error(e.message);
    process.exit(1);
  }
  console.error(`Could not connect to the database (${where}): ` + e.message);
  console.error(connectionHint(e) || "Check DATABASE_URL in backend/.env (see README.md).");
  process.exit(1);
});

const server = createServer(createHandler(store, new Sessions(store.db), config));
server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code === "EADDRINUSE")
    console.error(
      `Port ${config.port} is already in use: another backend is still running. Stop it (Ctrl+C in its terminal, ` +
        `or: Get-NetTCPConnection -LocalPort ${config.port} | % { Stop-Process -Id $_.OwningProcess }) and start again.`,
    );
  else console.error("Server error: " + e.message);
  void store.close().finally(() => process.exit(1));
});

server.listen(config.port, config.host, () =>
  console.log(
    "IJPL CRM API · " + config.origin + " · " + where + ", schema \"" + config.schema + "\"" +
      (config.supabase ? " · photos in bucket \"" + config.supabase.bucket + "\"" : "") +
      (config.demo ? " · sample mode" : ""),
  ),
);

// Close the database pool cleanly on Ctrl+C / stop.
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    server.close();
    void store.close().finally(() => process.exit(0));
  });
