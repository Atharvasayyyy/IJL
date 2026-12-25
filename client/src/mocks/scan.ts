/**
 * Mock data for the Scan QR page (Stitch design "Scan QR"). FRONTEND ONLY.
 * Moving a stage changes the in-memory dashboard list, so the Dashboard shows the new stage.
 * TODO: new backend — find the order in /desk and call moveOrder(no, rev, op) (old backend:
 * POST /action/orders.move with the order's rev). The old backend also records who moved it,
 * the karigar and the stage times; none of that is kept here.
 */
import type { OrderStatus } from "@/lib/format";
import { ORDERS, type DashboardOrder } from "./dashboard";
import { getJobCard, orderTypeOf } from "./jobCards";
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
  /** Stages this order goes through, ending with Delivery */
  route: StageName[];
}

export function findScannedOrder(no: string): ScannedOrder | null {
  const order = ORDERS.find((o) => o.no === no);
  if (!order) return null;
  const card = getJobCard(no);
  const type = orderTypeOf(card?.typeId ?? "gold");
  return {
    order,
    typeLabel: type.label,
    weightMg: card?.weightMg ?? 0,
    photo: card?.photo ?? null,
    route: [...routeOf(type), "Delivery"],
  };
}

export function nextStage(s: ScannedOrder): StageName | null {
  const i = s.route.indexOf(s.order.stage);
  return i >= 0 && i < s.route.length - 1 ? s.route[i + 1]! : null;
}

/** Status after a move: Delivery = ready; otherwise late only if the delivery date has passed. */
function statusAfterMove(stage: StageName, due: string, today: string): OrderStatus {
  if (stage === "Delivery") return "Ready to Collect";
  return due < today ? "Overdue" : "On Time";
}

/** Move to `to` (or back, for Undo). Returns the previous state so it can be restored. */
export function mockMoveStage(no: string, to: StageName, today: string, restoreStatus?: OrderStatus) {
  const o = ORDERS.find((x) => x.no === no);
  if (!o) throw Error(`Order ${no} not found`);
  const before = { stage: o.stage, status: o.status };
  o.stage = to;
  o.status = restoreStatus ?? statusAfterMove(to, o.due, today);
  return before;
}
