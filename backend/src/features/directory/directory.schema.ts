/**
 * The "directory" holds three kinds of master records in one table:
 *   Customer – name, mobile (unique among customers), company, city
 *   Karigar  – name, mobile (unique among karigars), company, city
 *   Item     – name (unique, case-insensitive), category
 * Records are never deleted: `active: 0` archives them.
 */
import { z } from "zod";
import { active, label, optional } from "../../shared/validation.ts";

export const kindSchema = z.enum(["Customer", "Karigar", "Item"]);

export type Person = {
  id: string;
  name: string;
  mobile: string;
  company: string;
  city: string;
  kind: string;
  active: number;
  /** Items only, e.g. "Rings" ("" for customers and karigars) */
  category: string;
};

/** Body of the "directory.save" action. No id = new record. */
export const directoryInput = z.object({
  name: label,
  mobile: optional,
  company: optional,
  city: optional,
  category: optional,
  kind: kindSchema,
  id: optional,
  active,
});
