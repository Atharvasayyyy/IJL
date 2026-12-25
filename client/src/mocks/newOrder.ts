/**
 * Mock data for the New Order page (Stitch design "New Order — IJPL Order Tracking CRM").
 * FRONTEND ONLY. Every value here is fictional.
 *
 * Order types, routes and stage days copy the old backend's defaults
 * (indian-jewelcast-oms/src/workshop.ts initial()): CAD 2, CAM 2, Wax 1, Casting 1,
 * Factory 4 working days; Gold Casting skips Factory; Sunday is closed.
 * TODO: new backend — order types/routes from settings, plan dates from getPlan(type).
 */
import type { Metal } from "@/api";
import { ORDERS, type DashboardOrder } from "./dashboard";
import { saveJobCard, type JobCardData } from "./jobCards";
import { CUSTOMERS, changed, newId } from "./masters";

export type StageName = DashboardOrder["stage"];

/** Order types, items and customers live in the Masters store (editable on the Masters page). */
export { CUSTOMERS, ITEMS, ORDER_TYPES, routeOf, stageDays, type OrderType } from "./masters";

/** Shop calendar: closed weekdays (0 = Sunday) and holidays "YYYY-MM-DD". */
export const SHOP_CALENDAR = { off: [0], holidays: [] as string[] };

export const GOLD_COLOURS: { value: Metal; label: string }[] = [
  { value: "Yellow gold", label: "Yellow Gold" },
  { value: "Rose gold", label: "Rose Gold" },
  { value: "White gold", label: "White Gold" },
];

/** Next order number after the mock orders (old backend assigns it on save). */
export function nextOrderNo() {
  const max = Math.max(24000, ...ORDERS.map((o) => Number(o.no.slice(2))));
  return "JW" + (max + 1);
}

/**
 * Pretend to book the order. Adds it to the dashboard's mock list so it shows up
 * there and in Scan QR. Resolves with the new order number.
 * TODO: new backend — bookOrder() from src/api (old backend: POST /action/orders.book).
 */
export function mockBookOrder(
  o: Omit<DashboardOrder, "no" | "status" | "stage"> & { stage: StageName },
  card: Omit<JobCardData, "no">,
): Promise<string> {
  return new Promise((resolve) =>
    setTimeout(() => {
      const no = nextOrderNo();
      saveJobCard({ ...card, no });
      // Like the old backend, booking adds a new customer to the customer master.
      if (!CUSTOMERS.some((c) => c.mobile === card.mobile)) {
        CUSTOMERS.push({ id: newId("c"), name: card.customer, company: "", mobile: card.mobile, city: "" });
        changed();
      }
      ORDERS.unshift({ ...o, no, status: "On Time" }); // newest first, like the dashboard list
      resolve(no);
    }, 600),
  );
}
