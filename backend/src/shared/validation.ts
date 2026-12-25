/**
 * Small input checks used by several features (zod schemas).
 */
import { z } from "zod";

/** Date-time "YYYY-MM-DDTHH:mm" (IST, no timezone), and it must be a real date. */
export const stamp = z
  .string()
  .regex(/^20\d\d-\d\d-\d\dT\d\d:\d\d$/)
  .refine(
    (x) =>
      Number.isFinite(Date.parse(x + "Z")) &&
      new Date(x + "Z").toISOString().startsWith(x),
  );

/** Required short text: a name, an id, a label. */
export const label = z.string().trim().min(1).max(100);

/** Optional longer text (notes, reasons). */
export const small = z.string().trim().max(400).default("");

/** Optional short text. */
export const optional = z.string().trim().max(100).default("");

/**
 * Indian mobile number. Accepts "+91 98765 43210", "(98765) 43210", etc.
 * Stored as exactly 10 digits.
 */
export const mobile = z
  .string()
  .trim()
  .transform((x) => x.replace(/[\s()+-]/g, "").replace(/^91(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^\d{10}$/, "Enter a 10-digit mobile number"));

/**
 * Decimal number sent as a string ("42.600"), stored as a whole number:
 * decimal(3, …) turns grams into milligrams, decimal(2, …) turns rupees into paise.
 */
export function decimal(places: number, limit: number, min = 0) {
  return z
    .string()
    .regex(
      new RegExp("^[0-9]{1,8}([.][0-9]{1," + places + "})?$"),
      "Check number and decimal precision",
    )
    .transform((x) => Math.round(Number(x) * 10 ** places))
    .pipe(z.number().min(min).max(limit));
}

/** Active flag: 1 = in use, 0 = archived. */
export const active = z.number().int().min(0).max(1).default(1);
