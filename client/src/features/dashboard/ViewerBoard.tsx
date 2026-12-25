import { useState } from "react";
import { tabCounts, VIEWER_TABS, viewerQueue, type ViewerTab } from "./queues";
import { CARD, PageTitle, QueueTabs } from "./parts";
import { QueueTable } from "./QueueTable";
import { useDashboardOrders } from "./useDashboardOrders";
import { cn } from "@/lib/cn";

const EMPTY: Record<ViewerTab, string> = {
  open: "No open orders.",
  transit: "No orders in transit.",
  hold: "No orders on hold.",
  dueSoon: "No deliveries due in this window.",
};

/** Viewer: read-only order tracker. A row opens Order Detail, which shows no actions for this role. */
export function ViewerBoard() {
  const { orders, processes, now, horizon } = useDashboardOrders();
  const [tab, setTab] = useState<ViewerTab>("open");
  const list = (t: ViewerTab) => viewerQueue(orders, t, now, horizon);
  const counts = tabCounts(VIEWER_TABS, list);
  return (
    <div className="flex flex-col gap-section">
      <PageTitle title="Order Tracker" sub="Read only. Click an order to see its details and history." />
      <section className={cn(CARD, "flex flex-col")}>
        <div className="px-gutter-md pt-gutter-sm">
          <QueueTabs label="Order lists" tabs={VIEWER_TABS} counts={counts} value={tab} onChange={setTab} />
        </div>
        <QueueTable orders={list(tab)} processes={processes} empty={EMPTY[tab]} />
      </section>
    </div>
  );
}
