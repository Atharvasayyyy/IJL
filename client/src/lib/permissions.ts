/**
 * Role rules — a copy of what the old server enforces (src/store.ts write()/update()/view()).
 * The server is still the real gatekeeper; these only decide what the UI shows.
 *
 *   Admin    everything
 *   Counter  book, move, promise, deliver, estimate — NOT rework, NOT masters/settings/users
 *   Workshop move and rework — NOT book/promise/deliver; customer details are hidden
 *   Viewer   read only; customer details are hidden
 */
import type { MoveOp, Role } from "@/api";

export type Action =
  | "book" // orders.book, /estimate
  | "move" // issue, receive, assign, hold, resume, note
  | "rework"
  | "promise" // change promised date
  | "deliver" // confirm collection
  | "viewCustomer" // name, mobile, advance, charges, proof
  | "manageMasters" // customers, karigars, items
  | "manageSettings"
  | "manageUsers"
  | "viewAudit";

const RULES: Record<Role, ReadonlySet<Action>> = {
  Admin: new Set<Action>([
    "book",
    "move",
    "rework",
    "promise",
    "deliver",
    "viewCustomer",
    "manageMasters",
    "manageSettings",
    "manageUsers",
    "viewAudit",
  ]),
  Counter: new Set<Action>(["book", "move", "promise", "deliver", "viewCustomer"]),
  Workshop: new Set<Action>(["move", "rework"]),
  Viewer: new Set<Action>(),
};

export function can(role: Role | undefined, action: Action): boolean {
  return !!role && RULES[role].has(action);
}

/** Which permission a production operation needs. */
export function actionForOp(op: MoveOp): Action {
  switch (op) {
    case "rework":
      return "rework";
    case "promise":
      return "promise";
    case "deliver":
      return "deliver";
    default:
      return "move";
  }
}

export const canOp = (role: Role | undefined, op: MoveOp) => can(role, actionForOp(op));

/* ---------------- Navigation ---------------- */

export type Page = "Dashboard" | "Orders" | "Deliveries" | "Reports" | "Masters" | "Settings";

/** Same as the old UI: Workshop sees Dashboard + Orders; only Admin sees Masters + Settings. */
const PAGES: Record<Role, Page[]> = {
  Admin: ["Dashboard", "Orders", "Deliveries", "Reports", "Masters", "Settings"],
  Counter: ["Dashboard", "Orders", "Deliveries", "Reports"],
  Workshop: ["Dashboard", "Orders"],
  Viewer: ["Dashboard", "Orders", "Deliveries", "Reports"],
};

export function canSeePage(role: Role | undefined, page: Page): boolean {
  return !!role && PAGES[role].includes(page);
}
