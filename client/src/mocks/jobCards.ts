/**
 * Job card details (Stitch design "Job Card (A5)").
 *
 * Live mode: filled from every /desk order (src/data/fromDesk.ts).
 * Mock mode: orders booked on the New Order page are saved here with their form values
 * (in memory); the 14 sample dashboard orders get made-up, fictional details from their row.
 */
import type { Metal } from "@/api";
import { ORDERS } from "./dashboard";
import { CUSTOMERS, ORDER_TYPES } from "./newOrder";
import { ARCHIVED_TYPES } from "./masters";
import { LIVE } from "@/data/mode";

export interface JobCardData {
  no: string;
  typeId: string;
  /** "YYYY-MM-DDTHH:mm" IST */
  placedAt: string;
  kind: "New" | "Repeat";
  customer: string;
  /** 10 digits */
  mobile: string;
  /** Purity × 100 (8350 = 83.50%) */
  touch: number;
  /** Milligrams */
  weightMg: number;
  metal: Metal;
  /** Paise, null = not set */
  charges: number | null;
  advance: number | null;
  /** Delivery date "YYYY-MM-DD" */
  due: string;
  /** Who booked the order */
  staff: string;
  /** Design photo as data URL, null = none attached */
  photo: string | null;
  /** Extra design photos (2nd to 6th) as URLs */
  photos?: string[];
  /** Notes typed on New Order ("" = none) */
  notes?: string;
  /** Original order number of a linked repeat ("" = not linked) */
  repeat?: string;
  /** Why the work is repeated */
  reason?: string;
}

const SAVED = new Map<string, JobCardData>();

export function saveJobCard(card: JobCardData) {
  SAVED.set(card.no, card);
}

/** Live mode (src/data): forget all cards before refilling them from the server. */
export function clearJobCards() {
  SAVED.clear();
}

const STAFF = ["Vishal", "Asha", "Imran"]; // fictional first names

function addDays(day: string, n: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Made-up but stable details for a sample dashboard order. */
function sample(no: string): JobCardData | null {
  const o = ORDERS.find((x) => x.no === no);
  if (!o) return null;
  const i = Number(no.slice(2)) % 100;
  const silver = /silver/i.test(o.item);
  const typeId = silver ? "silver" : /bangles|chain|mangalsutra/i.test(o.item) ? "wholesale" : /kada|necklace/i.test(o.item) ? "retail" : "gold";
  return {
    no,
    typeId,
    placedAt: `${addDays(o.due, -10)}T${String(10 + (i % 6)).padStart(2, "0")}:${i % 2 ? "15" : "40"}`,
    kind: i % 5 === 0 ? "Repeat" : "New",
    customer: o.customer,
    mobile: CUSTOMERS.find((c) => c.name === o.customer)?.mobile ?? "90000001" + String(i).padStart(2, "0"),
    touch: o.touch,
    weightMg: 8_000 + ((i * 7_919) % 40_000),
    metal: silver ? "Silver" : /rose/i.test(o.item) ? "Rose gold" : /white/i.test(o.item) ? "White gold" : "Yellow gold",
    charges: (1_500 + i * 95) * 100,
    advance: i % 3 === 0 ? null : (5_000 + i * 1_000) * 100,
    due: o.due,
    staff: STAFF[i % STAFF.length]!,
    photo: null,
  };
}

export function getJobCard(no: string): JobCardData | null {
  // Live mode: every order comes from the server, so no made-up sample details.
  return SAVED.get(no) ?? (LIVE ? null : sample(no));
}

export const orderTypeOf = (id: string) => ORDER_TYPES.find((t) => t.id === id) ?? ARCHIVED_TYPES.find((t) => t.id === id) ?? ORDER_TYPES[0]!;
