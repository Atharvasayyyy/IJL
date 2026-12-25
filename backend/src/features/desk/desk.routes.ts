/**
 * GET /desk → everything the app shows (see desk.service.ts).
 */
import type { Route } from "../../app/http.ts";

export const deskRoutes: Route[] = [
  {
    method: "GET",
    path: "/desk",
    handle: async ({ store, user, config, send }) => send(await store.view(user, config.demo)),
  },
];
