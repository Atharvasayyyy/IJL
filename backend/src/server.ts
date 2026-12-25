/**
 * Start here. `npm run dev` (sample data) or `npm start` (real data).
 *
 * Connects to the PostgreSQL database (creating it on first run), creates any missing tables, creates the first account if
 * there is none, and starts the HTTP API (127.0.0.1 unless HOST is set). The React app (../client) talks to it
 * through the Vite dev proxy.
 */
import { createServer } from "node:http";
import { config } from "./app/config.ts";
import { createHandler } from "./app/router.ts";
import { Store } from "./app/store.ts";
import { Sessions } from "./features/auth/sessions.ts";
import { seedDemo } from "./features/demo/seed.ts";

const store = await Store.open(config.databaseUrl, config.schema).catch((e: Error) => {
  console.error("Could not connect to the database: " + e.message);
  console.error("Check that PostgreSQL is running and DATABASE_URL in backend/.env is right (see README.md).");
  process.exit(1);
});

if (!(await store.users()).length) {
  if (config.demo) {
    console.log("Empty demo schema: adding sample data …");
    await seedDemo(store);
  } else {
    if (!process.env.ADMIN_MOBILE || !process.env.ADMIN_PASSWORD) {
      console.error("New database: set ADMIN_MOBILE and ADMIN_PASSWORD in backend/.env for the first admin.");
      process.exit(1);
    }
    await store.account(
      {
        name: process.env.ADMIN_NAME || "Admin",
        mobile: process.env.ADMIN_MOBILE,
        pass: process.env.ADMIN_PASSWORD,
        role: "Admin",
      },
      "",
    );
  }
}

const server = createServer(createHandler(store, new Sessions(), config));
server.listen(config.port, config.host, () =>
  console.log(
    "IJPL CRM API · " + config.origin + " · database schema \"" + config.schema + "\"" + (config.demo ? " · sample mode" : ""),
  ),
);

// Close the database pool cleanly on Ctrl+C / stop.
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    server.close();
    void store.close().finally(() => process.exit(0));
  });
