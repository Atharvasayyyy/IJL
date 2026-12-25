import { useMemo } from "react";
import { useOrders } from "./useDesk";
import { inRange, useFilters } from "@/lib/filters";
import { artisanName } from "@/lib/format";

// TODO: new backend — server-side search, date filtering and pagination. The old /desk
// returns every order at once, so this filters in the browser.
/** Orders after the top-bar search and date filter. */
export function useFilteredOrders() {
  const orders = useOrders();
  const { search, range } = useFilters();
  return useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (!inRange(o[range.basis], range)) return false;
      if (!q) return true;
      return [o.no, o.legacy, o.name, o.mobile, o.itemName, o.handler, o.notes, o.typeName, artisanName(o.visits.at(-1)?.artisan ?? "")]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [orders, search, range]);
}
