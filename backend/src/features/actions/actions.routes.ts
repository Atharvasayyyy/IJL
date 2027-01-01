/**
 * POST /action/<name>  e.g. /action/orders.book, /action/directory.save
 * Body: the action's fields + `request` (a new UUID per user action).
 * Reply: { id } – the order number or record id.
 */
import type { Route } from "../../app/http.ts";
import { processPhoto } from "../photos/photo.process.ts";

export const actionRoutes: Route[] = [
  {
    method: "POST",
    path: /^\/action\/[a-z.]+$/,
    async handle({ path, body, user, store, sessions, token, config, send }) {
      const action = path.slice(8);
      if (action === "users.save" && config.demo && body.id === user.id) throw Error("Keep the demo administrator");
      // Photos are converted before the database transaction (it is slow).
      const jpg =
        (action === "orders.book" || action === "orders.photo") && body.image && ["Admin", "Counter"].includes(user.role)
          ? await processPhoto(body.image)
          : null;
      // The session may have expired while the photo was processed.
      if (!config.demo && !(await sessions.userOf(token))) return send({ error: "Sign in" }, 401);
      const id = await store.write(user, action, body, jpg);
      // A changed account must sign in again.
      if (action === "users.save") await sessions.endAllFor(id);
      send({ id });
    },
  },
];
