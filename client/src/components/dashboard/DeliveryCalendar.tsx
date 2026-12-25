import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDmy } from "@/lib/format";
import { useFilters } from "@/lib/filters";
import { ORDERS } from "@/mocks/dashboard";
import { CARD } from "./cardClass";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/**
 * Month calendar. Today (the top-bar date) = navy, days with deliveries = gold,
 * past days with undelivered orders = red. Clicking a day filters the orders table.
 */
export function DeliveryCalendar({ selected, onSelect }: { selected: string | null; onSelect: (date: string | null) => void }) {
  const { day } = useFilters();
  const [view, setView] = useState({ y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)) - 1 });
  // Follow the top-bar date when it changes.
  useEffect(() => setView({ y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)) - 1 }), [day]);

  const dueCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of ORDERS) map.set(o.due, (map.get(o.due) ?? 0) + 1);
    return map;
  }, []);

  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const move = (delta: number) =>
    setView((v) => {
      const m = v.m + delta;
      return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });

  return (
    <aside aria-label="Delivery calendar" className={cn(CARD, "flex flex-col gap-gutter-md p-gutter-lg")}>
      <header className="flex items-center justify-between">
        <h2 className="text-title-md text-on-surface" aria-live="polite">
          {MONTHS[view.m]} {view.y}
        </h2>
        <div className="flex items-center gap-gutter-xs">
          <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="inline-flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low">
            <ChevronLeft className="size-[18px]" aria-hidden />
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Next month" className="inline-flex size-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low">
            <ChevronRight className="size-[18px]" aria-hidden />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-7 gap-gutter-xs text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-gutter-xs text-label-sm text-on-surface-variant">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={"e" + i} />;
          const date = iso(view.y, view.m, d);
          const count = dueCount.get(date) ?? 0;
          const isToday = date === day;
          // Mock orders are all undelivered, so any order due before today is late.
          const late = count > 0 && date < day;
          const tone = isToday
            ? "bg-primary text-on-primary"
            : late
              ? "bg-error-container text-on-error-container"
              : count
                ? "bg-accent-container text-on-accent-container"
                : "text-on-surface hover:bg-surface-container-low";
          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(selected === date ? null : date)}
              aria-pressed={selected === date}
              aria-label={`${formatDmy(date)}${count ? `, ${count} deliveries` : ""}${late ? ", delayed" : ""}${isToday ? ", today" : ""}`}
              className={cn(
                "flex h-8 items-center justify-center rounded-lg text-label-md tabular-nums transition-colors duration-100",
                tone,
                selected === date && "ring-2 ring-accent ring-offset-1 ring-offset-surface",
              )}
            >
              {d}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
        {[
          ["bg-primary", "Today"],
          ["bg-accent", "Deliveries"],
          ["bg-error", "Delayed"],
        ].map(([dot, label]) => (
          <div key={label} className="flex items-center gap-gutter-xs">
            <span className={cn("size-2.5 rounded-full", dot)} />
            <span className="text-label-sm text-on-surface-variant">{label}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
