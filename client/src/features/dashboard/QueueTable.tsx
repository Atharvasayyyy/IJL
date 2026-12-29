import type { ReactNode } from "react";
import type { Order, Process } from "@/api";
import { StagePill, StatusBadge } from "@/components/ui";
import { useOrderLink } from "@/hooks/useOrderLink";
import { cn } from "@/lib/cn";
import { formatDmy } from "@/lib/format";
import { mobileText } from "@/components/masters/ui";
import { currentStageName } from "@/lib/orders";
import { stageIdOf } from "./queues";
import { EmptyQueue, OrderThumb } from "./parts";

const TH = "px-gutter-md py-gutter-md text-label-sm whitespace-nowrap text-on-surface-variant";
const TD = "px-gutter-md py-gutter-md text-body-md whitespace-nowrap";

/**
 * Orders table for the Counter desk and the Viewer board. A row click opens the Order Detail
 * drawer (?order=). `actions` adds a column of row buttons (none for the Viewer).
 */
export function QueueTable({
  orders,
  processes,
  actions,
  empty,
}: {
  orders: Order[];
  processes: Process[];
  actions?: (o: Order) => ReactNode;
  empty: string;
}) {
  const { open } = useOrderLink();
  const stageIndex = (o: Order) => processes.findIndex((p) => p.id === stageIdOf(o));
  if (!orders.length) return <EmptyQueue>{empty}</EmptyQueue>;
  return (
    <div className="overflow-x-auto">
      <table className="stack w-full min-w-[760px] text-left">
        <thead>
          <tr className="border-b border-outline-variant bg-surface-container-low">
            <th className={TH}>Order No</th>
            <th className={TH}>Customer</th>
            <th className={TH}>Mobile</th>
            <th className={TH}>Stage</th>
            <th className={TH}>Delivery</th>
            <th className={TH}>Status</th>
            {actions && <th className={cn(TH, "text-right")}>Action</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {orders.map((o) => (
            <tr
              key={o.no}
              onClick={() => open(o.no)}
              className="cursor-pointer transition-colors duration-100 hover:bg-surface-container-low"
            >
              <td className={TD}>
                <div className="flex items-center gap-gutter-sm">
                  <OrderThumb order={o} />
                  <button
                    type="button"
                    onClick={(e) => (e.stopPropagation(), open(o.no))}
                    className="font-mono text-mono-md text-primary tabular-nums hover:underline"
                  >
                    {o.no}
                  </button>
                </div>
              </td>
              <td className={cn(TD, "text-on-surface")}>{o.name}</td>
              <td className={cn(TD, "text-on-surface-variant tabular-nums")}>{o.mobile ? mobileText(o.mobile) : "—"}</td>
              <td className={TD}>
                <StagePill stage={currentStageName(o)} index={stageIndex(o)} />
                {o.sent && <span className="ml-gutter-xs text-label-sm text-on-surface-variant">in transit</span>}
              </td>
              <td className={cn(TD, "tabular-nums", o.late ? "text-error-text" : "text-on-surface")}>{formatDmy(o.due)}</td>
              <td className={TD}>
                <StatusBadge order={o} />
              </td>
              {actions && (
                <td className={cn(TD, "text-right")} onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end gap-gutter-xs">{actions(o)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
