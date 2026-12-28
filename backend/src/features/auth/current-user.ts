/**
 * Who is calling?
 * - Normal mode: the active user of the session cookie.
 * - Demo mode: the sample Admin. The header "X-Preview-Role: Counter" (etc.) previews the app
 *   as another role, with that role's permissions.
 */
import type { IncomingMessage } from "node:http";
import type { Store } from "../../app/store.ts";
import type { Sessions } from "./sessions.ts";
import { roleSchema, type User } from "../users/users.schema.ts";

export async function currentUser(req: IncomingMessage, store: Store, sessions: Sessions, token: string, demo: boolean) {
  const sessionUser = demo ? "" : await sessions.userOf(token);
  if (!demo && !sessionUser) return null;
  let user = (await store.users()).find((x) => x.active && (demo ? x.role === "Admin" : sessionUser === x.id));
  if (!user) return null;
  if (demo && req.headers["x-preview-role"]) {
    const role = roleSchema.parse(req.headers["x-preview-role"]);
    if (role !== "Admin")
      user = { ...user, role, id: "preview-" + role, name: "Sample " + role, mobile: "" } satisfies User;
  }
  return user;
}
