import { useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDmy } from "@/lib/format";
import { StagePill } from "@/components/ui/StagePill";
import { CARD } from "@/components/dashboard/cardClass";
import { grams, type ReportRow } from "@/mocks/reports";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const TH = "px-gutter-lg py-gutter-sm text-label-sm text-on-surface-variant uppercase";
const TD = "px-gutter-lg py-gutter-sm";

/** Month calendar with the number of orders due each day; clicking a day lists them. */
export function DeliveriesByDate({
  today,
  byDay,
  selected,
  onSelect,
}: {
  today: string;
  byDay: Map<string, ReportRow[]>;
  selected: string;
  onSelect: (day: string) => void;
}) {
  const [view, setView] = useState({ y: Number(selected.slice(0, 4)), m: Number(selected.slice(5, 7)) - 1 });
  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const move = (delta: number) =>
    setView((v) => {
      const m = v.m + delta;
      return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });
  const rows = byDay.get(selected) ?? [];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className={cn(CARD, "flex flex-col gap-gutter-md p-gutter-md sm:p-gutter-lg")}>
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="no-print inline-flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low">
              <ChevronLeft className="size-[18px]" aria-hidden />
            </button>
            <h3 className="text-title-md text-on-surface" aria-live="polite">
              {MONTHS[view.m]} {view.y} — Delivery Schedule
            </h3>
            <button type="button" onClick={() => move(1)} aria-label="Next month" className="no-print inline-flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low">
              <ChevronRight className="size-[18px]" aria-hidden />
            </button>
          </div>
          <span className="no-print text-label-sm text-on-surface-variant">Click a date to list due orders</span>
        </div>

        <div className="grid grid-cols-7 gap-gutter-xs text-center">
          {WEEKDAYS.map((w) => (
            <span key={w} className="py-gutter-xs text-label-sm text-on-surface-variant">
              {w}
            </span>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <div key={"e" + i} className="min-h-[52px] sm:min-h-[64px]" />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const date = iso(view.y, view.m, i + 1);
            const count = byDay.get(date)?.length ?? 0;
            const isSel = date === selected;
            const past = date < today;
            const badge = isSel
              ? "bg-primary text-on-primary"
              : past
                ? "bg-error-container text-on-error-container" // still open after the due date
                : date === today
                  ? "bg-warning-container text-on-warning-container"
                  : "bg-primary-container text-on-primary-container";
            return (
              <button
                key={date}
                type="button"
                onClick={() => onSelect(date)}
                aria-pressed={isSel}
                aria-label={`${formatDmy(date)}: ${count} ${count === 1 ? "order" : "orders"} due`}
                className={cn(
                  "flex min-h-[52px] flex-col items-start justify-between rounded-lg p-gutter-xs transition-colors duration-state-change sm:min-h-[64px]",
                  isSel ? "border-2 border-accent bg-accent-container" : "border border-outline-variant hover:border-primary",
                  !isSel && (past ? "bg-surface-container-low" : "bg-surface"),
                )}
              >
                <span className={cn("text-label-md tabular-nums", isSel ? "text-on-accent-container" : "text-on-surface", date === today && "font-bold")}>{i + 1}</span>
                {count > 0 && (
                  <span className={cn("rounded px-1.5 py-0.5 text-label-sm whitespace-nowrap tabular-nums", badge)}>
                    {count}
                    <span className="hidden sm:inline"> due</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn(CARD, "overflow-hidden")}>
        <header className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md">
          <h4 className="text-title-md text-on-surface tabular-nums">Orders Due on {formatDmy(selected)}</h4>
          <span className="rounded-full bg-primary-container px-gutter-sm py-gutter-xs text-label-sm text-on-primary-container tabular-nums">
            {rows.length} {rows.length === 1 ? "order" : "orders"}
          </span>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low">
                <th className={TH}>Order No</th>
                <th className={TH}>Customer</th>
                <th className={TH}>Order Type</th>
                <th className={TH}>Stage</th>
                <th className={cn(TH, "text-right")}>Weight (g)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((r) => (
                <tr key={r.no} className="hover:bg-surface-container-low">
                  <td className={cn(TD, "font-mono text-mono-md tabular-nums")}>
                    <Link to={`/orders/${r.no}/job-card`} className="text-on-surface hover:underline">
                      {r.no}
                    </Link>
                  </td>
                  <td className={cn(TD, "text-body-md font-medium whitespace-nowrap text-on-surface")}>{r.customer}</td>
                  <td className={cn(TD, "text-body-md whitespace-nowrap text-on-surface-variant")}>{r.typeLabel}</td>
                  <td className={TD}>
                    <StagePill stage={r.stage} />
                  </td>
                  <td className={cn(TD, "text-right text-body-md text-on-surface tabular-nums")}>{grams(r.weightMg).toFixed(2)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-gutter-lg py-gutter-xl text-center text-body-md text-on-surface-variant">
                    No orders are due on this date.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
