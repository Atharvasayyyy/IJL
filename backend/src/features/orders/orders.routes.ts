/**
 * Read-only order helpers (booking and moving go through /action, see features/actions):
 *   POST /plan      { type }                → stage plan and delivery date for an order type
 *   POST /estimate  { type, weight, … }     → forecast for a possible order (Admin, Counter)
 */
import { z } from "zod";
import type { Route } from "../../app/http.ts";
import { now } from "../../shared/time.ts";
import { assessBooking } from "./order.forecast.ts";
import { plan } from "./order.plan.ts";

export const orderRoutes: Route[] = [
  {
    method: "POST",
    path: "/estimate",
    skip: ({ user }) => !["Admin", "Counter"].includes(user.role),
    handle: ({ store, body, send }) => send(assessBooking(store.config().settings, body, store.list(), now())),
  },
  {
    method: "POST",
    path: "/plan",
    handle: ({ store, body, send }) => send(plan(store.config().settings, z.string().parse(body.type), now())),
  },
];
