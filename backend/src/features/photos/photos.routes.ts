/**
 * GET /photo/<id> → design photo (JPEG). Signed-in users only.
 */
import type { Route } from "../../app/http.ts";

export const photoRoutes: Route[] = [
  {
    method: "GET",
    path: /^\/photo\/[a-f0-9-]{36}$/,
    async handle({ store, path, send }) {
      const jpg = await store.photo(path.slice(7));
      if (!jpg) return send({ error: "Not found" }, 404);
      send(jpg, 200, "image/jpeg");
    },
  },
];
