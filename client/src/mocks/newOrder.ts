/**
 * Mock data for the New Order page (Stitch design "New Order — IJPL Order Tracking CRM").
 * FRONTEND ONLY. Every value here is fictional.
 *
 * Order types, routes and stage days copy the old backend's defaults
 * (indian-jewelcast-oms/src/workshop.ts initial()): CAD 2, CAM 2, Wax 1, Casting 1,
 * Factory 4 working days; Gold Casting skips Factory; Sunday is closed.
 * Live mode takes the order types and routes from the settings (/desk), and the stage dates and
 * delivery date from the server's POST /plan (src/hooks/useBooking.ts). Mock mode plans by day
 * in the browser (src/lib/workdays.ts).
 */
import type { Metal } from "@/api";
import { DELIVERED_ORDERS, ORDERS, type DashboardOrder } from "./dashboard";
import { getJobCard, saveJobCard, type JobCardData } from "./jobCards";
import { CUSTOMERS, changed, newId } from "./masters";

/** A stage name (from settings.processes) or "Delivery". */
export type StageName = string;

/** Order types, items and customers live in the Masters store (editable on the Masters page). */
export { CUSTOMERS, ITEMS, ORDER_TYPES, routeOf, stageDays, type OrderType } from "./masters";

/** Shop calendar: closed weekdays (0 = Sunday) and holidays "YYYY-MM-DD". */
export const SHOP_CALENDAR = { off: [0], holidays: [] as string[] };

export const GOLD_COLOURS: { value: Metal; label: string }[] = [
  { value: "Yellow gold", label: "Yellow Gold" },
  { value: "Rose gold", label: "Rose Gold" },
  { value: "White gold", label: "White Gold" },
];

/** Preview of the next order number (open and delivered orders; the server assigns it on save). */
export function nextOrderNo() {
  const max = Math.max(24000, ...[...ORDERS, ...DELIVERED_ORDERS].map((o) => Number(o.no.slice(2))));
  return "JW" + (max + 1);
}

/** An earlier order of a customer, for linking a repeat order to it. */
export interface PastOrder {
  no: string;
  item: string;
  /** Booking stamp */
  placedAt: string;
  /** Design photo URL (null = none) */
  photo: string | null;
  /** Extra design photo URLs (2nd to 6th) */
  photos: string[];
}

/** Earlier orders (open and delivered) booked with this mobile, newest first. */
export function pastOrdersFor(mobile: string): PastOrder[] {
  if (!/^\d{10}$/.test(mobile)) return [];
  return [...ORDERS, ...DELIVERED_ORDERS]
    .flatMap((o) => {
      const card = getJobCard(o.no);
      return card && card.mobile === mobile ? [{ no: o.no, item: o.item, placedAt: card.placedAt, photo: card.photo, photos: card.photos ?? [] }] : [];
    })
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
}

/**
 * Mock mode only: pretend to book the order. Adds it to the dashboard's mock list so it shows
 * up there and in Scan QR. Resolves with the new order number. (Live mode: bookLive in
 * src/data/writes.ts.)
 */
export function mockBookOrder(
  o: Omit<DashboardOrder, "no" | "status">,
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
