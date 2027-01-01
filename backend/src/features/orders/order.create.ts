/**
 * Build a new order object from the booking form.
 * (Saving it, the customer and the photo is done in orders.service.ts.)
 */
import type { Settings } from "../settings/settings.schema.ts";
import { plan } from "./order.plan.ts";
import { bookingInput, type Visit } from "./order.schema.ts";

export function makeOrder(s: Settings, body: unknown, no: string, actor: string, at: string) {
  const { weight, due, ...fields } = bookingInput.parse(body);
  const p = plan(s, fields.type, at);
  if (fields.item && !p.wholesale) throw Error("Items are for wholesale only");
  if (fields.kind === "Repeat" && !fields.reason) throw Error("Record why this work is repeated");
  const promise = due || p.due;
  if (promise < at) throw Error("Delivery cannot precede booking");
  const first = p.steps[0]!;
  return {
    ...fields,
    ...p,
    no,
    /** Milligrams */
    grams: weight,
    handler: fields.handler || actor,
    /** Booked at */
    at,
    /** First promised date (never changes) */
    original: promise,
    /** Current promised date */
    due: promise,
    /** Date from the route plan */
    scheduled: p.due,
    /** Calendar copy, so later setting changes don't change this order's maths */
    calendar: structuredClone(s.calendar),
    /** Current stage = steps[index]; index === steps.length means "Delivery" */
    index: 0,
    /** Hand-off start time ("" = not in hand-off) */
    sent: "",
    /** Block reason ("" = not blocked) */
    hold: "",
    delivered: "",
    /** Collection proof */
    proof: "",
    /** Revision: goes up on every change, used to detect two people editing at once */
    rev: 1,
    visits: [
      { id: first.id, label: first.label, mins: first.mins, entered: at, by: actor, artisan: "", wait: 0 },
    ] as Visit[],
    history: [
      { at, actor, action: "Booked", detail: promise + (fields.reason ? " · " + fields.reason : "") },
    ],
    /** Extra design photo ids (2nd to 6th), added by "orders.photo"; `photo` is the first */
    photos: undefined as string[] | undefined,
  };
}

export type Order = ReturnType<typeof makeOrder>;
