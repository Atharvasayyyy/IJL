/**
 * Staff accounts. Four fixed roles:
 *   Admin    – everything, incl. settings, masters and users
 *   Counter  – books orders, confirms collection   (the design calls it "Order Desk")
 *   Workshop – moves orders between stages         (the design calls it "Floor Staff")
 *   Viewer   – read only
 */
import { z } from "zod";
import { active, label, mobile, optional } from "../../shared/validation.ts";

export const roleSchema = z.enum(["Admin", "Counter", "Workshop", "Viewer"]);
export type Role = z.infer<typeof roleSchema>;

export type User = {
  id: string;
  name: string;
  mobile: string;
  role: Role;
  active: number;
  /**
   * Per-module rights from the Users design, as JSON: {"Orders":{"View":true,…},…}.
   * "" = the role's defaults. Stored and shown only: access is still decided by the role.
   */
  permissions?: string;
};

/** Passwords: at least 12 characters. */
export const password = z.string().min(12).max(160);

/** Body of the "users.save" action. No id = new user (password required). */
export const accountInput = z.object({
  id: optional,
  name: label,
  mobile,
  role: roleSchema,
  active,
  /** "" = keep the current password */
  pass: z.union([password, z.literal("")]).default(""),
  /** Optional: module → { View, Create, Edit, Delete } */
  permissions: z.record(z.string().max(40), z.record(z.string().max(20), z.boolean())).optional(),
});
