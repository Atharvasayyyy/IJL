/**
 * GET /photo/<id> → design photo (JPEG). Signed-in users only.
 * With Supabase the file is read from the private bucket with the service key and sent from here
 * (not a redirect), so the browser URL, the login check and the page's security policy stay the same.
 */
import type { Route } from "../../app/http.ts";

export const photoRoutes: Route[] = [
  {
    method: "GET",
    path: /^\/photo\/[a-f0-9-]{36}$/,
    async handle({ store, path, res, send }) {
      const jpg = await store.photo(path.slice(7));
      if (!jpg) return send({ error: "Not found" }, 404);
      // A photo never changes under the same id: the browser may keep it for an hour.
      res.setHeader("Cache-Control", "private, max-age=3600");
      send(jpg, 200, "image/jpeg");
    },
  },
];
