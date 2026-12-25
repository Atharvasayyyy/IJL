import { Check, Truck } from "lucide-react";
import type { Order } from "@/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

type TrackerOrder = Pick<Order, "steps" | "index" | "sent" | "delivered" | "hold" | "stageLate" | "visits">;

/**
 * Horizontal progress through the order's route + Delivery.
 * Done = green, current = gold (red if stage late, amber if on hold), upcoming = grey.
 * While in transit (sent), the current step is the destination and shows a truck.
 */
export function StageTracker({ order, compact }: { order: TrackerOrder; compact?: boolean }) {
  const labels = [...order.steps.map((s) => s.label), "Delivery"];
  const current = order.delivered ? labels.length : order.index;

  return (
    <ol className="flex w-full items-start">
      {labels.map((label, i) => {
        const done = i < current;
        const now = i === current;
        const planned = order.steps[i]?.planned;
        const tone = done
          ? "bg-ontime border-ontime text-white"
          : now
            ? order.hold
              ? "bg-amber-500 border-amber-500 text-white"
              : order.stageLate
                ? "bg-delay border-delay text-white"
                : "bg-gold-500 border-gold-500 text-navy-900"
            : "bg-white border-slate-300 text-slate-400";
        return (
          <li key={label + i} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span
                className={cn(
                  "absolute top-3.5 right-1/2 h-0.5 w-full -translate-y-1/2",
                  i <= current ? "bg-ontime" : "bg-slate-200",
                )}
                aria-hidden
              />
            )}
            <span
              className={cn(
                "relative z-10 flex size-7 items-center justify-center rounded-full border-2 text-xs font-semibold",
                tone,
              )}
            >
              {done ? (
                <Check className="size-4" />
              ) : now && order.sent ? (
                <Truck className="size-3.5" />
              ) : (
                i + 1
              )}
            </span>
            <span
              className={cn(
                "mt-1.5 text-xs leading-tight",
                now ? "font-semibold text-navy-800" : "text-slate-500",
              )}
            >
              {label}
            </span>
            {!compact && planned && (
              <span className="mt-0.5 text-[11px] text-slate-400">{formatDate(planned)}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
