import { useMemo } from "react";
import type { Order, Process } from "@/api";
import { LIVE_ORDERS, liveDesk } from "@/data/fromDesk";
import { LIVE } from "@/data/mode";
import { useFilters } from "@/lib/filters";
import { DELIVERED_ORDERS, ORDERS } from "@/mocks/dashboard";
import { SETTINGS } from "@/mocks/settings";
import { useMastersVersion } from "@/mocks/masters";
import { mockFullOrder } from "@/mocks/orderDetail";
import { MOCK_NOW } from "@/mocks/session";
import { matchesSearch } from "./queues";

/**
 * Orders and settings for the role dashboards, the same in live and mock mode.
 * Live: the full orders from /desk. Mock: full orders built from the sample lists.
 * The top-bar search filters them.
 */
export function useDashboardOrders() {
  const version = useMastersVersion(); // /desk reloads and mock changes
  const { search } = useFilters();
  const all = useMemo<Order[]>(
    () =>
      LIVE
        ? [...LIVE_ORDERS.values()]
        : [...ORDERS, ...DELIVERED_ORDERS].map((d) => mockFullOrder(d.no)).filter((o): o is Order => !!o),
    [version],
  );
  const orders = useMemo(() => all.filter((o) => matchesSearch(o, search)), [all, search]);
  // Live and mock: the stage master from the settings document.
  const processes: Process[] = SETTINGS.processes;
  return {
    orders,
    processes,
    now: LIVE ? (liveDesk?.at ?? MOCK_NOW) : MOCK_NOW,
    horizon: SETTINGS.horizon,
    shop: SETTINGS.header || "IJPL",
  };
}
