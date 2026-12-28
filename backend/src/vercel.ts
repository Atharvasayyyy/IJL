/**
 * Vercel entry: the same request handler as src/server.ts, run as a Vercel function.
 * The database connection is opened once per function copy and reused by later requests.
 * Sessions live in the database, so every copy sees the same signed-in users.
 * Built into dist/fn/handler.mjs by `npm run build` (see scripts/build-vercel.mjs) and served by api/index.js.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { config } from "./app/config.ts";
import { createHandler } from "./app/router.ts";
import { prepareStore } from "./app/startup.ts";
import { Sessions } from "./features/auth/sessions.ts";

type Handler = ReturnType<typeof createHandler>;
let ready: Promise<Handler> | null = null;

function start() {
  ready ??= prepareStore().then((store) => createHandler(store, new Sessions(store.db), config));
  // A failed start (e.g. the database was unreachable) is retried on the next request.
  ready.catch(() => (ready = null));
  return ready;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  let handle: Handler;
  try {
    handle = await start();
  } catch (e) {
    console.error("Backend could not start: " + (e as Error).message);
    res.writeHead(503, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "The server is starting or the database is unreachable. Try again." }));
  }
  return handle(req, res);
}
