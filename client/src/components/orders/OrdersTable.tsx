import { useNavigate } from "react-router";
import { ChevronRight } from "lucide-react";
import { photoUrl, type Order } from "@/api";
import { EmptyState, StagePill, StatusBadge, Table, type Column } from "@/components/ui";
import { useSettings } from "@/hooks/useDesk";
import { artisanName, formatDate, formatTime, formatTouch, formatWeight } from "@/lib/format";
import { cn } from "@/lib/cn";

export function OrdersTable({ orders, emptyText = "No orders match these filters." }: { orders: Order[]; emptyText?: string }) {
  const navigate = useNavigate();
  const settings = useSettings();
  const stageIndex = (label: string) => settings?.processes.findIndex((p) => p.label === label) ?? 0;

  const columns: Column<Order>[] = [
    {
      key: "order",
      header: "Order / Customer",
      cell: (o) => (
        <div className="flex items-center gap-3">
          <img src={photoUrl(o.photo)} alt="" loading="lazy" className="size-10 rounded-lg bg-slate-100 object-cover" />
          <div>
            <div className="font-semibold text-navy-800">{o.no}</div>
            <div className="text-xs text-slate-500">{o.name}</div>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      cell: (o) => (
        <div>
          <div>{o.typeName}</div>
          <div className="text-xs text-slate-500">{o.itemName || o.metal}</div>
        </div>
      ),
    },
    {
      key: "stage",
      header: "Stage",
      cell: (o) => (
        <div className="space-y-1">
          <StagePill stage={o.stage} index={stageIndex(o.stage)} />
          <div className="text-xs text-slate-500">
            {o.sent ? "In transit" : artisanName(o.visits.at(-1)?.artisan ?? "") || o.handler}
          </div>
        </div>
      ),
    },
    {
      key: "weight",
      header: "Weight / Touch",
      align: "right",
      cell: (o) => (
        <div>
          <div className="tabular-nums">{formatWeight(o.grams)}</div>
          <div className="text-xs text-slate-500 tabular-nums">{formatTouch(o.touch)}</div>
        </div>
      ),
    },
    {
      key: "due",
      header: "Delivery",
      cell: (o) => (
        <div className={cn(o.late && "text-delay")}>
          <div>{formatDate(o.due)}</div>
          <div className="text-xs opacity-75">{formatTime(o.due)}</div>
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (o) => <StatusBadge order={o} /> },
    { key: "go", header: <span className="sr-only">Open</span>, cell: () => <ChevronRight className="size-4 text-slate-400" /> },
  ];

  return (
    <Table
      columns={columns}
      rows={orders}
      rowKey={(o) => o.no}
      onRowClick={(o) => navigate("/orders/" + o.no)}
      empty={<EmptyState title="No orders" description={emptyText} />}
    />
  );
}
