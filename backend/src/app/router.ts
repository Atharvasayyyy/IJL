/**
 * Handles one HTTP request:
 *   1. security headers, host check
 *   2. POST checks (same-origin, JSON, "X-Workshop: 1") and reading the body
 *   3. public routes (login / logout)
 *   4. who is calling → 401 when nobody is signed in
 *   5. the feature routes, in the order listed below
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { actionRoutes } from "../features/actions/actions.routes.ts";
import { authRoutes } from "../features/auth/auth.routes.ts";
import { currentUser } from "../features/auth/current-user.ts";
import type { Sessions } from "../features/auth/sessions.ts";
import { deskRoutes } from "../features/desk/desk.routes.ts";
import { orderRoutes } from "../features/orders/orders.routes.ts";
import { photoRoutes } from "../features/photos/photos.routes.ts";
import { qrRoutes } from "../features/qr/qr.routes.ts";
import type { AppConfig } from "./config.ts";
import { errorMessage, readBody, securityHeaders, sender, type Body, type Context, type Route } from "./http.ts";
import type { Store } from "./store.ts";

/** Every route of every feature. */
const ROUTES: Route[] = [...authRoutes, ...deskRoutes, ...photoRoutes, ...qrRoutes, ...orderRoutes, ...actionRoutes];

const matches = (r: Route, method: string, path: string) =>
  r.method === method && (typeof r.path === "string" ? r.path === path : r.path.test(path));

export function createHandler(store: Store, sessions: Sessions, config: AppConfig) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    if (process.env.VERCEL) restoreVercelPath(req);
    const path = req.url?.split("?")[0] || "/";
    const method = req.method || "GET";
    const send = sender(res);
    securityHeaders(res);
    try {
      if (!config.hosts.includes(req.headers.host || "")) return send({ error: "Unknown host" }, 403);

      const token = /\bsid=([a-f0-9]+)/.exec(req.headers.cookie || "")?.[1] || "";
      const post = method === "POST";

      // Protection against other websites posting to us (CSRF).
      if (
        post &&
        (req.headers.origin !== (process.env.PUBLIC_ORIGIN || "http://" + req.headers.host) ||
          req.headers["content-type"] !== "application/json" ||
          req.headers["x-workshop"] !== "1")
      )
        return send({ error: "Invalid request origin" }, 403);

      let body: Body = {};
      if (post) {
        const b = await readBody(req);
        if (!b) return send({ error: "File too large" }, 413);
        body = b;
      }

      const ctx: Context = { req, res, path, body, store, config, sessions, token, send, user: undefined! };
      const pick = (routes: Route[]) => routes.find((r) => matches(r, method, path) && !r.skip?.(ctx));

      const open = pick(ROUTES.filter((r) => r.public));
      if (open) return await open.handle(ctx);

      const user = await currentUser(req, store, sessions, token, config.demo);
      if (!user) return send({ error: "Sign in" }, 401);
      ctx.user = user;

      const route = pick(ROUTES.filter((r) => !r.public));
      if (route) return await route.handle(ctx);
      send({ error: "Not found" }, 404);
    } catch (e) {
      send({ error: errorMessage(e) }, 400);
    }
  };
}

/**
 * On Vercel, vercel.json sends every request to /api and passes the real path as ?__path=…
 * (otherwise every request would arrive as "/api"). Put the real path back.
 */
function restoreVercelPath(req: IncomingMessage) {
  const url = new URL(req.url || "/", "http://x");
  if (!url.searchParams.has("__path")) return;
  const path = "/" + (url.searchParams.get("__path") || "").replace(/^\/+/, "");
  url.searchParams.delete("__path");
  req.url = path + url.search;
}
