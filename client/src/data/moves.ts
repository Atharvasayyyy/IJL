/**
 * One entry point for every order action (orders.move): issue, receive, hold, resume, rework,
 * assign, promise, note, deliver. Live mode calls the server with the order's current `rev` and
 * reloads /desk; mock mode applies the same rules to the sample data (src/mocks/orderDetail.ts).
 */
import { moveOrder, type MoveOrderInput, type Order } from "@/api";
import { mockFullOrder, mockMove } from "@/mocks/orderDetail";
import { LIVE_ORDERS } from "./fromDesk";
import { LIVE } from "./mode";
import { refreshDesk } from "./refresh";

/** The full order (live: from /desk; mock: built from the sample lists). */
export function fullOrder(no: string): Order | null {
  return LIVE ? (LIVE_ORDERS.get(no) ?? null) : mockFullOrder(no);
}

/** True when the server refused because someone else changed the order first. */
export const isStale = (e: unknown) => e instanceof Error && /another operator updated this order/i.test(e.message);

/** Runs one action. `rev` must be the rev of the order the user was looking at. */
export async function runMove(input: MoveOrderInput) {
  if (!LIVE) return mockMove(input);
  try {
    await moveOrder(input);
  } finally {
    // Reload on success and on failure (a stale rev needs the fresh order).
    await refreshDesk().catch(() => {});
  }
}

/**
 * Undo an Issue from Scan QR: receive it where it went, send it back to the stage it left
 * ("rework", Workshop/Admin only) and receive it there.
 */
export async function undoIssue(no: string, fromStage: string) {
  const o = fullOrder(no);
  if (!o) throw Error(`Order ${no} not found`);
  const to = o.steps.findIndex((s) => s.label === fromStage);
  if (to < 0) throw Error("Cannot undo this move");
  const step = (input: MoveOrderInput) => (LIVE ? moveOrder(input) : Promise.resolve(mockMove(input)));
  let rev = o.rev;
  try {
    if (o.sent) await step({ no, rev: rev++, op: "receive" });
    await step({ no, rev: rev++, op: "rework", to, reason: "Undo from Scan QR" });
    await step({ no, rev, op: "receive" });
  } finally {
    if (LIVE) await refreshDesk().catch(() => {});
  }
}
