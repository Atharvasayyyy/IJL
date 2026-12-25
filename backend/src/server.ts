/**
 * Start here. `npm run dev` (sample data) or `npm start` (real data).
 *
 * Opens the database, creates the first account if there is none, and starts the HTTP API
 * on 127.0.0.1. The React app (../client) talks to it through the Vite dev proxy.
 */
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { config } from "./app/config.ts";
import { createHandler } from "./app/router.ts";
import { Store } from "./app/store.ts";
import { Sessions } from "./features/auth/sessions.ts";
import { seedDemo } from "./features/demo/seed.ts";

process.umask(0o077); // database files readable by this user only

mkdirSync(config.dataDir, { recursive: true });
const store = new Store(config.database);

if (!store.users().length) {
  if (config.demo) await seedDemo(store);
  else
    store.account(
      {
        name: process.env.ADMIN_NAME || "Admin",
        mobile: process.env.ADMIN_MOBILE,
        pass: process.env.ADMIN_PASSWORD,
        role: "Admin",
      },
      "",
    );
}

const server = createServer(createHandler(store, new Sessions(), config));
server.listen(config.port, "127.0.0.1", () =>
  console.log("IJPL CRM API · " + config.origin + (config.demo ? " · sample mode" : "")),
);
