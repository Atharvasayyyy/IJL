import { CircleAlert, CircleCheck, CirclePause, Clock, Package, PackageCheck, TriangleAlert, Truck, type LucideIcon } from "lucide-react";
import type { Order } from "@/api";
import { cn } from "@/lib/cn";
import { orderStatus, type OrderStatus } from "@/lib/format";

/** Colours and icons from the Stitch designs. */
export const STATUS_STYLE: Record<OrderStatus, { className: string; icon: LucideIcon }> = {
  Overdue: { className: "bg-error-container text-on-error-container", icon: CircleAlert },
  "Stage Late": { className: "bg-orange-container text-on-orange-container", icon: Clock },
  "At Risk": { className: "bg-amber-container text-on-amber-container", icon: TriangleAlert },
  "In Transit": { className: "bg-info-container text-on-info-container", icon: Truck },
  "On Hold": { className: "bg-warning-container text-on-warning-container", icon: CirclePause },
  "Ready to Collect": { className: "bg-accent-container text-on-accent-container border border-accent", icon: Package },
  "On Time": { className: "bg-success-container text-on-success-container", icon: CircleCheck },
  Delivered: { className: "bg-delivered text-on-delivered", icon: PackageCheck },
};

/** Pass an order (status is worked out) or a status directly. */
export function StatusBadge(props: ({ order: Order } | { status: OrderStatus }) & { className?: string }) {
  const status = "order" in props ? orderStatus(props.order) : props.status;
  const { className, icon: Icon } = STATUS_STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs text-label-sm whitespace-nowrap",
        className,
        props.className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {status}
    </span>
  );
}
