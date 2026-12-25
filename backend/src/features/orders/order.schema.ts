/**
 * What the client sends to book an order and to move one.
 * Numbers arrive as decimal strings and are stored as whole numbers:
 *   weight "42.600" → 42600 mg,  touch "91.60" → 9160,  money "1500.00" → 150000 paise
 */
import { z } from "zod";
import { decimal, label, mobile, small, stamp } from "../../shared/validation.ts";

const grams = decimal(3, 999999999, 1);
/** "" = not entered (null) */
const money = z.union([z.literal("").transform(() => null), decimal(2, 9999999999)]).default(null);

export const metalSchema = z
  .enum(["Yellow gold", "Rose gold", "White gold", "Silver", "Brass", "Unspecified"])
  .default("Unspecified");

/** Booking form ("orders.book"). */
export const bookingInput = z.object({
  /** Customer id (filled in by the server) */
  customer: label,
  /** Customer name */
  name: label,
  mobile,
  /** Order type id, e.g. "gold" */
  type: label,
  weight: grams,
  touch: decimal(2, 10000, 1),
  /** Whose metal: the customer's or the workshop's */
  owner: z.enum(["Customer", "IJPL"]),
  kind: z.enum(["New", "Repeat"]),
  /** Photo id (filled in by the server) */
  photo: label,
  metal: metalSchema,
  advance: money,
  charges: money,
  /** Item id from the item master (wholesale types only) */
  item: small,
  itemName: small,
  notes: small,
  /** Order number this one repeats */
  repeat: small,
  /** Why it is repeated */
  reason: small,
  /** Staff who took the order */
  handler: small,
  /** Custom promised delivery; "" = from the route plan */
  due: z.union([stamp, z.literal("")]).optional(),
  /** Number in the old system (imports only) */
  legacy: small,
});

/** Stage operations ("orders.move"). */
export const moveInput = z.object({
  op: z.enum([
    "issue", //    send to the next stage
    "receive", //  next stage accepts it
    "hold", //     block with a reason
    "resume", //   unblock
    "deliver", //  customer collected it
    "rework", //   send back to an earlier stage
    "assign", //   set the karigar at this stage
    "promise", //  change the promised date
    "note", //     add a note
  ]),
  reason: small,
  artisan: small,
  /** rework: stage index to go back to */
  to: z.number().int().min(0).optional(),
  /** promise: new date */
  due: stamp.optional(),
  /** Weight reading at hand-off */
  weight: z.union([z.literal(""), grams]).optional(),
});

/** One stay of an order at a stage. */
export type Visit = {
  id: string;
  label: string;
  /** Planned working minutes at this stage */
  mins: number;
  entered: string;
  by: string;
  artisan: string;
  /** Working minutes spent waiting in hand-off before this stage */
  wait: number;
  /** Working minutes spent at this stage (set when it leaves) */
  bench?: number;
  exit?: string;
  outBy?: string;
  gramsIn?: number;
  gramsOut?: number;
  reason?: string;
  receivedFrom?: string;
};
