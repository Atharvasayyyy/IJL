import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight, Eye, Printer, X } from "lucide-react";
import { Drawer, StagePill, StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDmy, formatTouch } from "@/lib/format";
import { useFilters } from "@/lib/filters";
import { DELAYED_STATUSES, ORDERS, type DashboardOrder } from "@/mocks/dashboard";
import { CARD } from "./cardClass";

const PAGE_SIZE = 6;
const STAGE_ORDER = ["CAD", "CAM", "Wax", "Casting", "Factory", "Delivery"];

type QuickFilter = "all" | "Overdue" | "On Time";
const FILTERS: QuickFilter[] = ["all", "Overdue", "On Time"];

const itemText = (o: DashboardOrder) => `${o.item} (${formatTouch(o.touch)})`;


/** Quick view of one order (opened by the eye icon). */
function OrderQuickView({ order, onClose }: { order: DashboardOrder | null; onClose: () => void }) {
  const current = order ? STAGE_ORDER.indexOf(order.stage) : 0;
  return (
    <Drawer
      open={!!order}
      onClose={onClose}
      width="max-w-md"
      title={<span className="font-mono">{order?.no}</span>}
      subtitle={order?.customer}
      footer={
        order && (
          <Link
            to={`/orders/${order.no}/job-card`}
            className="inline-flex h-10 items-center gap-gutter-xs rounded-lg bg-primary px-gutter-lg text-label-lg text-on-primary hover:opacity-95"
          >
            <Printer className="size-4" aria-hidden /> Print job card
          </Link>
        )
      }
    >
      {order && (
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <StatusBadge status={order.status} />
            <StagePill stage={order.stage} />
          </div>
          <dl className="grid grid-cols-2 gap-gutter-lg text-body-md">
            <div>
              <dt className="text-label-md text-on-surface-variant">Item</dt>
              <dd className="text-on-surface">{order.item}</dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Purity</dt>
              <dd className="text-on-surface tabular-nums">{formatTouch(order.touch)}</dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Current stage</dt>
              <dd className="text-on-surface">{order.stage}</dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Delivery</dt>
              <dd className="text-on-surface tabular-nums">{formatDmy(order.due)}</dd>
            </div>
          </dl>
          <ol className="grid grid-cols-6 gap-gutter-xs" aria-label="Stages">
            {STAGE_ORDER.map((s, i) => (
              <li key={s} className="flex flex-col items-center gap-gutter-xs">
                <span className={cn("h-1.5 w-full rounded-full", i < current ? "bg-success" : i === current ? "bg-accent" : "bg-surface-container")} />
                <span className={cn("text-[11px] font-semibold", i === current ? "text-on-surface" : "text-on-surface-variant")}>{s}</span>
              </li>
            ))}
          </ol>
          {/* TODO: new backend — full order history, photo and QR on the Order Detail page. */}
          <p className="rounded-lg bg-surface-container-low p-gutter-md text-label-md text-on-surface-variant">
            Full history, design photo and QR will be on the Order Detail page.
          </p>
        </div>
      )}
    </Drawer>
  );
}

export function OrdersPanel({ dueDate, onClearDueDate }: { dueDate: string | null; onClearDueDate: () => void }) {
  const { search } = useFilters();
  const [filter, setFilter] = useState<QuickFilter>("all");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<DashboardOrder | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ORDERS.filter((o) => {
      if (filter === "Overdue" && !DELAYED_STATUSES.includes(o.status)) return false;
      if (filter === "On Time" && DELAYED_STATUSES.includes(o.status)) return false;
      if (dueDate && o.due !== dueDate) return false;
      return !q || [o.no, o.customer, o.item, o.stage].join(" ").toLowerCase().includes(q);
    });
  }, [filter, search, dueDate]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  useEffect(() => setPage(1), [filter, search, dueDate]);
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = rows.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(page * PAGE_SIZE, rows.length);

  const pageBtn = "inline-flex size-8 items-center justify-center rounded-lg text-label-sm tabular-nums";

  return (
    <div className={cn(CARD, "flex flex-col overflow-hidden")}>
      <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <h2 className="text-title-lg text-on-surface">Upcoming &amp; Latest Orders</h2>
          <span className="rounded-full bg-accent-container px-2.5 py-0.5 text-label-sm text-on-accent-container tabular-nums">+{ORDERS.length} due</span>
          {dueDate && (
            <button
              type="button"
              onClick={onClearDueDate}
              className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-label-sm text-on-primary"
              aria-label={`Clear filter: due ${formatDmy(dueDate)}`}
            >
              Due {formatDmy(dueDate)} <X className="size-3" aria-hidden />
            </button>
          )}
        </div>
        <div className="flex items-center gap-gutter-sm">
          <div className="inline-flex rounded-lg border border-outline-variant bg-surface-container-low p-0.5" role="group" aria-label="Filter orders by status">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={cn(
                  "rounded px-2.5 py-1 text-label-sm",
                  filter === f ? "bg-surface text-on-surface shadow-xs" : "text-on-surface-variant hover:text-on-surface",
                )}
              >
                {f === "all" ? "All" : f}
              </button>
            ))}
          </div>
          <Link to="/orders" className="ml-1 text-label-md text-primary hover:underline">
            See All
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low">
              {["Order No", "Customer", "Item & Purity", "Stage", "Delivery", "Status"].map((h) => (
                <th key={h} scope="col" className="px-gutter-md py-gutter-md text-label-sm whitespace-nowrap text-on-surface-variant">
                  {h}
                </th>
              ))}
              <th scope="col" className="px-gutter-md py-gutter-md text-right text-label-sm whitespace-nowrap text-on-surface-variant">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {shown.map((o) => (
              <tr key={o.no} className="transition-colors duration-100 hover:bg-surface-container-low">
                <td className="px-gutter-md py-gutter-md font-mono text-mono-md whitespace-nowrap text-primary tabular-nums">{o.no}</td>
                <td className="px-gutter-md py-gutter-md text-body-md whitespace-nowrap text-on-surface">{o.customer}</td>
                <td className="min-w-[180px] px-gutter-md py-gutter-md text-body-md text-on-surface-variant">{itemText(o)}</td>
                <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                  <StagePill stage={o.stage} />
                </td>
                <td className="px-gutter-md py-gutter-md text-body-md whitespace-nowrap text-on-surface tabular-nums">{formatDmy(o.due)}</td>
                <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                  <StatusBadge status={o.status} />
                </td>
                <td className="px-gutter-md py-gutter-md text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setViewing(o)}
                    aria-label={`View order ${o.no}`}
                    className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container hover:text-primary"
                  >
                    <Eye className="size-[18px]" aria-hidden />
                  </button>
                  <Link
                    to={`/orders/${o.no}/job-card`}
                    aria-label={`Print job card ${o.no}`}
                    title="Job card"
                    className="inline-flex rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container hover:text-primary"
                  >
                    <Printer className="size-[18px]" aria-hidden />
                  </Link>
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="px-gutter-md py-gutter-xl text-center text-body-md text-on-surface-variant">
                  No orders match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-outline-variant bg-surface-container-low/50 px-gutter-lg py-gutter-md">
        <span className="text-label-sm text-on-surface-variant tabular-nums">
          Showing {from}–{to} of {rows.length} due deliveries
        </span>
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            aria-label="Previous page"
            className={cn(pageBtn, "border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40")}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              aria-current={n === page ? "page" : undefined}
              className={cn(
                pageBtn,
                n === page
                  ? "bg-accent font-semibold text-on-accent"
                  : "border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low",
              )}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            disabled={page === pages}
            aria-label="Next page"
            className={cn(pageBtn, "border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40")}
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      </div>

      <OrderQuickView order={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
