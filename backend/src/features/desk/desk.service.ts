/**
 * The "desk": everything the app needs in ONE response (GET /desk):
 * current user, settings, all orders with live figures, masters, users, audit log.
 *
 * Privacy: only Admin and Counter see customer contact details, prices and collection proof.
 * Workshop and Viewer get those fields blanked.
 */
import type { Db } from "../../shared/database.ts";
import { now } from "../../shared/time.ts";
import { recentAudit } from "../audit/audit.service.ts";
import { listDirectory } from "../directory/directory.service.ts";
import { forecast } from "../orders/order.forecast.ts";
import { discrepancies, stats } from "../orders/order.stats.ts";
import { listOrders } from "../orders/orders.service.ts";
import { readSettings } from "../settings/settings.service.ts";
import type { User } from "../users/users.schema.ts";
import { listUsers } from "../users/users.service.ts";

export async function buildDesk(db: Db, u: User, demo: boolean) {
  const at = now(),
    jobs = await listOrders(db),
    past = jobs.filter((j) => j.delivered);
  const privateView = ["Admin", "Counter"].includes(u.role);

  const orders = jobs.map((o) => ({
    ...o,
    ...stats(o, at),
    checks: discrepancies(o),
    prediction: o.delivered ? null : forecast(o, past, at),
    ...(!privateView
      ? {
          mobile: "",
          name: "Customer " + o.no,
          advance: null,
          charges: null,
          customer: "",
          proof: "",
          visits: o.visits.map((v) => (v.id === "delivery" && v.exit ? { ...v, reason: "" } : v)),
          history: o.history.map((h) => (h.action === "deliver" ? { ...h, detail: "" } : h)),
        }
      : {}),
  }));

  const people = (await listDirectory(db))
    .filter((p) => u.role === "Admin" || (p.active && (p.kind !== "Customer" || privateView)))
    .map((p) => (privateView ? p : { ...p, mobile: "", company: "", city: "" }));

  return {
    at,
    demo,
    me: u,
    ...(await readSettings(db)),
    orders,
    people,
    users: u.role === "Admin" ? await listUsers(db) : [],
    audit: u.role === "Admin" ? await recentAudit(db) : [],
  };
}
