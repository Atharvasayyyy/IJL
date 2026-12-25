import { useState } from "react";
import { useNavigate } from "react-router";
import { Copy, PackageCheck, Plus, ScanQrCode } from "lucide-react";
import type { Order } from "@/api";
import { useToast } from "@/components/ui";
import { OrderActionDialog } from "@/components/orders/OrderActionDialog";
import { useSession } from "@/auth/useSession";
import { cn } from "@/lib/cn";
import { COUNTER_TABS, counterQueue, customerMessage, isReadyToCollect, tabCounts, type CounterTab } from "./queues";
import { CARD, PageTitle, QueueTabs } from "./parts";
import { QueueTable } from "./QueueTable";
import { useDashboardOrders } from "./useDashboardOrders";

const SMALL_BTN =
  "inline-flex h-9 items-center gap-gutter-xs rounded-lg px-gutter-sm text-label-md whitespace-nowrap transition-colors duration-100";

const EMPTY: Record<CounterTab, string> = {
  followUp: "Nothing to follow up. No order is overdue, on hold or at risk.",
  ready: "No order is waiting for collection.",
  dueSoon: "No deliveries due in this window.",
  open: "No open orders.",
};

/** Copies text, with a fallback for browsers without the Clipboard API. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    if (!ok) throw Error("Copy is blocked in this browser");
  }
}

/** Counter desk: follow-ups, collections and customer messages for front-desk staff. */
export function CounterDesk() {
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useSession();
  const { orders, processes, now, horizon, shop } = useDashboardOrders();
  const [tab, setTab] = useState<CounterTab>("followUp");
  const [delivering, setDelivering] = useState<Order | null>(null);

  const list = (t: CounterTab) => counterQueue(orders, t, now, horizon);
  const counts = tabCounts(COUNTER_TABS, list);

  const copy = async (o: Order) => {
    try {
      await copyText(customerMessage(o, shop));
      toast.success(`Message for ${o.no} copied.`);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="flex flex-col gap-section">
      <PageTitle
        title="Counter Desk"
        sub="Follow up with customers, hand over finished orders and book new ones."
        actions={
          <>
            {can("book") && (
              <button
                type="button"
                onClick={() => navigate("/orders/new")}
                className="inline-flex h-11 items-center gap-gutter-xs rounded-lg bg-accent px-gutter-lg text-label-lg text-on-accent shadow-sm hover:opacity-95"
              >
                <Plus className="size-5" aria-hidden /> New Order
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("/scan")}
              className="inline-flex h-11 items-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface px-gutter-lg text-label-lg text-on-surface hover:bg-surface-container-low"
            >
              <ScanQrCode className="size-5 text-primary" aria-hidden /> Scan QR
            </button>
          </>
        }
      />

      <section className={cn(CARD, "flex flex-col")}>
        <div className="px-gutter-md pt-gutter-sm">
          <QueueTabs label="Counter queues" tabs={COUNTER_TABS} counts={counts} value={tab} onChange={setTab} />
        </div>
        <QueueTable
          orders={list(tab)}
          processes={processes}
          empty={EMPTY[tab]}
          actions={(o) => (
            <>
              {tab === "ready" && isReadyToCollect(o) && can("deliver") && (
                <button type="button" onClick={() => setDelivering(o)} className={cn(SMALL_BTN, "bg-accent text-on-accent hover:opacity-95")}>
                  <PackageCheck className="size-4" aria-hidden /> Mark Delivered
                </button>
              )}
              <button
                type="button"
                onClick={() => copy(o)}
                title={customerMessage(o, shop)}
                className={cn(SMALL_BTN, "border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low")}
              >
                <Copy className="size-4" aria-hidden /> Copy message
              </button>
            </>
          )}
        />
      </section>

      <OrderActionDialog order={delivering} op={delivering ? "deliver" : null} onClose={() => setDelivering(null)} />
    </div>
  );
}
