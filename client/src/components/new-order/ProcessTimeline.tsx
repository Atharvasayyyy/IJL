import { CalendarCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDmy } from "@/lib/format";
import type { PlannedStage } from "@/lib/workdays";

const dayLabel = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** Right-hand "Process Timeline" preview card. */
export function ProcessTimeline({
  typeLabel,
  stages,
  delivery,
  totalLabel,
  loading,
}: {
  typeLabel: string;
  stages: PlannedStage[];
  delivery: string;
  /** e.g. "3.5 working days" (default: sum of whole days) */
  totalLabel?: string;
  /** Waiting for the server plan */
  loading?: boolean;
}) {
  const total = stages.reduce((s, x) => s + x.days, 0);
  return (
    <aside
      aria-label="Process Timeline Preview"
      className="flex flex-col gap-gutter-lg rounded-xl bg-surface p-gutter-xl shadow-[0_2px_10px_rgba(30,42,68,0.06)] xl:sticky xl:top-24"
    >
      <header className="flex items-start justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-md">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <h2 className="truncate text-title-lg text-on-surface">Process Timeline</h2>
          <p className="truncate text-label-md text-on-surface-variant" aria-live="polite">
            {typeLabel}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-accent-container px-gutter-sm py-gutter-xs text-label-sm text-on-accent-container tabular-nums">
          {loading ? "Planning…" : (totalLabel ?? `${total} days total`)}
        </span>
      </header>

      <ol className="relative flex flex-col gap-gutter-md pl-7">
        <div aria-hidden className="absolute top-3 bottom-3 left-2 w-0.5 bg-outline-variant" />
        {stages.map((s, i) => (
          <li key={s.stage} className="relative flex items-center justify-between gap-gutter-sm">
            <span
              aria-hidden
              className={cn(
                "absolute -left-7 size-4 rounded-full ring-4 ring-surface",
                i === 0 ? "bg-primary" : i === stages.length - 1 ? "bg-success" : "bg-accent",
              )}
            />
            <div className="flex flex-col">
              <span className="text-title-md text-on-surface">{s.stage}</span>
              <span className="text-label-sm text-on-surface-variant tabular-nums">
                {formatDmy(s.start).slice(0, 5)} to {formatDmy(s.end).slice(0, 5)}
              </span>
            </div>
            <span className="rounded-lg bg-surface-container-low px-gutter-sm py-gutter-xs text-label-md text-on-surface tabular-nums">{s.label ?? dayLabel(s.days)}</span>
          </li>
        ))}
      </ol>

      <footer className="flex items-center justify-between gap-gutter-sm rounded-lg bg-primary p-gutter-md text-on-primary">
        <div className="flex flex-col">
          <span className="text-label-sm text-primary-container">Calculated Delivery Date</span>
          <span className="text-title-lg text-on-primary tabular-nums">{formatDmy(delivery)}</span>
        </div>
        <CalendarCheck className="size-6 text-accent" aria-hidden />
      </footer>
    </aside>
  );
}
