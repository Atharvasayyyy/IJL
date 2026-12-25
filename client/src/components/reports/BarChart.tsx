import { cn } from "@/lib/cn";
import type { Bar } from "@/mocks/reports";

const MAX_PX = 128;

/** Simple column chart from the Reports design: tallest bar highlighted, the rest navy. */
export function BarChart({ bars, peakTone }: { bars: Bar[]; peakTone: "error" | "accent" }) {
  const max = Math.max(0, ...bars.map((b) => b.value));
  if (bars.length === 0 || max === 0) {
    return (
      <p className="flex min-h-[160px] items-center justify-center text-body-md text-on-surface-variant">
        No orders to chart for this report.
      </p>
    );
  }
  return (
    <ul
      className="grid items-end gap-gutter-sm pt-gutter-md sm:gap-gutter-lg"
      style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
    >
      {bars.map((b) => {
        const peak = b.value === max;
        const tone = peak ? (peakTone === "error" ? "bg-error" : "bg-accent") : "bg-primary";
        const h = b.value ? Math.max(6, Math.round((b.value / max) * MAX_PX)) : 2;
        return (
          <li key={b.label} className="flex min-w-0 flex-col items-center gap-gutter-xs">
            <span className={cn("text-label-sm tabular-nums", peak && peakTone === "error" ? "text-error-text" : "text-on-surface")}>
              {b.display}
            </span>
            <div
              className={cn("w-full max-w-[48px] rounded-t-lg print:border print:border-black", b.value ? tone : "bg-outline-variant")}
              style={{ height: h }}
              aria-hidden
            />
            <span className="w-full truncate text-center text-label-md text-on-surface-variant" title={b.label}>
              {b.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
