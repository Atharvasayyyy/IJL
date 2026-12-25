/**
 * HTTP helpers shared by all routes: the Route type, security headers, reading the JSON body
 * and turning errors into friendly messages.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { User } from "../features/users/users.schema.ts";
import type { AppConfig } from "./config.ts";
import type { Store } from "./store.ts";
import type { Sessions } from "../features/auth/sessions.ts";

export type Body = Record<string, unknown>;

/** Everything a route handler gets. */
export interface Context {
  req: IncomingMessage;
  res: ServerResponse;
  path: string;
  body: Body;
  store: Store;
  config: AppConfig;
  sessions: Sessions;
  /** Session token from the "sid" cookie ("" = none) */
  token: string;
  /** Signed-in user (not set for public routes) */
  user: User;
  send: (value: unknown, code?: number, mime?: string) => void;
}

export interface Route {
  method: "GET" | "POST";
  /** Exact path, or a pattern */
  path: string | RegExp;
  /** true = works without signing in (login, logout) */
  public?: boolean;
  /** Return true when the route should be skipped (then the next one is tried) */
  skip?: (ctx: Context) => boolean;
  handle: (ctx: Context) => unknown;
}

export function securityHeaders(res: ServerResponse) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
  );
}

export function sender(res: ServerResponse) {
  return (value: unknown, code = 200, mime = "application/json") => {
    res.writeHead(code, { "Content-Type": mime });
    res.end(Buffer.isBuffer(value) ? value : JSON.stringify(value));
  };
}

/** Max request size: an 8 MB photo plus the form. */
const MAX_BODY = 8500000;

/** Reads the JSON body of a POST. Returns null when it is too large. */
export async function readBody(req: IncomingMessage): Promise<Body | null> {
  let len = 0;
  const parts: Buffer[] = [];
  for await (const chunk of req) {
    len += chunk.length;
    if (len > MAX_BODY) return null;
    parts.push(chunk);
  }
  return z.record(z.string(), z.unknown()).parse(JSON.parse(Buffer.concat(parts).toString()));
}

/** Error → message for the user. Internal details (SQL, files) are never shown. */
export function errorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : "";
  if (e instanceof z.ZodError) return e.issues.map((i) => i.path.join(".") + " · " + i.message).join(" / ");
  // Postgres error 23505 = unique constraint (same mobile, same item name …)
  if ((e as { code?: string })?.code === "23505" || /duplicate key|UNIQUE/.test(msg)) return "This record already exists";
  if ((e as { code?: string })?.code || /SQL|ENOENT|ECONN|ETIMEDOUT|relation|column|syntax|JSON|^Cannot|^TypeError/i.test(msg)) {
    console.error(e); // database or server problem: log it, show a plain message
    return "Could not complete request";
  }
  return msg;
}
