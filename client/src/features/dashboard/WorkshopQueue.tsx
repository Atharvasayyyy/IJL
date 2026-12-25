import { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight, Clock, PackageOpen, ScanQrCode } from "lucide-react";
import type { MoveOp, Order } from "@/api";
import { useSession } from "@/auth/useSession";
import { OrderActionDialog } from "@/components/orders/OrderActionDialog";
import { useOrderLink } from "@/hooks/useOrderLink";
import { cn } from "@/lib/cn";
import { artisanName, formatDmy, formatDuration } from "@/lib/format";
import { saveDepartment, savedDepartment, tabCounts, WORKSHOP_TABS, workshopAction, workshopQueue, type WorkshopTab } from "./queues";
import { CARD, EmptyQueue, OrderThumb, PageTitle, QueueTabs } from "./parts";
import { useDashboardOrders } from "./useDashboardOrders";

const EMPTY: Record<WorkshopTab, string> = {
  toReceive: "Nothing on its way to this department.",
  atBench: "No orders at the bench.",
  onHold: "No orders on hold here.",
  all: "No orders in this department.",
};

/** Workshop queue: one department's orders as big cards, made for phones at the bench. */
export function WorkshopQueue() {
  const navigate = useNavigate();
  const { can } = useSession();
  const { open } = useOrderLink();
  const { orders, processes } = useDashboardOrders();
  const [picked, setPicked] = useState(savedDepartment);
  const [tab, setTab] = useState<WorkshopTab>("toReceive");
  const [action, setAction] = useState<{ order: Order; op: MoveOp } | null>(null);

  // A saved department that was removed in Settings falls back to the first one.
  const department = processes.some((p) => p.id === picked) ? picked : (processes[0]?.id ?? "");
  const deptLabel = processes.find((p) => p.id === department)?.label ?? "";
  const list = (t: WorkshopTab) => workshopQueue(orders, department, t);
  const counts = tabCounts(WORKSHOP_TABS, list);
  const choose = (id: string) => {
    setPicked(id);
    saveDepartment(id);
  };

  return (
    <div className="flex flex-col gap-gutter-lg pb-24 lg:pb-0">
      <PageTitle
        title="Workshop Queue"
        sub="Receive orders sent to your department and issue them to the next stage."
        actions={
          <button
            type="button"
            onClick={() => navigate("/scan")}
            className="hidden h-11 items-center gap-gutter-xs rounded-lg bg-accent px-gutter-lg text-label-lg text-on-accent shadow-sm hover:opacity-95 lg:inline-flex"
          >
            <ScanQrCode className="size-5" aria-hidden /> Scan QR
          </button>
        }
      />

      <div className="flex flex-col gap-gutter-xs">
        <label htmlFor="my-department" className="text-label-md text-on-surface">
          My Department
        </label>
        <select
          id="my-department"
          value={department}
          onChange={(e) => choose(e.target.value)}
          className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-gutter-md text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-accent focus:outline-none sm:max-w-xs"
        >
          {processes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      <QueueTabs label={`${deptLabel} queues`} tabs={WORKSHOP_TABS} counts={counts} value={tab} onChange={setTab} big />

      {list(tab).length === 0 ? (
        <div className={CARD}>
          <EmptyQueue>{EMPTY[tab]}</EmptyQueue>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
          {list(tab).map((o) => {
            const next = workshopAction(o);
            const karigar = artisanName(o.visits.at(-1)?.artisan ?? "");
            return (
              <li key={o.no} className={cn(CARD, "flex flex-col gap-gutter-md p-gutter-md", o.stageLate && "ring-2 ring-error/40")}>
                <button type="button" onClick={() => open(o.no)} className="flex items-center gap-gutter-md text-left" aria-label={`Open order ${o.no}`}>
                  <OrderThumb order={o} className="size-20" />
                  <div className="flex min-w-0 flex-col gap-gutter-xs">
                    <span className="font-mono text-title-lg text-on-surface tabular-nums">{o.no}</span>
                    <span className="truncate text-body-md text-on-surface-variant">
                      {o.typeName}
                      {karigar && ` · ${karigar}`}
                    </span>
                    {o.hold && <span className="text-label-md text-on-warning-container">On hold: {o.hold}</span>}
                  </div>
                </button>
                <div className="grid grid-cols-2 gap-gutter-sm rounded-lg bg-surface-container-low p-gutter-sm">
                  <div className="flex flex-col">
                    <span className="text-label-sm text-on-surface-variant">{o.sent ? "In transit" : "In stage"}</span>
                    <span className={cn("inline-flex items-center gap-gutter-xs text-title-md tabular-nums", o.stageLate ? "text-error-text" : "text-on-surface")}>
                      <Clock className="size-4" aria-hidden />
                      {formatDuration(o.elapsed, o.calendar)}
                      {o.stageLate && <span className="text-label-sm">late</span>}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-label-sm text-on-surface-variant">Delivery</span>
                    <span className={cn("text-title-md tabular-nums", o.late ? "text-error-text" : "text-on-surface")}>{formatDmy(o.due)}</span>
                  </div>
                </div>
                {next && can("move") && (tab === "toReceive" || tab === "atBench" || tab === "all") && (
                  <button
                    type="button"
                    onClick={() => setAction({ order: o, op: next.op })}
                    className="inline-flex h-14 w-full items-center justify-center gap-gutter-sm rounded-lg bg-accent px-gutter-lg text-label-lg text-on-accent shadow-sm hover:opacity-95"
                  >
                    {next.op === "receive" ? <PackageOpen className="size-5" aria-hidden /> : null}
                    {next.label}
                    {next.op === "issue" ? <ArrowRight className="size-5" aria-hidden /> : null}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Phones: a big Scan button always within reach of the thumb. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-outline-variant bg-surface/95 p-gutter-md backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => navigate("/scan")}
          className="inline-flex h-14 w-full items-center justify-center gap-gutter-sm rounded-xl bg-accent text-label-lg text-on-accent shadow-md hover:opacity-95"
        >
          <ScanQrCode className="size-6" aria-hidden /> Scan QR
        </button>
      </div>

      <OrderActionDialog order={action?.order ?? null} op={action?.op ?? null} onClose={() => setAction(null)} />
    </div>
  );
}
