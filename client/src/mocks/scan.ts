/**
 * Scan QR helpers. The order is looked up in the shared ORDERS list, which live mode fills from
 * /desk. Every move goes through src/data/moves.ts (the same modal as the Order Detail drawer).
 */
import { LIVE } from "@/data/mode";
import { LIVE_ORDERS } from "@/data/fromDesk";
import { ORDERS, type DashboardOrder } from "./dashboard";
import { getJobCard, orderTypeOf } from "./jobCards";
import { mockFullOrder } from "./orderDetail";
import { routeOf, type StageName } from "./newOrder";

/** "JW:JW24001" (the job card QR), "jw24001" or " JW24001 " → "JW24001". */
export function parseScan(text: string): string {
  return text.trim().toUpperCase().replace(/^JW:/, "");
}

/** True for text that looks like an IJPL order (QR payload or typed number). */
export const looksLikeOrder = (text: string) => /^JW\d+$/.test(parseScan(text));

export interface ScannedOrder {
  order: DashboardOrder;
  typeLabel: string;
  weightMg: number;
  photo: string | null;
  /** Extra design photos (2nd to 6th) */
  photos: string[];
  /** Stages this order goes through, ending with Delivery */
  route: StageName[];
  /** Issued and not yet received; `order.stage` is then the stage it is going to */
  inTransit: boolean;
  /** Block reason, "" when not on hold */
  hold: string;
  /** Karigar at the current stage, display text "Name · abc123" ("" = none) */
  artisan: string;
  /** Weight recorded when it was issued (mg), while in transit */
  issuedMg: number | null;
}

export function findScannedOrder(no: string): ScannedOrder | null {
  const order = ORDERS.find((o) => o.no === no);
  if (!order) return null;
  const card = getJobCard(no);
  const type = orderTypeOf(card?.typeId ?? "gold");
  // The full order: live from /desk, mock from the sample lists (src/mocks/orderDetail.ts).
  const live = LIVE ? LIVE_ORDERS.get(no) : mockFullOrder(no);
  const visit = live?.visits.at(-1);
  return {
    order,
    typeLabel: type.label,
    weightMg: card?.weightMg ?? 0,
    photo: card?.photo ?? null,
    photos: card?.photos ?? [],
    // Live: the order's own route snapshot (settings may have changed since booking).
    route: live ? [...live.steps.map((s) => s.label), "Delivery"] : [...routeOf(type), "Delivery"],
    inTransit: !!live?.sent,
    hold: live?.hold ?? "",
    artisan: visit?.artisan ?? "",
    issuedMg: live?.sent ? (visit?.gramsOut ?? null) : null,
  };
}

export function nextStage(s: ScannedOrder): StageName | null {
  const i = s.route.indexOf(s.order.stage);
  return i >= 0 && i < s.route.length - 1 ? s.route[i + 1]! : null;
}

/** The one thing to do next with a scanned order. */
export type NextAction =
  | { kind: "issue"; from: StageName; to: StageName }
  | { kind: "receive"; at: StageName }
  | { kind: "deliver" }
  | { kind: "hold"; reason: string }
  | { kind: "none" };

export function nextAction(s: ScannedOrder): NextAction {
  if (s.hold) return { kind: "hold", reason: s.hold };
  // In transit: the stage shown is where it is going; that stage must receive it.
  if (s.inTransit) return { kind: "receive", at: s.order.stage };
  if (s.order.stage === "Delivery") return { kind: "deliver" };
  const to = nextStage(s);
  return to ? { kind: "issue", from: s.order.stage, to } : { kind: "none" };
}
