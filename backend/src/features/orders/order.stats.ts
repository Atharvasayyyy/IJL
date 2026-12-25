/**
 * Live figures for an order (sent to the client with every order).
 */
import { work } from "../../shared/time.ts";
import type { Order } from "./order.create.ts";
import { stage } from "./order.move.ts";

export function stats(o: Order, at: string) {
  const v = o.visits.at(-1)!,
    open = !o.delivered;
  const elapsed = work(o.sent || v.entered, o.delivered || at, o.calendar);
  const limit = o.sent ? (o.handoff ?? 60) : v.mins;
  return {
    open,
    stage: stage(o),
    /** Working minutes at the current stage (or in hand-off) */
    elapsed,
    /** Allowed working minutes for that */
    limit,
    /** Past the promised delivery date */
    late: open && at > o.due,
    /** Over the time allowed at the current stage */
    stageLate: open && !!limit && elapsed > limit,
    /** In hand-off between two stages */
    waiting: !!o.sent,
  };
}

/** Weight differences between hand-off readings. Never treat these as metal loss. */
export function discrepancies(o: Order) {
  return o.visits.flatMap((v, i) => {
    const prev = o.visits[i - 1];
    return v.receivedFrom &&
      prev?.exit === v.receivedFrom &&
      prev.gramsOut &&
      v.gramsIn &&
      v.gramsIn !== prev.gramsOut
      ? [
          {
            from: prev.label,
            to: v.label,
            out: prev.gramsOut,
            in: v.gramsIn,
            delta: v.gramsIn - prev.gramsOut,
            at: v.entered,
          },
        ]
      : [];
  });
}
