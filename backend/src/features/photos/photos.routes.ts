/**
 * GET /photo/<id> → design photo (JPEG). Signed-in users only.
 */
import type { Route } from "../../app/http.ts";
import { readPhoto } from "./photos.service.ts";

export const photoRoutes: Route[] = [
  {
    method: "GET",
    path: /^\/photo\/[a-f0-9-]{36}$/,
    // Unknown id: fall through to "Not found".
    skip: ({ store, path }) => !readPhoto(store.db, path.slice(7)),
    handle: ({ store, path, send }) => send(readPhoto(store.db, path.slice(7)), 200, "image/jpeg"),
  },
];
